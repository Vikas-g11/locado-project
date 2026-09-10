// addproduct.js (place in public/)
(() => {
  // === Helpers & DOM ===
  const $ = (id) => document.getElementById(id);
  const categorySelect = $('categorySelect');
  const garmentSearch = $('garmentSearch');
  const garmentList = $('garmentList');
  const addNewGarmentBtn = $('addNewGarmentBtn');
  const newGarmentName = $('newGarmentName');
  const sizesList = $('sizesList');
  const sizeAll = $('sizeAll');
  const fabricInput = $('fabricInput');
  const priceInput = $('priceInput');
  const descInput = $('descInput');
  const photoInput = $('photoInput');
  const photoUploadBox = $('photoUploadBox');
  const preview = $('preview');
  const saveBtn = $('saveBtn');

  // expect garmentsData from garments-data.js
  const data = window.garmentsData || window.GARMENTS || {};
  // default: flatten all lists if user clicks field w/o category
  const flattenAll = Object.values(data).flat();

  // === size groups ===
  const sizeGroups = {
    shirt: ["XS","S","M","L","XL","XXL","3XL","4XL"],
    pant: ["26","28","30","32","34","36","38","40","42"],
    underwear: ["70","75","80","85","90","95","100","105","110"],
    kids_age: ["1Y","2Y","3Y","4Y","5Y","6Y","7Y","8Y","9Y","10Y","11Y","12Y","13Y","14Y"],
    baby: ["0-3M","3-6M","6-12M","12-18M","18-24M"],
    default: ["XS","S","M","L","XL","XXL","3XL","4XL","26","28","30","32","34","36","38","40","42","70","75","80","85","90","95","100","105","110","1Y","2Y","3Y","4Y","5Y"]
  };

  // known garment -> mapped group
  const mapToGroup = (g) => {
    if (!g) return 'default';
    const gg = g.toLowerCase();
    // pants
    if (/(jean|jeans|pant|trouser|short|chino|cargo)/.test(gg)) return 'pant';
    // underwear
    if (/(brief|boxer|underwear|trunk|banian|bra|bra-)/.test(gg)) return 'underwear';
    // baby
    if (/(baby|newborn|romper|onesie|infant|pre-walker|toddler)/.test(gg)) return 'baby';
    // kids age-ish
    if (/(kid|girl|boy|child|frock|skirt|school|juni|teen)/.test(gg)) return 'kids_age';
    // shirts
    if (/(shirt|t-?shirt|tee|hoodie|sweatshirt|kurta|top|blouse|jacket)/.test(gg)) return 'shirt';
    // fallback
    return 'default';
  };

  // === UI helpers ===
  const showDropdown = (items) => {
    garmentList.innerHTML = '';
    if (!items || items.length === 0) {
      garmentList.style.display = 'none';
      return;
    }
    items.forEach(it => {
      const d = document.createElement('div');
      d.className = 'item';
      d.textContent = it;
      d.onclick = () => {
        garmentSearch.value = it;
        garmentList.style.display = 'none';
        buildSizesForGarment(it);
      };
      garmentList.appendChild(d);
    });
    garmentList.style.display = 'block';
  };

  const hideDropdown = () => {
    garmentList.style.display = 'none';
  };

  // Build sizes UI for a given garment
  const buildSizesForGarment = (garmentName) => {
    const group = mapToGroup(garmentName);
    const sizes = sizeGroups[group] || sizeGroups.default;
    sizesList.innerHTML = '';
    sizes.forEach(s => {
      const chip = document.createElement('div');
      chip.className = 'size-chip';
      chip.textContent = s;
      chip.onclick = () => chip.classList.toggle('selected');
      sizesList.appendChild(chip);
    });
  };

  // Build full sizes (when user added new garment and you chose show all sizes)
  const buildAllSizes = () => {
    sizesList.innerHTML = '';
    (sizeGroups.default).forEach(s => {
      const chip = document.createElement('div');
      chip.className = 'size-chip';
      chip.textContent = s;
      chip.onclick = () => chip.classList.toggle('selected');
      sizesList.appendChild(chip);
    });
  };

  // show all garments for the selected category OR global
  const getGarmentsForCategory = (cat) => {
    if (!cat) return flattenAll;
    return data[cat] ? [...data[cat]] : [];
  };

  // === events ===

  // When category changes: clear search + prepare list
  categorySelect.addEventListener('change', () => {
    const cat = categorySelect.value;
    garmentSearch.value = '';
    hideDropdown();
    // prebuild nothing until user types or focuses
    sizesList.innerHTML = '';
    addNewGarmentBtn.classList.add('hidden');
  });

  // On focus show full list for category
  garmentSearch.addEventListener('focus', () => {
    const cat = categorySelect.value;
    const list = getGarmentsForCategory(cat);
    showDropdown(list.slice(0, 500)); // limit first 500 for performance
  });

  // On input: filter suggestions
  garmentSearch.addEventListener('input', () => {
    const val = garmentSearch.value.trim().toLowerCase();
    const cat = categorySelect.value;
    const list = getGarmentsForCategory(cat);
    if (!val) {
      showDropdown(list.slice(0,200));
      addNewGarmentBtn.classList.add('hidden');
      return;
    }
    // prefer startsWith but also includes, combine and unique
    const starts = list.filter(x => x.toLowerCase().startsWith(val));
    const includes = list.filter(x => !starts.includes(x) && x.toLowerCase().includes(val));
    const results = [...starts, ...includes].slice(0, 250);
    if (results.length) {
      showDropdown(results);
      addNewGarmentBtn.classList.add('hidden');
    } else {
      hideDropdown();
      newGarmentName.textContent = garmentSearch.value;
      addNewGarmentBtn.classList.remove('hidden');
      // when showing add-new, also provide ALL sizes for that
      buildAllSizes();
    }
  });

  // Add new garment button
  addNewGarmentBtn.addEventListener('click', () => {
    const name = garmentSearch.value.trim();
    if (!name) return;
    const cat = categorySelect.value || 'men';
    data[cat] = data[cat] || [];
    data[cat].unshift(name); // add to start
    garmentSearch.value = name;
    addNewGarmentBtn.classList.add('hidden');
    buildAllSizes();
  });

  // hide dropdown on click outside
  document.addEventListener('click', (e) => {
    if (!garmentList.contains(e.target) && e.target !== garmentSearch) {
      hideDropdown();
    }
  });

  // All sizes toggle
  sizeAll.addEventListener('change', () => {
    const all = sizeAll.checked;
    document.querySelectorAll('.size-chip').forEach(c => c.classList.toggle('selected', all));
  });

  // Photo box click opens file dialog
  photoUploadBox.addEventListener('click', () => photoInput.click());

  // Map backend quality-check codes to a message a store owner understands
  const FAILURE_MESSAGES = {
    LOW_RESOLUTION: 'Resolution too low — use a clearer, higher-res photo.',
    BLURRY: 'This photo looks blurry — hold steady and retake.',
    BAD_LIGHTING: 'Too dark or too bright — retake in better lighting.',
    PROCESSING_FAILED: "Couldn't process this photo right now — try again.",
    PROCESSING_TIMEOUT: 'Processing took too long — try again or use a smaller photo.',
    STORAGE_FAILED: "This photo passed quality checks but couldn't be saved — try again.",
  };

  // === Draft/slot state ===
  // A "slot" is a photo position (0..N-1) fixed at first submission. Once a
  // slot is accepted it's locked — it can't be re-uploaded or removed,
  // because that image is already stored against this draft on the server.
  let currentDraftId = null;
  let slotState = []; // [{ index, filename, status: 'pending'|'accepted'|'failed', file, reason, message, suggestion }]

  function renderSlots() {
    preview.innerHTML = '';
    slotState.forEach((slot) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'preview-item';
      wrapper.style.position = 'relative';
      wrapper.dataset.slotIndex = slot.index;

      const img = document.createElement('img');
      img.src = URL.createObjectURL(slot.file);
      img.className = 'preview-thumb';
      wrapper.appendChild(img);

      if (slot.status === 'accepted') {
        wrapper.classList.add('preview-item-accepted');
        const badge = document.createElement('div');
        badge.className = 'preview-accepted-badge';
        badge.textContent = '✓ Accepted';
        wrapper.appendChild(badge);
      } else if (slot.status === 'failed') {
        wrapper.classList.add('preview-item-error');

        const note = document.createElement('div');
        note.className = 'preview-error-note';
        const msg = slot.message || FAILURE_MESSAGES[slot.reason] || 'This photo did not pass our quality check.';
        const sug = slot.suggestion ? `<div style="font-size:11px; margin-top:3px; color:#555; line-height:1.4;">${slot.suggestion}</div>` : '';
        note.innerHTML = `<strong>${msg}</strong>${sug}`;
        wrapper.appendChild(note);

        const replaceBtn = document.createElement('button');
        replaceBtn.type = 'button';
        replaceBtn.className = 'preview-replace-btn';
        replaceBtn.textContent = 'Replace photo';
        replaceBtn.onclick = () => triggerReplace(slot.index);
        wrapper.appendChild(replaceBtn);
      } else {
        // pending (not yet submitted, or removable before first submit)
        if (!currentDraftId) {
          const rem = document.createElement('div');
          rem.className = 'preview-remove';
          rem.innerHTML = '×';
          rem.title = 'Remove';
          rem.onclick = () => {
            slotState = slotState.filter((s) => s.index !== slot.index);
            slotState.forEach((s, i) => (s.index = i)); // re-index remaining pending slots
            renderSlots();
          };
          wrapper.appendChild(rem);
        }
      }

      preview.appendChild(wrapper);
    });
  }

  // Hidden single-file input used to replace one failed slot
  const replaceInput = document.createElement('input');
  replaceInput.type = 'file';
  replaceInput.accept = 'image/*';
  replaceInput.style.display = 'none';
  document.body.appendChild(replaceInput);
  let replaceTargetIndex = null;

  function triggerReplace(index) {
    replaceTargetIndex = index;
    replaceInput.value = '';
    replaceInput.click();
  }

  replaceInput.addEventListener('change', () => {
    if (replaceTargetIndex === null || !replaceInput.files[0]) return;
    const slot = slotState.find((s) => s.index === replaceTargetIndex);
    if (slot) {
      slot.file = replaceInput.files[0];
      slot.status = 'pending';
      slot.reason = null;
      slot.message = null;
      slot.suggestion = null;
    }
    replaceTargetIndex = null;
    renderSlots();
  });

 // =========================================================
// ADD PRODUCT PHOTOS
// Allows multiple photo selections up to 5 total.
// Selecting more photos will NOT replace existing photos.
// =========================================================
photoInput.addEventListener('change', () => {
  if (currentDraftId) return;

  const selectedFiles = Array.from(photoInput.files || []);

  if (!selectedFiles.length) return;

  const remainingSlots = 5 - slotState.length;

  if (remainingSlots <= 0) {
    alert('You can upload a maximum of 5 photos per product.');
    photoInput.value = '';
    return;
  }

  const filesToAdd = selectedFiles.slice(0, remainingSlots);

  if (selectedFiles.length > remainingSlots) {
    alert(
      `Only ${remainingSlots} more photo${
        remainingSlots === 1 ? '' : 's'
      } can be added. Maximum is 5 photos.`
    );
  }

  filesToAdd.forEach((file) => {
    slotState.push({
      index: slotState.length,
      filename: file.name,
      status: 'pending',
      file: file
    });
  });

  // Reset the input so another batch can be selected.
  photoInput.value = '';

  renderSlots();
});

  // upload original images + metadata to backend
  saveBtn.addEventListener('click', async () => {
    try {
      const pendingSlots = slotState.filter((s) => s.status === 'pending' || s.status === 'failed');

      if (!currentDraftId) {
        // First submission — full metadata validation.
        const category = categorySelect.value;
        const name = garmentSearch.value.trim();
        const fabric = fabricInput.value.trim();
        const price = priceInput.value.trim();
        const desc = descInput.value.trim();
        const selectedSizes = Array.from(document.querySelectorAll('.size-chip.selected')).map(n => n.textContent);

        if (!category || !name || !fabric || !price || !desc || selectedSizes.length === 0) {
          alert('Please fill all required fields and select sizes');
          return;
        }
        if (slotState.length === 0) {
          alert('Please add at least one product photo');
          return;
        }

        window.__locadoDraftMeta = { category, name, fabric, price, desc, selectedSizes }; // stashed for retry submits
      } else {
        // Retry — only images for currently-failed slots should exist.
        if (pendingSlots.length === 0) {
          alert('Nothing to retry — replace a failed photo first.');
          return;
        }
      }

      const fd = new FormData();
      if (!currentDraftId) {
        const meta = window.__locadoDraftMeta;
        fd.append('storeId', localStorage.getItem('storeId') || '');
        fd.append('name', meta.name);
        fd.append('category', meta.category);
        fd.append('price', meta.price);
        fd.append('fabric', meta.fabric);
        fd.append('desc', meta.desc);
        fd.append('sizes', JSON.stringify(meta.selectedSizes));
      } else {
        fd.append('draftId', currentDraftId);
      }

      const slotIndexesToSend = pendingSlots.map((s) => s.index);
      fd.append('slotIndexes', JSON.stringify(slotIndexesToSend));
      pendingSlots.forEach((s) => fd.append('images', s.file, s.filename));

      saveBtn.disabled = true;
      saveBtn.textContent = currentDraftId ? 'Retrying...' : 'Uploading...';

      const res = await fetch('/api/upload-product', { method: 'POST', body: fd });
      const json = await res.json();

      if (json.ok) {
        alert('✅ Product added successfully');
        window.location.reload();
        return;
      }

      if (json.draftId) currentDraftId = json.draftId;

      if (Array.isArray(json.slots) && json.slots.length > 0) {
        // Merge server slot statuses back into local state (preserves the
        // locally-held File objects, which the server response can't carry).
        json.slots.forEach((serverSlot) => {
          const local = slotState.find((s) => s.index === serverSlot.index);
          if (local) {
            local.status = serverSlot.status;
            local.reason = serverSlot.reason;
            local.message = serverSlot.message;
            local.suggestion = serverSlot.suggestion;
          }
        });
        renderSlots();
        saveBtn.textContent = 'Retry Failed Photos';
      } else {
        alert('Upload failed: ' + (json.message || 'Server error'));
        saveBtn.textContent = currentDraftId ? 'Retry Failed Photos' : 'Save Product';
      }

      saveBtn.disabled = false;

    } catch (err) {
      console.error(err);
      alert('Network or connection error. Check console.');
      saveBtn.disabled = false;
      saveBtn.textContent = currentDraftId ? 'Retry Failed Photos' : 'Save Product';
    }
  });

  // Initial build: populate nothing, but ensure sizes default
  buildAllSizes();

})();
