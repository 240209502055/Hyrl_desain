(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;
  const { byId, escapeHtml: esc, showToast } = Store;

  let activeTab = 'catalog';
  let briefStatusFilter = 'Semua';
  let pendingImageData = '';

  const isLoggedIn = () => {
    try { return global.localStorage.getItem(Store.STORAGE_KEYS.ADMIN_SESSION) === 'demo_active'; }
    catch { return false; }
  };

  function renderTableOrEmpty(tbodyId, wrapId, stateId, rows, emptyHtml, rowMapper) {
    const tbody = byId(tbodyId), wrap = byId(wrapId), stateBox = byId(stateId);
    if (!tbody || !wrap || !stateBox) return false;
    if (!rows.length) {
      wrap.hidden = true;
      stateBox.hidden = false;
      stateBox.innerHTML = emptyHtml;
      return false;
    }
    wrap.hidden = false;
    stateBox.hidden = true;
    tbody.innerHTML = rows.map(rowMapper).join('');
    return true;
  }

  function updateSummaryCounts() {
    const catalog = Store.getCatalog(), blog = Store.getBlog(), briefs = Store.getBriefs(), s = Store.getSettings();
    byId('count-catalog').textContent = String(catalog.length);
    byId('count-blog').textContent = String(blog.length);
    byId('count-briefs').textContent = String(briefs.length);
    byId('count-chips').textContent = String((s.visualStyles?.length || 0) + (s.deliverableFormats?.length || 0));
  }

  function updateImagePreview(src, label) {
    const box = byId('cat-upload-preview'), img = byId('cat-preview-img'), info = byId('cat-preview-info');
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
            if (width >= height) { height = Math.round((height * maxEdge) / width); width = maxEdge; }
            else { width = Math.round((width * maxEdge) / height); height = maxEdge; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(rawUrl); return; }
          ctx.drawImage(img, 0, 0, width, height);
          let out = canvas.toDataURL('image/webp', 0.82);
          if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.82);
          resolve(out);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function resetCatalogForm() {
    pendingImageData = '';
    byId('cat-id').value = '';
    byId('catalog-crud-form').reset();
    byId('catalog-form-title').textContent = 'Tambah Karya Katalog';
    byId('cat-submit-btn').textContent = 'Simpan Karya';
    byId('cat-cancel-edit').hidden = true;
    byId('cat-form-error').hidden = true;
    updateImagePreview('');
  }

  function renderCatalogTable() {
    const ok = renderTableOrEmpty(
      'admin-catalog-tbody', 'admin-catalog-table-wrap', 'admin-catalog-state',
      Store.getCatalog(),
      '<h3>Katalog Masih Kosong</h3><p>Tambahkan karya baru atau klik Reset Data Demo.</p>',
      (item) => `<tr>
        <td><div style="display:flex;align-items:center;gap:0.7rem;"><div class="admin-thumb-mini">${Store.getArtworkMarkup(item)}</div><div><strong>${esc(item.title)}</strong><br/><span style="font-size:0.8rem;color:var(--ink-muted);">${esc(item.style)}</span></div></div></td>
        <td><span class="tag-pill is-olive">${esc(item.category)}</span><br/><span style="font-size:0.8rem;">${esc(item.industry)}</span></td>
        <td>${esc(item.turnaround)}</td>
        <td><div class="admin-row-actions"><button type="button" class="btn btn-sm btn-outline" data-edit-cat="${esc(item.id)}">Edit</button><button type="button" class="btn btn-sm btn-dark" data-del-cat="${esc(item.id)}">Hapus</button></div></td>
      </tr>`
    );
    if (!ok) return;

    const tbody = byId('admin-catalog-tbody');
    tbody.querySelectorAll('[data-edit-cat]').forEach((btn) => btn.addEventListener('click', () => {
      const item = Store.getCatalog().find((c) => c.id === btn.dataset.editCat);
      if (!item) return;
      [['cat-id', item.id], ['cat-title', item.title], ['cat-category', item.category], ['cat-industry', item.industry],
        ['cat-style', item.style], ['cat-turnaround', item.turnaround], ['cat-deliverables', item.deliverables],
        ['cat-summary', item.summary], ['cat-preset', item.presetKey || 'kopi-daeng'], ['cat-image-url', item.imageUrl || '']
      ].forEach(([id, v]) => { byId(id).value = v; });
      pendingImageData = item.imageData || '';
      updateImagePreview(pendingImageData || item.imageUrl || '', pendingImageData ? 'Foto unggahan tersimpan' : item.imageUrl ? 'Menggunakan URL/path gambar' : '');
      byId('catalog-form-title').textContent = 'Edit Karya Katalog';
      byId('cat-submit-btn').textContent = 'Perbarui Karya';
      byId('cat-cancel-edit').hidden = false;
      byId('cat-title').focus();
    }));

    tbody.querySelectorAll('[data-del-cat]').forEach((btn) => btn.addEventListener('click', () => {
      Store.saveCatalog(Store.getCatalog().filter((c) => c.id !== btn.dataset.delCat));
      renderCatalogTable();
      updateSummaryCounts();
      showToast('Karya berhasil dihapus dari katalog.');
    }));
  }

  function initCatalogCrud() {
    const presetSel = byId('cat-preset');
    if (presetSel) {
      presetSel.innerHTML = Object.entries(Store.SVG_PRESETS).map(([k, o]) => `<option value="${esc(k)}">${esc(o.label)}</option>`).join('');
    }

    const fileInput = byId('cat-image-file'), urlInput = byId('cat-image-url'), errBox = byId('cat-form-error');
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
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
        updateImagePreview(compressed, `Foto siap (${Math.max(1, Math.round((compressed.length * 3) / 4 / 1024))} KB setelah kompresi)`);
      } catch (err) {
        errBox.textContent = err.message || 'Gagal memproses foto yang diunggah.';
        errBox.hidden = false;
      }
    });

    urlInput?.addEventListener('input', () => { if (!pendingImageData) updateImagePreview(urlInput.value.trim(), 'Pratinjau URL/path gambar'); });
    byId('cat-clear-image')?.addEventListener('click', () => { pendingImageData = ''; if (fileInput) fileInput.value = ''; if (urlInput) urlInput.value = ''; updateImagePreview(''); });
    byId('cat-cancel-edit')?.addEventListener('click', resetCatalogForm);

    byId('catalog-crud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = byId('cat-id').value.trim();
      const fields = ['cat-title', 'cat-category', 'cat-industry', 'cat-style', 'cat-turnaround', 'cat-deliverables', 'cat-summary']
        .map((fid) => byId(fid).value.trim());
      const [title, category, industry, style, turnaround, deliverables, summary] = fields;
      const presetKey = byId('cat-preset').value;
      const imageUrl = urlInput.value.trim();

      if (fields.some((v) => !v)) {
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
      const payload = { id: id || `cat-${Date.now()}`, title, category, industry, style, turnaround, deliverables, summary, presetKey, imageUrl, imageData: pendingImageData };
      if (id) {
        const idx = catalog.findIndex((c) => c.id === id);
        if (idx >= 0) catalog[idx] = payload;
      } else catalog.unshift(payload);

      if (!Store.saveCatalog(catalog)) {
        errBox.textContent = 'Penyimpanan peramban penuh. Hapus beberapa karya lama atau gunakan foto lebih kecil.';
        errBox.hidden = false;
        return;
      }
      resetCatalogForm();
      renderCatalogTable();
      updateSummaryCounts();
      showToast(id ? 'Karya katalog diperbarui.' : 'Karya baru ditambahkan ke katalog.');
    });
  }

  function resetBlogForm() {
    byId('blog-id').value = '';
    byId('blog-crud-form').reset();
    byId('blog-date').value = new Date().toISOString().slice(0, 10);
    byId('blog-form-title').textContent = 'Tambah Catatan Studio';
    byId('blog-submit-btn').textContent = 'Simpan Catatan';
    byId('blog-cancel-edit').hidden = true;
    byId('blog-form-error').hidden = true;
  }

  function renderBlogTable() {
    const ok = renderTableOrEmpty(
      'admin-blog-tbody', 'admin-blog-table-wrap', 'admin-blog-state',
      Store.getBlog(),
      '<h3>Belum Ada Catatan Studio</h3><p>Buat catatan baru lewat formulir di sebelah kiri.</p>',
      (post) => `<tr>
        <td><strong>${esc(post.title)}</strong></td>
        <td><span class="tag-pill">${esc(post.category)}</span><br/><span style="font-size:0.8rem;">${esc(post.date)}</span></td>
        <td><div class="admin-row-actions"><button type="button" class="btn btn-sm btn-outline" data-edit-blog="${esc(post.id)}">Edit</button><button type="button" class="btn btn-sm btn-dark" data-del-blog="${esc(post.id)}">Hapus</button></div></td>
      </tr>`
    );
    if (!ok) return;

    const tbody = byId('admin-blog-tbody');
    tbody.querySelectorAll('[data-edit-blog]').forEach((btn) => btn.addEventListener('click', () => {
      const p = Store.getBlog().find((x) => x.id === btn.dataset.editBlog);
      if (!p) return;
      [['blog-id', p.id], ['blog-title', p.title], ['blog-category', p.category], ['blog-date', p.date], ['blog-excerpt', p.excerpt], ['blog-content', p.content]]
        .forEach(([id, v]) => { byId(id).value = v; });
      byId('blog-form-title').textContent = 'Edit Catatan Studio';
      byId('blog-submit-btn').textContent = 'Perbarui Catatan';
      byId('blog-cancel-edit').hidden = false;
      byId('blog-title').focus();
    }));

    tbody.querySelectorAll('[data-del-blog]').forEach((btn) => btn.addEventListener('click', () => {
      Store.saveBlog(Store.getBlog().filter((p) => p.id !== btn.dataset.delBlog));
      renderBlogTable();
      updateSummaryCounts();
      showToast('Catatan dihapus.');
    }));
  }

  function initBlogCrud() {
    byId('blog-date').value = new Date().toISOString().slice(0, 10);
    byId('blog-cancel-edit')?.addEventListener('click', resetBlogForm);
    byId('blog-crud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const errBox = byId('blog-form-error'), id = byId('blog-id').value.trim();
      const vals = ['blog-title', 'blog-category', 'blog-date', 'blog-excerpt', 'blog-content'].map((fid) => byId(fid).value.trim());
      if (vals.some((v) => !v)) { errBox.textContent = 'Isi semua kolom catatan studio terlebih dahulu.'; errBox.hidden = false; return; }
      errBox.hidden = true;

      const [title, category, date, excerpt, content] = vals;
      const posts = Store.getBlog();
      const payload = { id: id || `blog-${Date.now()}`, title, category, date, excerpt, content };
      if (id) {
        const idx = posts.findIndex((p) => p.id === id);
        if (idx >= 0) posts[idx] = payload;
      } else posts.unshift(payload);

      Store.saveBlog(posts);
      resetBlogForm();
      renderBlogTable();
      updateSummaryCounts();
      showToast(id ? 'Catatan studio diperbarui.' : 'Catatan studio diterbitkan.');
    });
  }

  function renderChipManager(containerId, settingKey) {
    const container = byId(containerId);
    if (!container) return;
    const list = Store.getSettings()[settingKey] || [];
    if (!list.length) { container.innerHTML = '<span style="font-size:0.85rem;color:var(--ink-muted);">Belum ada chip aktif.</span>'; return; }

    container.innerHTML = list.map((label, i) => `<span class="chip-manage-pill">
      <span>${esc(label)}</span>
      <button type="button" class="ref-remove" data-edit-chip="${i}" aria-label="Edit ${esc(label)}" title="Edit">&#9998;</button>
      <button type="button" class="ref-remove" data-del-chip="${i}" aria-label="Hapus ${esc(label)}" title="Hapus">&times;</button>
    </span>`).join('');

    container.querySelectorAll('[data-del-chip]').forEach((btn) => btn.addEventListener('click', () => {
      const s = Store.getSettings();
      if ((s[settingKey] || []).length <= 1) { showToast('Sisakan minimal 1 opsi agar wizard tetap memiliki pilihan.'); return; }
      s[settingKey] = s[settingKey].filter((_, idx) => idx !== Number(btn.dataset.delChip));
      Store.saveSettings(s);
      renderChipManager(containerId, settingKey);
      updateSummaryCounts();
      showToast('Opsi chip dihapus.');
    }));

    container.querySelectorAll('[data-edit-chip]').forEach((btn) => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.editChip), pill = btn.closest('.chip-manage-pill'), s = Store.getSettings();
      if (!pill) return;
      pill.innerHTML = `<input type="text" class="input-control" style="min-height:34px;padding:0.25rem 0.5rem;width:150px;" value="${esc(s[settingKey][idx])}" aria-label="Ubah teks chip"/><button type="button" class="btn btn-sm btn-primary" style="min-height:34px;padding:0.2rem 0.6rem;">Simpan</button>`;
      const input = pill.querySelector('input');
      const commit = () => {
        const val = input.value.trim();
        if (val) { s[settingKey][idx] = val; Store.saveSettings(s); showToast('Label chip diperbarui.'); }
        renderChipManager(containerId, settingKey);
      };
      input.focus();
      pill.querySelector('button').addEventListener('click', commit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); }
        else if (e.key === 'Escape') renderChipManager(containerId, settingKey);
      });
    }));
  }

  function initLogoCropper() {
    const fileInput = byId('logo-file-input'), dialog = byId('logo-crop-dialog'), canvas = byId('logo-crop-canvas');
    const zoomRange = byId('crop-zoom-range'), ratioBtns = document.querySelectorAll('[data-crop-ratio]');
    if (!fileInput || !dialog || !canvas) return;

    const STAGE = 300;
    const RATIOS = { '1:1': { w: 230, h: 230 }, '3:4': { w: 195, h: 260 }, '4:3': { w: 260, h: 195 } };
    const crop = { img: null, ratioKey: '1:1', zoom: 1, ox: 0, oy: 0, drag: false, sx: 0, sy: 0 };

    const getMetrics = () => {
      const dim = RATIOS[crop.ratioKey] || RATIOS['1:1'];
      const box = { x: (STAGE - dim.w) / 2, y: (STAGE - dim.h) / 2, w: dim.w, h: dim.h };
      const scale = Math.max(box.w / crop.img.naturalWidth, box.h / crop.img.naturalHeight) * crop.zoom;
      const drawW = crop.img.naturalWidth * scale, drawH = crop.img.naturalHeight * scale;
      const mx = Math.max(0, (drawW - box.w) / 2), my = Math.max(0, (drawH - box.h) / 2);
      crop.ox = Math.max(-mx, Math.min(mx, crop.ox));
      crop.oy = Math.max(-my, Math.min(my, crop.oy));
      return { box, scale, drawW, drawH, drawX: box.x + (box.w - drawW) / 2 + crop.ox, drawY: box.y + (box.h - drawH) / 2 + crop.oy };
    };

    const drawStage = () => {
      if (!crop.img) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { box, drawW, drawH, drawX, drawY } = getMetrics();
      ctx.fillStyle = '#0F1B36';
      ctx.fillRect(0, 0, STAGE, STAGE);
      ctx.drawImage(crop.img, drawX, drawY, drawW, drawH);

      ctx.fillStyle = 'rgba(15, 27, 54, 0.58)';
      ctx.fillRect(0, 0, STAGE, box.y);
      ctx.fillRect(0, box.y + box.h, STAGE, STAGE - (box.y + box.h));
      ctx.fillRect(0, box.y, box.x, box.h);
      ctx.fillRect(box.x + box.w, box.y, STAGE - (box.x + box.w), box.h);

      ctx.strokeStyle = '#F7F3EE';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = 'rgba(247, 243, 238, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i += 1) {
        const vx = box.x + (box.w * i) / 3, hy = box.y + (box.h * i) / 3;
        ctx.beginPath(); ctx.moveTo(vx, box.y); ctx.lineTo(vx, box.y + box.h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(box.x, hy); ctx.lineTo(box.x + box.w, hy); ctx.stroke();
      }
    };

    const resetTransform = () => { crop.zoom = 1; crop.ox = 0; crop.oy = 0; if (zoomRange) zoomRange.value = '1'; drawStage(); };

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { showToast('Pilih file gambar (PNG, JPG, WebP, atau GIF).'); fileInput.value = ''; return; }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          crop.img = img;
          crop.ratioKey = '1:1';
          ratioBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cropRatio === '1:1')));
          resetTransform();
          dialog.showModal();
        };
        img.onerror = () => showToast('Gagal memuat gambar logo.');
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });

    ratioBtns.forEach((btn) => btn.addEventListener('click', () => {
      crop.ratioKey = btn.dataset.cropRatio;
      ratioBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawStage();
    }));

    zoomRange?.addEventListener('input', () => { crop.zoom = Number(zoomRange.value) || 1; drawStage(); });
    byId('crop-reset-pos')?.addEventListener('click', resetTransform);

    canvas.addEventListener('pointerdown', (e) => { crop.drag = true; crop.sx = e.clientX; crop.sy = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!crop.drag) return;
      const ratioScale = STAGE / Math.max(canvas.getBoundingClientRect().width, 1);
      crop.ox += (e.clientX - crop.sx) * ratioScale;
      crop.oy += (e.clientY - crop.sy) * ratioScale;
      crop.sx = e.clientX;
      crop.sy = e.clientY;
      drawStage();
    });
    ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => { crop.drag = false; }));

    byId('close-crop-dialog')?.addEventListener('click', () => { fileInput.value = ''; if (dialog.open) dialog.close(); });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) fileInput.value = ''; });

    byId('crop-save-btn')?.addEventListener('click', () => {
      if (!crop.img) return;
      const { box, scale, drawX, drawY } = getMetrics();
      const sx = Math.max(0, (box.x - drawX) / scale), sy = Math.max(0, (box.y - drawY) / scale);
      const sw = Math.min(crop.img.naturalWidth - sx, box.w / scale), sh = Math.min(crop.img.naturalHeight - sy, box.h / scale);
      const out = document.createElement('canvas');
      out.width = Math.round(box.w * 2);
      out.height = Math.round(box.h * 2);
      const ctx = out.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(crop.img, sx, sy, sw, sh, 0, 0, out.width, out.height);
      let url = out.toDataURL('image/webp', 0.88);
      if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/jpeg', 0.88);

      const s = Store.getSettings();
      s.logoData = url;
      if (!Store.saveSettings(s)) { showToast('Penyimpanan penuh. Coba hapus beberapa data katalog.'); return; }
      renderSettingsPanel();
      Store.applyBrandLogo();
      fileInput.value = '';
      dialog.close();
      showToast('Logo berhasil di-crop dan disimpan.');
    });

    byId('reset-logo-btn')?.addEventListener('click', () => {
      const s = Store.getSettings();
      s.logoData = '';
      Store.saveSettings(s);
      fileInput.value = '';
      renderSettingsPanel();
      Store.applyBrandLogo();
      showToast('Logo dikembalikan ke bawaan.');
    });
  }

  function initSettingsManager() {
    byId('slot-settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = byId('setting-availability').value.trim();
      if (!text) { showToast('Teks status slot tidak boleh kosong.'); return; }
      const s = Store.getSettings();
      s.availabilityText = text;
      Store.saveSettings(s);
      showToast('Status ketersediaan slot diperbarui di halaman publik.');
    });

    [['add-style-chip-form', 'new-style-chip', 'visualStyles', 'manage-style-chips'],
      ['add-format-chip-form', 'new-format-chip', 'deliverableFormats', 'manage-format-chips']
    ].forEach(([fid, iid, key, cid]) => {
      byId(fid)?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = byId(iid), val = input.value.trim();
        if (!val) return;
        const s = Store.getSettings();
        s[key] = [...(s[key] || []), val];
        Store.saveSettings(s);
        input.value = '';
        renderChipManager(cid, key);
        updateSummaryCounts();
        showToast(`"${val}" ditambahkan ke opsi wizard.`);
      });
    });

    initLogoCropper();
  }

  function renderSettingsPanel() {
    const s = Store.getSettings();
    if (byId('setting-availability')) byId('setting-availability').value = s.availabilityText || '';
    if (byId('current-logo-preview')) byId('current-logo-preview').src = Store.isSafeImageSource(s.logoData) ? s.logoData : './assets/logo.jpg';
    renderChipManager('manage-style-chips', 'visualStyles');
    renderChipManager('manage-format-chips', 'deliverableFormats');
  }

  function renderBriefsTable() {
    const briefs = Store.getBriefs();
    const filtered = briefStatusFilter === 'Semua' ? briefs : briefs.filter((b) => b.status === briefStatusFilter);
    const ok = renderTableOrEmpty(
      'admin-briefs-tbody', 'admin-briefs-table-wrap', 'admin-briefs-state',
      filtered,
      `<h3>${!briefs.length ? 'Belum Ada Brief Masuk' : 'Tidak Ada Brief dengan Status Ini'}</h3>
       <p>${!briefs.length ? 'Brief dari Wizard Konsultasi akan otomatis tercatat di sini.' : 'Ubah filter status untuk melihat brief lainnya.'}</p>
       ${!briefs.length ? '<a class="btn btn-primary" href="./index.html#konsultasi">Uji Wizard Konsultasi</a>' : ''}`,
      (b) => `<tr>
        <td><strong>${esc(b.brandName)}</strong><br/><span>${esc(b.clientName)} · ${esc(b.clientContact)}</span><br/><span style="font-size:0.75rem;color:var(--ink-muted);">Kanal: ${esc(b.channel || 'Wizard')}</span></td>
        <td><strong>${esc(b.service)}</strong><br/><span style="font-size:0.8rem;">${esc(b.turnaround)}</span></td>
        <td>${esc(b.budget)}</td>
        <td><select class="select-control" style="min-height:38px;padding:0.25rem 0.5rem;" data-status-brief="${esc(b.id)}" aria-label="Status brief ${esc(b.brandName)}">${['Baru', 'Didiskusikan', 'Selesai'].map((st) => `<option value="${st}" ${b.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select></td>
        <td><div class="admin-row-actions"><button type="button" class="btn btn-sm btn-outline" data-view-brief="${esc(b.id)}">Lihat</button><button type="button" class="btn btn-sm btn-outline" data-copy-brief="${esc(b.id)}">Salin</button><button type="button" class="btn btn-sm btn-dark" data-del-brief="${esc(b.id)}">Hapus</button></div></td>
      </tr>`
    );
    if (!ok) return;

    const tbody = byId('admin-briefs-tbody');
    tbody.querySelectorAll('[data-status-brief]').forEach((sel) => sel.addEventListener('change', () => {
      const list = Store.getBriefs(), target = list.find((x) => x.id === sel.dataset.statusBrief);
      if (target) { target.status = sel.value; Store.saveBriefs(list); showToast(`Status brief "${target.brandName}" diubah menjadi ${sel.value}.`); }
    }));

    tbody.querySelectorAll('[data-view-brief]').forEach((btn) => btn.addEventListener('click', () => {
      const brief = Store.getBriefs().find((x) => x.id === btn.dataset.viewBrief);
      const dialog = byId('brief-detail-dialog');
      if (!brief || !dialog) return;
      byId('brief-detail-title').textContent = `Brief · ${brief.brandName}`;
      byId('brief-detail-pre').textContent = brief.summaryText || '';
      dialog.showModal();
    }));

    tbody.querySelectorAll('[data-copy-brief]').forEach((btn) => btn.addEventListener('click', async () => {
      const brief = Store.getBriefs().find((x) => x.id === btn.dataset.copyBrief);
      if (!brief) return;
      try { await Store.copyText(brief.summaryText || ''); showToast('Teks brief berhasil disalin.'); }
      catch { showToast('Klik "Lihat" untuk menyalin teks brief secara manual.'); }
    }));

    tbody.querySelectorAll('[data-del-brief]').forEach((btn) => btn.addEventListener('click', () => {
      Store.saveBriefs(Store.getBriefs().filter((x) => x.id !== btn.dataset.delBrief));
      renderBriefsTable();
      updateSummaryCounts();
      showToast('Brief dihapus dari daftar.');
    }));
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
    if (!isLoggedIn()) { global.location.replace('./admin-login.html'); return; }

    byId('admin-logout-btn')?.addEventListener('click', () => {
      try { global.localStorage.removeItem(Store.STORAGE_KEYS.ADMIN_SESSION); } catch { /* ignore */ }
      global.location.assign('./admin-login.html');
    });

    const tabBtns = document.querySelectorAll('[data-admin-tab]');
    tabBtns.forEach((btn) => btn.addEventListener('click', () => {
      activeTab = btn.dataset.adminTab;
      tabBtns.forEach((b) => {
        const cur = b.dataset.adminTab === activeTab;
        b.setAttribute('aria-selected', String(cur));
        b.setAttribute('aria-pressed', String(cur));
      });
      document.querySelectorAll('.admin-panel').forEach((p) => { p.hidden = p.id !== `panel-${activeTab}`; });
    }));

    initCatalogCrud();
    initBlogCrud();
    initSettingsManager();

    byId('brief-status-filter')?.addEventListener('change', (e) => { briefStatusFilter = e.target.value; renderBriefsTable(); });
    byId('close-brief-dialog')?.addEventListener('click', () => { const d = byId('brief-detail-dialog'); if (d?.open) d.close(); });
    Store.bindDialogBackdrop();

    byId('reset-demo-btn')?.addEventListener('click', () => {
      Store.resetDemoData();
      resetCatalogForm();
      resetBlogForm();
      renderAllDashboardData();
      showToast('Seluruh data demo dikembalikan ke kondisi awal.');
    });

    renderAllDashboardData();
  });
})(window);
