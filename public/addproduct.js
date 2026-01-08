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

  // Photo input change -> preview thumbnails
  photoInput.addEventListener('change', () => {
    preview.innerHTML = '';
    const files = Array.from(photoInput.files).slice(0, 6);
    files.forEach((f, idx) => {
      const url = URL.createObjectURL(f);
      const wrapper = document.createElement('div');
      wrapper.style.position = 'relative';
      const img = document.createElement('img');
      img.src = url;
      img.className = 'preview-thumb';
      wrapper.appendChild(img);
      const rem = document.createElement('div');
      rem.className = 'preview-remove';
      rem.innerHTML = '×';
      rem.title = 'Remove';
      rem.onclick = () => {
        // remove from file input (rebuild input)
        const list = Array.from(photoInput.files);
        list.splice(idx,1);
        const dataTran = new DataTransfer();
        list.forEach(f2 => dataTran.items.add(f2));
        photoInput.files = dataTran.files;
        // update preview
        photoInput.dispatchEvent(new Event('change'));
      };
      wrapper.appendChild(rem);
      preview.appendChild(wrapper);
    });
  });

  // ===== Image compressor: aims for < maxKB, resizes width to maxWidth, converts PNG to JPEG
  async function compressImage(file, maxKB = 500, maxWidth = 1600) {
    // if file is already small, return original
    if (file.size / 1024 <= maxKB && file.type === 'image/jpeg') return file;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = async () => {
          // resize if wider than maxWidth
          const scale = img.width > maxWidth ? (maxWidth / img.width) : 1;
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          let quality = 0.9;
          async function attempt() {
            canvas.toBlob(async (blob) => {
              if (!blob) return reject('Compression failed');
              // convert to jpeg if PNG
              const blobType = 'image/jpeg';
              // if blob already under limit, return
              if (blob.size / 1024 <= maxKB || quality < 0.25) {
                // ensure blob is jpeg
                if (blob.type === blobType) return resolve(new File([blob], (file.name || 'img') , { type: blobType }));
                // convert to jpeg by drawing onto canvas again and toBlob
                const cvs = document.createElement('canvas');
                cvs.width = w; cvs.height = h;
                const ctx2 = cvs.getContext('2d');
                const tempImg = new Image();
                tempImg.onload = () => {
                  ctx2.drawImage(tempImg,0,0,cvs.width,cvs.height);
                  cvs.toBlob((b2) => {
                    resolve(new File([b2], (file.name || 'img') , { type: blobType }));
                  }, blobType, Math.max(0.5, quality));
                };
                tempImg.src = URL.createObjectURL(blob);
                return;
              } else {
                quality -= 0.1;
                // re-encode with lower quality
                canvas.toBlob((nb) => {
                  // replace blob for check in next iteration (we'll handle in attempt loop)
                  // but easiest approach is loop via quality changes
                }, 'image/jpeg', quality);
                // call attempt again after slight delay for quality changed canvas -> toBlob
                setTimeout(attempt, 60);
              }
            }, 'image/jpeg', quality);
          }
          attempt();
        };
        img.onerror = () => reject('Image load error');
        img.src = ev.target.result;
      };
      reader.onerror = () => reject('File read error');
      reader.readAsDataURL(file);
    });
  }

  // upload compressed images + metadata to backend
  saveBtn.addEventListener('click', async () => {
    try {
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
      if (!photoInput.files || photoInput.files.length === 0) {
        alert('Please add at least one product photo');
        return;
      }

      // prepare formdata
      const fd = new FormData();
      fd.append('storeId', localStorage.getItem('storeId') || '');
      fd.append('name', name);
      fd.append('category', category);
      fd.append('price', price);
      fd.append('fabric', fabric);
      fd.append('desc', desc);
      fd.append('sizes', JSON.stringify(selectedSizes));

      // compress files sequentially (avoid huge memory spike)
      const files = Array.from(photoInput.files).slice(0,6); // limit 6
      for (let f of files) {
        // compress
        const compressed = await compressImage(f, 500, 1600).catch(e => {
          console.warn('compress fail, using original', e);
          return f;
        });
        // append (name preserved)
        fd.append('images', compressed, compressed.name || f.name);
      }

      // POST to backend
      saveBtn.disabled = true;
      saveBtn.textContent = 'Uploading...';

      const res = await fetch('/api/upload-product', { method: 'POST', body: fd });
      const json = await res.json();
      if (json.ok) {
        alert('✅ Product added successfully');
        window.location.reload();
      } else {
        console.error('Upload response', json);
        alert('Upload failed: ' + (json.message || 'Server error'));
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Product';
      }
    } catch (err) {
      console.error(err);
      alert('Network or compression error. Check console.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Product';
    }
  });


  // Initial build: populate nothing, but ensure sizes default
  buildAllSizes();

})();
