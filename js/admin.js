(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;

  let toastTimer = null;
  let activeTab = 'catalog';
  let briefStatusFilter = 'Semua';
  let pendingImageData = '';

  function showToast(msg) {
    const toast = document.getElementById('toast-notice');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3000);
  }

  function isLoggedIn() {
    try {
      return global.localStorage.getItem(Store.STORAGE_KEYS.ADMIN_SESSION) === 'demo_active';
    } catch (err) {
      return false;
    }
  }

  function clearSession() {
    try {
      global.localStorage.removeItem(Store.STORAGE_KEYS.ADMIN_SESSION);
    } catch (err) {
      // Ignore storage errors in restricted environments
    }
  }

  function initLogout() {
    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
      clearSession();
      global.location.assign('./admin-login.html');
    });
  }

  function initTabs() {
    const tabBtns = document.querySelectorAll('[data-admin-tab]');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.adminTab;
        tabBtns.forEach((b) => {
          const isCurrent = b.dataset.adminTab === activeTab;
          b.setAttribute('aria-selected', String(isCurrent));
          b.setAttribute('aria-pressed', String(isCurrent));
        });
        document.querySelectorAll('.admin-panel').forEach((panel) => {
          panel.hidden = panel.id !== `panel-${activeTab}`;
        });
      });
    });
  }

  function updateSummaryCounts() {
    const catalog = Store.getCatalog();
    const blog = Store.getBlog();
    const briefs = Store.getBriefs();
    const settings = Store.getSettings();

    document.getElementById('count-catalog').textContent = String(catalog.length);
    document.getElementById('count-blog').textContent = String(blog.length);
    document.getElementById('count-briefs').textContent = String(briefs.length);
    const chipTotal = (settings.visualStyles?.length || 0) + (settings.deliverableFormats?.length || 0);
    document.getElementById('count-chips').textContent = String(chipTotal);
  }

  /* ========================================================================
     Tab 1: Catalog CRUD
     ======================================================================== */

  function populatePresetSelect() {
    const select = document.getElementById('cat-preset');
    if (!select) return;
    select.innerHTML = '';
    Object.entries(Store.SVG_PRESETS).forEach(([key, obj]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = obj.label;
      select.appendChild(opt);
    });
  }

  function updateImagePreview(src, label) {
    const box = document.getElementById('cat-upload-preview');
    const img = document.getElementById('cat-preview-img');
    const info = document.getElementById('cat-preview-info');
    if (!box || !img || !info) return;

    if (!src || !Store.isSafeImageSource(src)) {
      box.hidden = true;
      img.removeAttribute('src');
      info.textContent = '';
      return;
    }

    img.src = src;
    info.textContent = label || 'Foto siap tampil di landing page';
    box.hidden = false;
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak dikenali peramban.'));
        img.onload = () => {
          const maxEdge = 960;
          let { width, height } = img;
          if (width > maxEdge || height > maxEdge) {
            if (width >= height) {
              height = Math.round((height * maxEdge) / width);
              width = maxEdge;
            } else {
              width = Math.round((width * maxEdge) / height);
              height = maxEdge;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);

          let dataUrl = canvas.toDataURL('image/webp', 0.82);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
          resolve(dataUrl);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function resetCatalogForm() {
    pendingImageData = '';
    document.getElementById('cat-id').value = '';
    document.getElementById('catalog-crud-form').reset();
    document.getElementById('catalog-form-title').textContent = 'Tambah Karya Katalog';
    document.getElementById('cat-submit-btn').textContent = 'Simpan Karya';
    document.getElementById('cat-cancel-edit').hidden = true;
    document.getElementById('cat-form-error').hidden = true;
    updateImagePreview('');
  }

  function renderCatalogTable() {
    const catalog = Store.getCatalog();
    const tbody = document.getElementById('admin-catalog-tbody');
    const stateBox = document.getElementById('admin-catalog-state');
    const wrap = document.getElementById('admin-catalog-table-wrap');
    if (!tbody || !stateBox || !wrap) return;

    if (catalog.length === 0) {
      wrap.hidden = true;
      stateBox.hidden = false;
      stateBox.innerHTML = `
        <h3>Katalog Masih Kosong</h3>
        <p>Tambahkan karya baru melalui formulir di samping atau klik Reset Data Demo untuk memulihkan 6 contoh portofolio.</p>
      `;
      return;
    }

    wrap.hidden = false;
    stateBox.hidden = true;

    tbody.innerHTML = catalog
      .map(
        (item) => `
          <tr>
            <td>
              <div style="display: flex; align-items: center; gap: 0.7rem;">
                <div class="admin-thumb-mini">${Store.getArtworkMarkup(item)}</div>
                <div>
                  <strong>${Store.escapeHtml(item.title)}</strong><br />
                  <span style="font-size: 0.8rem; color: var(--ink-muted);">${Store.escapeHtml(item.style)}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="tag-pill is-olive">${Store.escapeHtml(item.category)}</span><br />
              <span style="font-size: 0.8rem;">${Store.escapeHtml(item.industry)}</span>
            </td>
            <td>${Store.escapeHtml(item.turnaround)}</td>
            <td>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-sm btn-outline" data-edit-cat="${Store.escapeHtml(item.id)}">Edit</button>
                <button type="button" class="btn btn-sm btn-dark" data-del-cat="${Store.escapeHtml(item.id)}">Hapus</button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');

    tbody.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = Store.getCatalog().find((c) => c.id === btn.dataset.editCat);
        if (!item) return;
        document.getElementById('cat-id').value = item.id;
        document.getElementById('cat-title').value = item.title;
        document.getElementById('cat-category').value = item.category;
        document.getElementById('cat-industry').value = item.industry;
        document.getElementById('cat-style').value = item.style;
        document.getElementById('cat-turnaround').value = item.turnaround;
        document.getElementById('cat-deliverables').value = item.deliverables;
        document.getElementById('cat-summary').value = item.summary;
        document.getElementById('cat-preset').value = item.presetKey || 'kopi-daeng';
        document.getElementById('cat-image-url').value = item.imageUrl || '';
        pendingImageData = item.imageData || '';
        updateImagePreview(
          pendingImageData || item.imageUrl || '',
          pendingImageData ? 'Foto unggahan tersimpan' : item.imageUrl ? 'Menggunakan URL/path gambar' : ''
        );

        document.getElementById('catalog-form-title').textContent = 'Edit Karya Katalog';
        document.getElementById('cat-submit-btn').textContent = 'Perbarui Karya';
        document.getElementById('cat-cancel-edit').hidden = false;
        document.getElementById('cat-title').focus();
      });
    });

    tbody.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Store.getCatalog().filter((c) => c.id !== btn.dataset.delCat);
        Store.saveCatalog(next);
        renderCatalogTable();
        updateSummaryCounts();
        showToast('Karya berhasil dihapus dari katalog.');
      });
    });
  }

  function initCatalogCrud() {
    populatePresetSelect();

    const fileInput = document.getElementById('cat-image-file');
    const urlInput = document.getElementById('cat-image-url');
    const clearBtn = document.getElementById('cat-clear-image');
    const errBox = document.getElementById('cat-form-error');

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        errBox.textContent = 'Pilih file gambar berformat PNG, JPG, WebP, atau GIF.';
        errBox.hidden = false;
        fileInput.value = '';
        return;
      }

      try {
        errBox.hidden = true;
        const compressed = await compressImageFile(file);
        pendingImageData = compressed;
        const approxKb = Math.max(1, Math.round((compressed.length * 3) / 4 / 1024));
        updateImagePreview(compressed, `Foto siap (${approxKb} KB setelah kompresi)`);
      } catch (err) {
        errBox.textContent = err.message || 'Gagal memproses foto yang diunggah.';
        errBox.hidden = false;
      }
    });

    urlInput?.addEventListener('input', () => {
      if (!pendingImageData) {
        updateImagePreview(urlInput.value.trim(), 'Pratinjau URL/path gambar');
      }
    });

    clearBtn?.addEventListener('click', () => {
      pendingImageData = '';
      if (fileInput) fileInput.value = '';
      if (urlInput) urlInput.value = '';
      updateImagePreview('');
    });

    document.getElementById('cat-cancel-edit')?.addEventListener('click', resetCatalogForm);

    document.getElementById('catalog-crud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('cat-id').value.trim();
      const title = document.getElementById('cat-title').value.trim();
      const category = document.getElementById('cat-category').value;
      const industry = document.getElementById('cat-industry').value.trim();
      const style = document.getElementById('cat-style').value.trim();
      const turnaround = document.getElementById('cat-turnaround').value.trim();
      const deliverables = document.getElementById('cat-deliverables').value.trim();
      const summary = document.getElementById('cat-summary').value.trim();
      const presetKey = document.getElementById('cat-preset').value;
      const imageUrl = document.getElementById('cat-image-url').value.trim();

      if (!title || !industry || !style || !turnaround || !deliverables || !summary) {
        errBox.textContent = 'Lengkapi seluruh kolom bertanda bintang (*) sebelum menyimpan karya.';
        errBox.hidden = false;
        return;
      }
      if (imageUrl && !Store.isSafeImageSource(imageUrl)) {
        errBox.textContent = 'URL atau path gambar tidak valid. Gunakan https://... atau ./assets/nama.jpg.';
        errBox.hidden = false;
        return;
      }

      errBox.hidden = true;
      const catalog = Store.getCatalog();
      const payload = {
        id: id || `cat-${Date.now()}`,
        title,
        category,
        industry,
        style,
        turnaround,
        deliverables,
        summary,
        presetKey,
        imageUrl,
        imageData: pendingImageData
      };

      if (id) {
        const idx = catalog.findIndex((c) => c.id === id);
        if (idx >= 0) catalog[idx] = payload;
      } else {
        catalog.unshift(payload);
      }

      const saved = Store.saveCatalog(catalog);
      if (!saved) {
        errBox.textContent = 'Penyimpanan peramban penuh. Hapus beberapa karya lama atau gunakan foto dengan ukuran lebih kecil.';
        errBox.hidden = false;
        return;
      }

      resetCatalogForm();
      renderCatalogTable();
      updateSummaryCounts();
      showToast(id ? 'Karya katalog diperbarui.' : 'Karya baru ditambahkan ke katalog.');
    });
  }

  /* ========================================================================
     Tab 2: Microblog CRUD
     ======================================================================== */

  function resetBlogForm() {
    document.getElementById('blog-id').value = '';
    document.getElementById('blog-crud-form').reset();
    document.getElementById('blog-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('blog-form-title').textContent = 'Tambah Catatan Studio';
    document.getElementById('blog-submit-btn').textContent = 'Simpan Catatan';
    document.getElementById('blog-cancel-edit').hidden = true;
    document.getElementById('blog-form-error').hidden = true;
  }

  function renderBlogTable() {
    const posts = Store.getBlog();
    const tbody = document.getElementById('admin-blog-tbody');
    const stateBox = document.getElementById('admin-blog-state');
    const wrap = document.getElementById('admin-blog-table-wrap');
    if (!tbody || !stateBox || !wrap) return;

    if (posts.length === 0) {
      wrap.hidden = true;
      stateBox.hidden = false;
      stateBox.innerHTML = `
        <h3>Belum Ada Catatan Studio</h3>
        <p>Buat catatan baru lewat formulir di sebelah kiri agar tampil pada bagian Catatan di halaman publik.</p>
      `;
      return;
    }

    wrap.hidden = false;
    stateBox.hidden = true;

    tbody.innerHTML = posts
      .map(
        (post) => `
          <tr>
            <td><strong>${Store.escapeHtml(post.title)}</strong></td>
            <td>
              <span class="tag-pill">${Store.escapeHtml(post.category)}</span><br />
              <span style="font-size: 0.8rem;">${Store.escapeHtml(post.date)}</span>
            </td>
            <td>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-sm btn-outline" data-edit-blog="${Store.escapeHtml(post.id)}">Edit</button>
                <button type="button" class="btn btn-sm btn-dark" data-del-blog="${Store.escapeHtml(post.id)}">Hapus</button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');

    tbody.querySelectorAll('[data-edit-blog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = Store.getBlog().find((p) => p.id === btn.dataset.editBlog);
        if (!post) return;
        document.getElementById('blog-id').value = post.id;
        document.getElementById('blog-title').value = post.title;
        document.getElementById('blog-category').value = post.category;
        document.getElementById('blog-date').value = post.date;
        document.getElementById('blog-excerpt').value = post.excerpt;
        document.getElementById('blog-content').value = post.content;

        document.getElementById('blog-form-title').textContent = 'Edit Catatan Studio';
        document.getElementById('blog-submit-btn').textContent = 'Perbarui Catatan';
        document.getElementById('blog-cancel-edit').hidden = false;
        document.getElementById('blog-title').focus();
      });
    });

    tbody.querySelectorAll('[data-del-blog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Store.getBlog().filter((p) => p.id !== btn.dataset.delBlog);
        Store.saveBlog(next);
        renderBlogTable();
        updateSummaryCounts();
        showToast('Catatan dihapus.');
      });
    });
  }

  function initBlogCrud() {
    document.getElementById('blog-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('blog-cancel-edit')?.addEventListener('click', resetBlogForm);

    document.getElementById('blog-crud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const errBox = document.getElementById('blog-form-error');
      const id = document.getElementById('blog-id').value.trim();
      const title = document.getElementById('blog-title').value.trim();
      const category = document.getElementById('blog-category').value.trim();
      const date = document.getElementById('blog-date').value;
      const excerpt = document.getElementById('blog-excerpt').value.trim();
      const content = document.getElementById('blog-content').value.trim();

      if (!title || !category || !date || !excerpt || !content) {
        errBox.textContent = 'Isi semua kolom catatan studio terlebih dahulu.';
        errBox.hidden = false;
        return;
      }

      errBox.hidden = true;
      const posts = Store.getBlog();
      const payload = {
        id: id || `blog-${Date.now()}`,
        title,
        category,
        date,
        excerpt,
        content
      };

      if (id) {
        const idx = posts.findIndex((p) => p.id === id);
        if (idx >= 0) posts[idx] = payload;
      } else {
        posts.unshift(payload);
      }

      Store.saveBlog(posts);
      resetBlogForm();
      renderBlogTable();
      updateSummaryCounts();
      showToast(id ? 'Catatan studio diperbarui.' : 'Catatan studio diterbitkan.');
    });
  }

  /* ========================================================================
     Tab 3: Template Chips & Slot Availability Manager
     ======================================================================== */

  function renderChipManager(containerId, settingKey) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const settings = Store.getSettings();
    const list = settings[settingKey] || [];

    if (list.length === 0) {
      container.innerHTML = '<span style="font-size: 0.85rem; color: var(--ink-muted);">Belum ada chip aktif. Tambahkan minimal 1 chip di bawah.</span>';
      return;
    }

    container.innerHTML = list
      .map(
        (label, idx) => `
          <span class="chip-manage-pill" data-chip-idx="${idx}">
            <span class="chip-label-text">${Store.escapeHtml(label)}</span>
            <button type="button" class="ref-remove" data-edit-chip="${idx}" aria-label="Edit ${Store.escapeHtml(label)}" title="Edit">&#9998;</button>
            <button type="button" class="ref-remove" data-del-chip="${idx}" aria-label="Hapus ${Store.escapeHtml(label)}" title="Hapus">&times;</button>
          </span>
        `
      )
      .join('');

    container.querySelectorAll('[data-del-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.delChip);
        const current = Store.getSettings();
        if ((current[settingKey] || []).length <= 1) {
          showToast('Sisakan minimal 1 opsi agar wizard tetap memiliki pilihan.');
          return;
        }
        current[settingKey] = current[settingKey].filter((_, i) => i !== idx);
        Store.saveSettings(current);
        renderChipManager(containerId, settingKey);
        updateSummaryCounts();
        showToast('Opsi chip dihapus.');
      });
    });

    container.querySelectorAll('[data-edit-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.editChip);
        const pill = btn.closest('.chip-manage-pill');
        const current = Store.getSettings();
        const oldVal = current[settingKey][idx];
        if (!pill) return;

        pill.innerHTML = `
          <input type="text" class="input-control" style="min-height: 34px; padding: 0.25rem 0.5rem; width: 150px;" value="${Store.escapeHtml(oldVal)}" aria-label="Ubah teks chip" />
          <button type="button" class="btn btn-sm btn-primary" style="min-height: 34px; padding: 0.2rem 0.6rem;">Simpan</button>
        `;
        const input = pill.querySelector('input');
        const saveBtn = pill.querySelector('button');
        input.focus();

        function commitEdit() {
          const val = input.value.trim();
          if (!val) {
            renderChipManager(containerId, settingKey);
            return;
          }
          current[settingKey][idx] = val;
          Store.saveSettings(current);
          renderChipManager(containerId, settingKey);
          showToast('Label chip diperbarui.');
        }

        saveBtn.addEventListener('click', commitEdit);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitEdit();
          } else if (e.key === 'Escape') {
            renderChipManager(containerId, settingKey);
          }
        });
      });
    });
  }

  function initSettingsManager() {
    const slotForm = document.getElementById('slot-settings-form');
    const availInput = document.getElementById('setting-availability');

    slotForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = availInput.value.trim();
      if (!text) {
        showToast('Teks status slot tidak boleh kosong.');
        return;
      }
      const settings = Store.getSettings();
      settings.availabilityText = text;
      Store.saveSettings(settings);
      showToast('Status ketersediaan slot diperbarui di halaman publik.');
    });

    function bindAddChip(formId, inputId, settingKey, containerId) {
      document.getElementById(formId)?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById(inputId);
        const val = input.value.trim();
        if (!val) return;
        const settings = Store.getSettings();
        settings[settingKey] = [...(settings[settingKey] || []), val];
        Store.saveSettings(settings);
        input.value = '';
        renderChipManager(containerId, settingKey);
        updateSummaryCounts();
        showToast(`"${val}" ditambahkan ke opsi wizard.`);
      });
    }

    bindAddChip('add-style-chip-form', 'new-style-chip', 'visualStyles', 'manage-style-chips');
    bindAddChip('add-format-chip-form', 'new-format-chip', 'deliverableFormats', 'manage-format-chips');

    initLogoCropper();
  }

  function initLogoCropper() {
    const fileInput = document.getElementById('logo-file-input');
    const resetLogoBtn = document.getElementById('reset-logo-btn');
    const dialog = document.getElementById('logo-crop-dialog');
    const canvas = document.getElementById('logo-crop-canvas');
    const zoomRange = document.getElementById('crop-zoom-range');
    const resetPosBtn = document.getElementById('crop-reset-pos');
    const saveBtn = document.getElementById('crop-save-btn');
    const closeBtn = document.getElementById('close-crop-dialog');
    const ratioBtns = document.querySelectorAll('[data-crop-ratio]');
    if (!fileInput || !dialog || !canvas) return;

    const STAGE = 300;
    const RATIOS = {
      '1:1': { w: 230, h: 230 },
      '3:4': { w: 195, h: 260 },
      '4:3': { w: 260, h: 195 }
    };

    const cropState = {
      img: null,
      ratioKey: '1:1',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      dragging: false,
      startX: 0,
      startY: 0
    };

    function getCropBox() {
      const dim = RATIOS[cropState.ratioKey] || RATIOS['1:1'];
      return {
        x: (STAGE - dim.w) / 2,
        y: (STAGE - dim.h) / 2,
        w: dim.w,
        h: dim.h
      };
    }

    function getScaleMetrics() {
      const box = getCropBox();
      const img = cropState.img;
      const baseScale = Math.max(box.w / img.naturalWidth, box.h / img.naturalHeight);
      const scale = baseScale * cropState.zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const maxOffsetX = Math.max(0, (drawW - box.w) / 2);
      const maxOffsetY = Math.max(0, (drawH - box.h) / 2);
      cropState.offsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, cropState.offsetX));
      cropState.offsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, cropState.offsetY));
      const drawX = box.x + (box.w - drawW) / 2 + cropState.offsetX;
      const drawY = box.y + (box.h - drawH) / 2 + cropState.offsetY;
      return { box, scale, drawW, drawH, drawX, drawY };
    }

    function drawCropStage() {
      if (!cropState.img) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { box, drawW, drawH, drawX, drawY } = getScaleMetrics();

      ctx.clearRect(0, 0, STAGE, STAGE);
      ctx.fillStyle = '#0F1B36';
      ctx.fillRect(0, 0, STAGE, STAGE);
      ctx.drawImage(cropState.img, drawX, drawY, drawW, drawH);

      // Darken outer margin outside crop box
      ctx.fillStyle = 'rgba(15, 27, 54, 0.58)';
      ctx.fillRect(0, 0, STAGE, box.y);
      ctx.fillRect(0, box.y + box.h, STAGE, STAGE - (box.y + box.h));
      ctx.fillRect(0, box.y, box.x, box.h);
      ctx.fillRect(box.x + box.w, box.y, STAGE - (box.x + box.w), box.h);

      // Crisp crop border & rule-of-thirds guides
      ctx.strokeStyle = '#F7F3EE';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      ctx.strokeStyle = 'rgba(247, 243, 238, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i += 1) {
        const vx = box.x + (box.w * i) / 3;
        const hy = box.y + (box.h * i) / 3;
        ctx.beginPath();
        ctx.moveTo(vx, box.y);
        ctx.lineTo(vx, box.y + box.h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(box.x, hy);
        ctx.lineTo(box.x + box.w, hy);
        ctx.stroke();
      }
    }

    function resetTransform() {
      cropState.zoom = 1;
      cropState.offsetX = 0;
      cropState.offsetY = 0;
      if (zoomRange) zoomRange.value = '1';
      drawCropStage();
    }

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Pilih file gambar (PNG, JPG, WebP, atau GIF).');
        fileInput.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          cropState.img = img;
          cropState.ratioKey = '1:1';
          ratioBtns.forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.cropRatio === '1:1'));
          });
          resetTransform();
          dialog.showModal();
        };
        img.onerror = () => showToast('Gagal memuat gambar logo.');
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });

    ratioBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        cropState.ratioKey = btn.dataset.cropRatio;
        ratioBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        drawCropStage();
      });
    });

    zoomRange?.addEventListener('input', () => {
      cropState.zoom = Number(zoomRange.value) || 1;
      drawCropStage();
    });

    resetPosBtn?.addEventListener('click', resetTransform);

    canvas.addEventListener('pointerdown', (e) => {
      cropState.dragging = true;
      cropState.startX = e.clientX;
      cropState.startY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!cropState.dragging) return;
      const rect = canvas.getBoundingClientRect();
      const ratioScale = STAGE / Math.max(rect.width, 1);
      cropState.offsetX += (e.clientX - cropState.startX) * ratioScale;
      cropState.offsetY += (e.clientY - cropState.startY) * ratioScale;
      cropState.startX = e.clientX;
      cropState.startY = e.clientY;
      drawCropStage();
    });

    function endDrag() {
      cropState.dragging = false;
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    closeBtn?.addEventListener('click', () => {
      fileInput.value = '';
      if (dialog.open) dialog.close();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        fileInput.value = '';
        dialog.close();
      }
    });

    saveBtn?.addEventListener('click', () => {
      if (!cropState.img) return;
      const { box, scale, drawX, drawY } = getScaleMetrics();
      const sx = Math.max(0, (box.x - drawX) / scale);
      const sy = Math.max(0, (box.y - drawY) / scale);
      const sw = Math.min(cropState.img.naturalWidth - sx, box.w / scale);
      const sh = Math.min(cropState.img.naturalHeight - sy, box.h / scale);

      const exportW = Math.round(box.w * 2);
      const exportH = Math.round(box.h * 2);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = exportW;
      outCanvas.height = exportH;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;

      outCtx.drawImage(cropState.img, sx, sy, sw, sh, 0, 0, exportW, exportH);
      let croppedUrl = outCanvas.toDataURL('image/webp', 0.88);
      if (!croppedUrl.startsWith('data:image/webp')) {
        croppedUrl = outCanvas.toDataURL('image/jpeg', 0.88);
      }

      const settings = Store.getSettings();
      settings.logoData = croppedUrl;
      if (!Store.saveSettings(settings)) {
        showToast('Penyimpanan penuh. Coba hapus beberapa data katalog.');
        return;
      }

      renderSettingsPanel();
      Store.applyBrandLogo();
      fileInput.value = '';
      dialog.close();
      showToast('Logo berhasil di-crop dan disimpan.');
    });

    resetLogoBtn?.addEventListener('click', () => {
      const settings = Store.getSettings();
      settings.logoData = '';
      Store.saveSettings(settings);
      fileInput.value = '';
      renderSettingsPanel();
      Store.applyBrandLogo();
      showToast('Logo dikembalikan ke bawaan.');
    });
  }

  function renderSettingsPanel() {
    const settings = Store.getSettings();
    const availInput = document.getElementById('setting-availability');
    const logoPreview = document.getElementById('current-logo-preview');
    if (availInput) availInput.value = settings.availabilityText || '';
    if (logoPreview) {
      logoPreview.src = Store.isSafeImageSource(settings.logoData) ? settings.logoData : './assets/logo.jpg';
    }
    renderChipManager('manage-style-chips', 'visualStyles');
    renderChipManager('manage-format-chips', 'deliverableFormats');
  }

  /* ========================================================================
     Tab 4: Client Briefs Viewer
     ======================================================================== */

  function renderBriefsTable() {
    const briefs = Store.getBriefs();
    const tbody = document.getElementById('admin-briefs-tbody');
    const stateBox = document.getElementById('admin-briefs-state');
    const wrap = document.getElementById('admin-briefs-table-wrap');
    if (!tbody || !stateBox || !wrap) return;

    const filtered =
      briefStatusFilter === 'Semua'
        ? briefs
        : briefs.filter((b) => b.status === briefStatusFilter);

    if (filtered.length === 0) {
      wrap.hidden = true;
      stateBox.hidden = false;
      stateBox.innerHTML = `
        <h3>${briefs.length === 0 ? 'Belum Ada Brief Masuk' : 'Tidak Ada Brief dengan Status Ini'}</h3>
        <p>${
          briefs.length === 0
            ? 'Saat calon klien mengisi Wizard Konsultasi di situs publik dan menekan tombol aksi brief, salinan ringkasan akan otomatis tercatat di sini.'
            : 'Coba ubah filter status di pojok kanan atas untuk melihat brief lainnya.'
        }</p>
        ${briefs.length === 0 ? '<a class="btn btn-primary" href="./index.html#konsultasi">Uji Wizard Konsultasi</a>' : ''}
      `;
      return;
    }

    wrap.hidden = false;
    stateBox.hidden = true;

    tbody.innerHTML = filtered
      .map(
        (b) => `
          <tr>
            <td>
              <strong>${Store.escapeHtml(b.brandName)}</strong><br />
              <span>${Store.escapeHtml(b.clientName)} · ${Store.escapeHtml(b.clientContact)}</span><br />
              <span style="font-size: 0.75rem; color: var(--ink-muted);">Kanal: ${Store.escapeHtml(b.channel || 'Wizard')}</span>
            </td>
            <td>
              <strong>${Store.escapeHtml(b.service)}</strong><br />
              <span style="font-size: 0.8rem;">${Store.escapeHtml(b.turnaround)}</span>
            </td>
            <td>${Store.escapeHtml(b.budget)}</td>
            <td>
              <select class="select-control" style="min-height: 38px; padding: 0.25rem 0.5rem;" data-status-brief="${Store.escapeHtml(b.id)}" aria-label="Status brief ${Store.escapeHtml(b.brandName)}">
                <option value="Baru" ${b.status === 'Baru' ? 'selected' : ''}>Baru</option>
                <option value="Didiskusikan" ${b.status === 'Didiskusikan' ? 'selected' : ''}>Didiskusikan</option>
                <option value="Selesai" ${b.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
              </select>
            </td>
            <td>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-sm btn-outline" data-view-brief="${Store.escapeHtml(b.id)}">Lihat</button>
                <button type="button" class="btn btn-sm btn-outline" data-copy-brief="${Store.escapeHtml(b.id)}">Salin</button>
                <button type="button" class="btn btn-sm btn-dark" data-del-brief="${Store.escapeHtml(b.id)}">Hapus</button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');

    tbody.querySelectorAll('[data-status-brief]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const list = Store.getBriefs();
        const target = list.find((item) => item.id === sel.dataset.statusBrief);
        if (target) {
          target.status = sel.value;
          Store.saveBriefs(list);
          showToast(`Status brief "${target.brandName}" diubah menjadi ${sel.value}.`);
        }
      });
    });

    tbody.querySelectorAll('[data-view-brief]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const brief = Store.getBriefs().find((item) => item.id === btn.dataset.viewBrief);
        const dialog = document.getElementById('brief-detail-dialog');
        if (!brief || !dialog) return;
        document.getElementById('brief-detail-title').textContent = `Brief · ${brief.brandName}`;
        document.getElementById('brief-detail-pre').textContent = brief.summaryText || '';
        dialog.showModal();
      });
    });

    tbody.querySelectorAll('[data-copy-brief]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const brief = Store.getBriefs().find((item) => item.id === btn.dataset.copyBrief);
        if (!brief) return;
        try {
          await navigator.clipboard.writeText(brief.summaryText || '');
          showToast('Teks brief berhasil disalin.');
        } catch (err) {
          showToast('Klik "Lihat" untuk menyalin teks brief secara manual.');
        }
      });
    });

    tbody.querySelectorAll('[data-del-brief]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Store.getBriefs().filter((item) => item.id !== btn.dataset.delBrief);
        Store.saveBriefs(next);
        renderBriefsTable();
        updateSummaryCounts();
        showToast('Brief dihapus dari daftar.');
      });
    });
  }

  function initBriefsTab() {
    document.getElementById('brief-status-filter')?.addEventListener('change', (e) => {
      briefStatusFilter = e.target.value;
      renderBriefsTable();
    });

    const closeBtn = document.getElementById('close-brief-dialog');
    const dialog = document.getElementById('brief-detail-dialog');
    closeBtn?.addEventListener('click', () => {
      if (dialog?.open) dialog.close();
    });
    dialog?.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  function renderAllDashboardData() {
    Store.applyBrandLogo();
    updateSummaryCounts();
    renderCatalogTable();
    renderBlogTable();
    renderSettingsPanel();
    renderBriefsTable();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!isLoggedIn()) {
      global.location.replace('./admin-login.html');
      return;
    }

    initLogout();
    initTabs();
    initCatalogCrud();
    initBlogCrud();
    initSettingsManager();
    initBriefsTab();

    document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
      Store.resetDemoData();
      resetCatalogForm();
      resetBlogForm();
      renderAllDashboardData();
      showToast('Seluruh data demo dikembalikan ke kondisi awal.');
    });

    renderAllDashboardData();
  });
})(window);
