from flask import Flask, request, jsonify
import base64
import io
import cv2
import numpy as np
from PIL import Image, ImageOps
import os

app = Flask(__name__)

# ============================================================
# CONFIGURATION
# ============================================================

MIN_RESOLUTION = 600
MAX_WORKING_DIM = 2000  # cap longest side before any per-pixel op — see note at resize step
BLUR_THRESHOLD_REJECT = 60  # Laplacian variance threshold on garment

BRIGHTNESS_LOW_REJECT = 40
BRIGHTNESS_LOW_FIX = 80

BRIGHTNESS_HIGH_REJECT = 240
BRIGHTNESS_HIGH_FIX = 200

# Noise score is estimated via mean absolute diff between gray and blurred versions
NOISE_THRESHOLD_FIX = 8.0

# Compression targets (storage budget, not a quality-correction step)
TARGET_BYTES = 500 * 1024        # ~500KB goal
MAX_QUALITY = 95                 # ceiling — matches the old always-95 encode
MIN_QUALITY = 60                 # floor — below this, JPEG artifacts start hurting product trust
QUALITY_STEP = 5
MAX_RESIZE_PASSES = 1            # only downscale once, as a last resort
RESIZE_FACTOR = 0.85             # ~28% fewer pixels per pass


# ============================================================
# IMAGE UTILITIES
# ============================================================

def encode_image(image, quality=95):
    success, buffer = cv2.imencode(
        ".jpg",
        image,
        [cv2.IMWRITE_JPEG_QUALITY, quality]
    )
    return buffer, len(buffer)


def compress_to_target(image, target_bytes=TARGET_BYTES):
    """
    Byte-size-driven compression, NOT a visual correction step.
    Strategy: start at the highest quality (95) and only step down
    as far as actually needed to fit the target. Stops at the FIRST
    (highest) quality level that satisfies the budget rather than
    always driving down to the smallest possible file. Falls back to
    one modest downscale pass only if quality reduction alone can't
    get there, so we never destroy an image just to hit an exact KB
    number.

    Returns: (buffer, final_quality, was_resized, final_size_bytes)
    """
    working = image

    # Try quality levels from best to worst, stop at first that fits.
    best_buffer, best_size = None, None
    for q in range(MAX_QUALITY, MIN_QUALITY - 1, -QUALITY_STEP):
        buf, size = encode_image(working, quality=q)
        if best_buffer is None:
            # Always remember the best-quality result in case nothing fits
            best_buffer, best_size, best_q = buf, size, q
        if size <= target_bytes:
            return buf, q, False, size

    # Quality floor reached and still over budget — one downscale pass.
    resized = working
    for _ in range(MAX_RESIZE_PASSES):
        h, w = resized.shape[:2]
        resized = cv2.resize(
            resized,
            (max(1, int(w * RESIZE_FACTOR)), max(1, int(h * RESIZE_FACTOR))),
            interpolation=cv2.INTER_AREA,
        )
        for q in range(MAX_QUALITY, MIN_QUALITY - 1, -QUALITY_STEP):
            buf, size = encode_image(resized, quality=q)
            if size <= target_bytes:
                return buf, q, True, size

    # Still over budget even after resize — return the smallest we found
    # (quality floor, resized) rather than degrading further blindly.
    buf, size = encode_image(resized, quality=MIN_QUALITY)
    return buf, MIN_QUALITY, True, size


# ============================================================
# QUALITY ANALYSIS
# ============================================================

def get_resolution_status(image):
    h, w = image.shape[:2]
    if h < MIN_RESOLUTION or w < MIN_RESOLUTION:
        return "REJECT", (w, h)
    return "OK", (w, h)


def get_blur_score(image, mask):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    laplacian = cv2.Laplacian(gray, cv2.CV_64F)

    # Erode mask to avoid GrabCut boundary edge transients
    kernel = np.ones((15, 15), np.uint8)
    eroded_mask = cv2.erode(mask, kernel, iterations=1)

    garment_pixels = laplacian[eroded_mask == 255]
    if len(garment_pixels) > 100:
        score = garment_pixels.var()
    else:
        # Fallback to entire image grayscale laplacian variance if garment region is too small/empty
        score = laplacian.var()

    if score < BLUR_THRESHOLD_REJECT:
        return "REJECT", score
    return "OK", score


def get_brightness_status(image, mask):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    garment_pixels = gray[mask == 255]
    if len(garment_pixels) > 0:
        brightness = np.mean(garment_pixels)
    else:
        brightness = np.mean(gray)

    if brightness < BRIGHTNESS_LOW_REJECT:
        return "REJECT", brightness

    if brightness < BRIGHTNESS_LOW_FIX:
        return "FIX", brightness

    if brightness > BRIGHTNESS_HIGH_REJECT:
        return "REJECT", brightness

    if brightness > BRIGHTNESS_HIGH_FIX:
        return "FIX", brightness

    return "OK", brightness


def get_noise_status(image, mask):
    # Erode mask to focus purely inside garment region
    kernel = np.ones((15, 15), np.uint8)
    eroded_mask = cv2.erode(mask, kernel, iterations=1)

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    diff = cv2.absdiff(gray, blurred)

    garment_diff = diff[eroded_mask == 255]
    if len(garment_diff) > 0:
        noise = np.mean(garment_diff)
    else:
        noise = np.mean(diff)

    if noise > NOISE_THRESHOLD_FIX:
        return "FIX", noise

    return "OK", noise


# ============================================================
# CLOTH SEGMENTATION (GrabCut & Morphs)
# ============================================================

def get_cloth_mask(image):
    h, w = image.shape[:2]
    # Downscale for performance during segmentation (GrabCut can be slow on raw images)
    target_w = 300
    scale = target_w / w
    target_h = int(h * scale)
    small = cv2.resize(image, (target_w, target_h), interpolation=cv2.INTER_AREA)

    # Setup GrabCut mask (0=bg, 1=fg, 2=prob bg, 3=prob fg)
    mask = np.zeros(small.shape[:2], np.uint8)
    bgdModel = np.zeros((1, 65), np.float64)
    fgdModel = np.zeros((1, 65), np.float64)

    # Assume garment is in the central region (5% border buffer)
    margin_w = max(1, int(target_w * 0.05))
    margin_h = max(1, int(target_h * 0.05))
    rect = (margin_w, margin_h, target_w - 2 * margin_w, target_h - 2 * margin_h)

    # Run GrabCut with 3 iterations (fast & effective on downscaled canvas)
    try:
        cv2.grabCut(small, mask, rect, bgdModel, fgdModel, 3, cv2.GC_INIT_WITH_RECT)
        bin_mask = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    except Exception:
        # Fallback to coordinate box if GrabCut fails on the custom image
        bin_mask = np.zeros(small.shape[:2], np.uint8)
        bin_mask[margin_h:target_h - margin_h, margin_w:target_w - margin_w] = 255

    # Run morphology to close inner holes and remove speckles
    m_kernel = np.ones((5, 5), np.uint8)
    bin_mask = cv2.morphologyEx(bin_mask, cv2.MORPH_CLOSE, m_kernel)
    bin_mask = cv2.morphologyEx(bin_mask, cv2.MORPH_OPEN, m_kernel)

    # Upscale mask back to original resolution
    large_mask = cv2.resize(bin_mask, (w, h), interpolation=cv2.INTER_NEAREST)
    return large_mask


# ============================================================
# SAFE ENHANCEMENTS (Garment region only, color-preserving)
# ============================================================

def fix_brightness(image, mask):
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)

    # ============================================================
# SAFE GARMENT ORIENTATION CORRECTION
# ============================================================

ORIENTATION_MIN_CONFIDENCE = 0.82


def rotate_image_bound(image, angle):
    """
    Rotate image without cropping the garment.
    """
    h, w = image.shape[:2]
    center = (w / 2, h / 2)

    matrix = cv2.getRotationMatrix2D(
        center,
        angle,
        1.0
    )

    cos = abs(matrix[0, 0])
    sin = abs(matrix[0, 1])

    new_w = int((h * sin) + (w * cos))
    new_h = int((h * cos) + (w * sin))

    matrix[0, 2] += (new_w / 2) - center[0]
    matrix[1, 2] += (new_h / 2) - center[1]

    return cv2.warpAffine(
        image,
        matrix,
        (new_w, new_h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE
    )


def _orientation_features(mask):
    """
    Extract rotation-related geometric features from the garment.

    This does NOT decide the rotation by itself.
    It is only used to compare candidate orientations.
    """

    ys, xs = np.where(mask > 0)

    if len(xs) < 500:
        return None

    x_min = int(xs.min())
    x_max = int(xs.max())
    y_min = int(ys.min())
    y_max = int(ys.max())

    width = max(1, x_max - x_min)
    height = max(1, y_max - y_min)

    garment_area = float(len(xs))
    box_area = float(width * height)

    fill_ratio = garment_area / max(box_area, 1.0)

    # Horizontal distribution
    columns = np.sum(mask > 0, axis=0).astype(np.float32)

    # Vertical distribution
    rows = np.sum(mask > 0, axis=1).astype(np.float32)

    columns /= max(columns.max(), 1.0)
    rows /= max(rows.max(), 1.0)

    # Center of mass
    cx = float(np.mean(xs))
    cy = float(np.mean(ys))

    normalized_cx = (cx - x_min) / max(width, 1)
    normalized_cy = (cy - y_min) / max(height, 1)

    return {
        "width": width,
        "height": height,
        "fill": fill_ratio,
        "rows": rows,
        "columns": columns,
        "cx": normalized_cx,
        "cy": normalized_cy,
    }


def _score_candidate_orientation(mask):
    """
    Score how plausible an orientation is.

    Higher score = more likely to be an upright garment.

    This is deliberately conservative. It is better to leave
    an ambiguous image untouched than to rotate a good image.
    """

    features = _orientation_features(mask)

    if features is None:
        return 0.0

    width = features["width"]
    height = features["height"]

    rows = features["rows"]
    columns = features["columns"]

    # --------------------------------------------------------
    # 1. Prefer a vertical garment silhouette.
    #
    # This helps shirts, kurtas, dresses, pants, etc.
    # But it is NOT enough on its own.
    # --------------------------------------------------------

    vertical_ratio = height / max(width, 1)

    if vertical_ratio >= 1.15:
        vertical_score = 1.0
    elif vertical_ratio >= 1.0:
        vertical_score = 0.65
    elif vertical_ratio >= 0.85:
        vertical_score = 0.30
    else:
        vertical_score = 0.0

    # --------------------------------------------------------
    # 2. Check whether the garment has a meaningful
    # upper/lower structure.
    #
    # A correctly oriented garment generally does not have
    # identical top and bottom silhouette profiles.
    # --------------------------------------------------------

    n = len(rows)

    top = rows[:max(1, n // 4)]
    middle = rows[n // 4:3 * n // 4]
    bottom = rows[3 * n // 4:]

    top_mean = float(np.mean(top))
    middle_mean = float(np.mean(middle))
    bottom_mean = float(np.mean(bottom))

    structure_difference = abs(top_mean - bottom_mean)

    if structure_difference >= 0.25:
        structure_score = 1.0
    elif structure_difference >= 0.12:
        structure_score = 0.55
    else:
        structure_score = 0.15

    # --------------------------------------------------------
    # 3. Penalize extremely horizontal candidates.
    # --------------------------------------------------------

    if vertical_ratio < 0.70:
        horizontal_penalty = 1.0
    elif vertical_ratio < 0.85:
        horizontal_penalty = 0.5
    else:
        horizontal_penalty = 0.0

    score = (
        (vertical_score * 0.55) +
        (structure_score * 0.45)
    )

    score -= horizontal_penalty * 0.50

    return max(0.0, min(1.0, score))


def correct_garment_orientation(image):
    """
    Automatically correct ONLY obvious 90/180/270-degree
    orientation problems.

    If confidence is not high enough, the ORIGINAL image is
    returned unchanged.

    Returns:
        corrected_image,
        correction_angle,
        confidence
    """

    original = image.copy()

    # Get garment mask from the existing segmentation system.
    original_mask = get_cloth_mask(original)

    original_features = _orientation_features(original_mask)

    if original_features is None:
        return original, 0, 0.0

    original_score = _score_candidate_orientation(original_mask)

    candidates = [
        (0, original),
        (90, rotate_image_bound(original, 90)),
        (180, rotate_image_bound(original, 180)),
        (270, rotate_image_bound(original, 270)),
    ]

    scored = []

    for angle, candidate in candidates:

        candidate_mask = get_cloth_mask(candidate)

        candidate_features = _orientation_features(candidate_mask)

        if candidate_features is None:
            continue

        score = _score_candidate_orientation(candidate_mask)

        scored.append({
            "angle": angle,
            "score": score,
        })

    if not scored:
        return original, 0, 0.0

    scored.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    best = scored[0]

    second_score = (
        scored[1]["score"]
        if len(scored) > 1
        else 0.0
    )

    improvement = best["score"] - original_score
    separation = best["score"] - second_score

    # --------------------------------------------------------
    # SAFETY RULES
    #
    # Never rotate simply because another orientation scored
    # slightly better.
    # --------------------------------------------------------

    if best["angle"] == 0:
        return original, 0, 0.0

    if best["score"] < ORIENTATION_MIN_CONFIDENCE:
        return original, 0, 0.0

    if improvement < 0.18:
        return original, 0, 0.0

    if separation < 0.10:
        return original, 0, 0.0

    confidence = min(
        1.0,
        (
            (best["score"] * 0.60) +
            (min(improvement / 0.40, 1.0) * 0.25) +
            (min(separation / 0.25, 1.0) * 0.15)
        )
    )

    if confidence < ORIENTATION_MIN_CONFIDENCE:
        return original, 0, confidence

    corrected = dict(
        (angle, candidate)
        for angle, candidate in candidates
    )[best["angle"]]

    return corrected, best["angle"], confidence

    # Use CLAHE to preserve local contrast and prevent color distortion
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    v_clahe = clahe.apply(v)

    # Mask enhancement to the cloth region
    v = np.where(mask == 255, v_clahe, v)
    hsv = cv2.merge([h, s, v])
    return cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)


def fix_noise(image, mask):
    # Perform selective denoising using fastNlMeans
    denoised = cv2.fastNlMeansDenoisingColored(image, None, 5, 5, 7, 21)
    return np.where(mask[:, :, None] == 255, denoised, image)


# ============================================================
# COLOR DETECTION SAFE
# ============================================================

def detect_dominant_color(image, mask):
    pixels = image[mask == 255]
    if len(pixels) == 0:
        return [0, 0, 0]

    pixels = cv2.cvtColor(
        pixels.reshape(-1, 1, 3),
        cv2.COLOR_BGR2RGB
    )
    pixels = pixels.reshape(-1, 3)
    pixels = np.float32(pixels)

    k = 3
    criteria = (
        cv2.TERM_CRITERIA_EPS +
        cv2.TERM_CRITERIA_MAX_ITER,
        10,
        1.0
    )

    _, labels, centers = cv2.kmeans(
        pixels,
        k,
        None,
        criteria,
        10,
        cv2.KMEANS_RANDOM_CENTERS
    )
    counts = np.bincount(labels.flatten())
    dominant = centers[np.argmax(counts)]
    return dominant.astype(int).tolist()


# ============================================================
# MAIN PROCESS PIPELINE (With Structured Errors)
# ============================================================

@app.route("/process-image", methods=["POST"])
def process_image():
    if "image" not in request.files:
        return jsonify({"error": "No image"}), 400

    file = request.files["image"]
    try:
        original_bytes = file.read()
        pil = Image.open(io.BytesIO(original_bytes)).convert("RGB")
        image = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    except Exception:
        return jsonify({
            "error": "PROCESSING_FAILED",
            "message": "We couldn't process this image.",
            "severity": "REJECT",
            "suggestion": "The file format might be invalid or corrupted. Please try another image."
        }), 400

    # 1. RESOLUTION CHECK (Always first, does not require segmentation)
    resolution_status, res = get_resolution_status(image)
    if resolution_status == "REJECT":
        return jsonify({
            "error": "LOW_RESOLUTION",
            "message": "Image resolution is too low.",
            "severity": "REJECT",
            "suggestion": f"Resolution was {res[0]}x{res[1]}. Please upload a photo that is at least {MIN_RESOLUTION}x{MIN_RESOLUTION} pixels for high-quality display."
        }), 400

    # 2. CAP WORKING RESOLUTION
    #    Measured: fastNlMeansDenoisingColored and k-means dominant-color
    #    detection both run on the full-resolution image and scale with
    #    total pixel count. On an 18MP phone photo this pushed total
    #    request time past 40s — well beyond any reasonable timeout, and
    #    a real risk once store owners upload modern high-res photos.
    #    2000px on the long edge is far more than any product display
    #    needs (well beyond typical web/mobile viewing size), so this
    #    costs nothing visually while making worst-case latency bounded
    #    and predictable regardless of upload size. Segmentation already
    #    worked on its own 300px downscale — this brings the *rest* of
    #    the pipeline in line with that same reasoning.
    h, w = image.shape[:2]
    was_downscaled = max(h, w) > MAX_WORKING_DIM
    if was_downscaled:
        scale = MAX_WORKING_DIM / max(h, w)
        image = cv2.resize(
            image,
            (max(1, int(w * scale)), max(1, int(h * scale))),
            interpolation=cv2.INTER_AREA,
        )

    # 3. SEGMENT THE GARMENT REGION
    cloth_mask = get_cloth_mask(image)

    # 4. BRIGHTNESS CHECK FIRST — deliberately ordered before blur.
    #
    #    Underexposed regions have compressed dynamic range, which
    #    suppresses the local pixel variance that blur detection relies
    #    on — a genuinely SHARP but DARK photo can measure as near-zero
    #    Laplacian variance simply because there isn't enough contrast
    #    left to detect edges, not because it's actually out of focus.
    #    Checking (and correcting) brightness first means blur is always
    #    measured on a properly-exposed image, so a dark photo gets
    #    diagnosed as "too dark" (correct, actionable) instead of
    #    "too blurry" (wrong advice — telling someone to clean their
    #    lens or hold steady won't fix a lighting problem).
    brightness_status, brightness = get_brightness_status(image, cloth_mask)
    if brightness_status == "REJECT":
        return jsonify({
            "error": "BAD_LIGHTING",
            "message": "Poor lighting detected.",
            "severity": "REJECT",
            "suggestion": "Ensure the garment is evenly lit. Avoid extremely dark areas or bright direct highlights/glare."
        }), 400

    needs_fix = False
    if brightness_status == "FIX":
        image = fix_brightness(image, cloth_mask)
        needs_fix = True

    # 5. BLUR CHECK — now measured on the brightness-corrected image.
    blur_status, blur_score = get_blur_score(image, cloth_mask)
    if blur_status == "REJECT":
        return jsonify({
            "error": "BLURRY",
            "message": "This photo looks blurry.",
            "severity": "REJECT",
            "suggestion": "Ensure your camera lens is clean, hold your device steady, and retake the photo in bright lighting."
        }), 400

    # 6. NOISE CHECK + FIX
    noise_status, noise = get_noise_status(image, cloth_mask)
    if noise_status == "FIX":
        image = fix_noise(image, cloth_mask)
        needs_fix = True

    # 7. DOMINANT COLOR DETECTION
    # Runs on `image` as it stands post-fix (or untouched) so metadata
    # reflects what's actually being stored.
    dominant = detect_dominant_color(image, cloth_mask)

    # 8. COMPRESSION (byte-size only — never a substitute for step 4's
    #    targeted correction, and never applied just because we can).
    #
    #    - If nothing was fixed, the resolution cap above never kicked in,
    #      AND the original upload is already under budget: pass the
    #      ORIGINAL bytes through untouched. Byte-identical, zero
    #      recompression loss. This is the "don't unnecessarily recompress
    #      an already good, already small image" case.
    #    - Otherwise (image was corrected, OR downscaled, OR untouched but
    #      oversized): compress toward the target, starting at the highest
    #      quality that fits rather than always going to the smallest
    #      possible file.
    compression_meta = {"applied": False, "resized": False}

    if not needs_fix and not was_downscaled and len(original_bytes) <= TARGET_BYTES:
        output_bytes = original_bytes
        compression_meta["final_size_bytes"] = len(original_bytes)
    else:
        buf, final_quality, was_resized, final_size = compress_to_target(image)
        output_bytes = buf.tobytes()
        compression_meta = {
            "applied": True,
            "resized": was_resized,
            "quality": final_quality,
            "final_size_bytes": final_size,
        }

    output_base64 = base64.b64encode(output_bytes).decode()

    # 9. RETURN RESULT
    return jsonify({
        "status": "FIXED" if needs_fix else "ACCEPTED",
        "dominant_color_rgb": dominant,
        "compression": compression_meta,
        "corrected_image_base64": output_base64
    })


# ============================================================
# PRODUCTION ENTRYPOINT
# ============================================================

if __name__ == "__main__":
    if os.environ.get("FLASK_ENV") == "development":
        app.run(host="127.0.0.1", port=5001, debug=True)
    else:
        from waitress import serve
        serve(app, host="127.0.0.1", port=5001, threads=8)