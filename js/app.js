(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;
  const { byId, escapeHtml: esc, showToast } = Store;

  const HERO_PRESETS = {
    sosmed: {
      imageUrl: './assets/karya-1.jpg', presetKey: 'kopi-daeng',
      title: "YBM BRILiaN · Jum'at Berkah", sub: 'Konten Sosial Media · Lembaga',
      service: 'Konten Sosial Media', style: 'Bold & Kekinian', format: 'Feed 4:5 & QRIS',
      assets: 'Foto & materi siap', eta: 'Estimasi: 2–3 hari kerja'
    },
    branding: {
      imageUrl: './assets/karya-7.jpg', presetKey: 'kasir-laju',
      title: 'Kolase JTIK × YBM BRILiaN', sub: 'Branding & Kolase Visual',
      service: 'Branding & Identitas', style: 'Bold & Kekinian', format: 'Poster Kolase & Co-Branding',
      assets: 'Arsip foto kegiatan siap', eta: 'Estimasi: 7–14 hari kerja'
    },
    event: {
      imageUrl: './assets/karya-5.jpg', presetKey: 'festival-losari',
      title: 'Seminar Praktik Industri', sub: 'Promo & Event · Poster Acara',
      service: 'Konten Sosial Media & Promo', style: 'Elegan', format: 'Poster & Story 9:16',
      assets: 'Foto pembicara siap', eta: 'Estimasi: 2–3 hari kerja'
    }
  };

  const state = {
    catalog: [], blog: [], settings: null,
    selectedCategory: 'Semua', selectedIndustry: 'Semua', selectedRefs: [],
    currentStep: 1, activeDialogItemId: null, savedBriefId: null,
    brief: {
      service: 'Desain Konten Sosial Media', industry: 'UMKM F&B', style: 'Hangat & Estetik',
      formats: ['Feed IG 4:5'], assets: [], brandName: '', goal: '',
      budget: '', urgency: '', clientName: '', clientContact: ''
    }
  };

  const isReferenced = (id) => state.selectedRefs.includes(id);

  function syncAvailabilityBadges() {
    const text = state.settings.availabilityText || 'Slot Tersedia · Makassar & Remote';
    document.querySelectorAll('.availability-text').forEach((el) => { el.textContent = text; });
  }

  function initBottomNav() {
    const items = document.querySelectorAll('.bottom-nav-item');
    if (!items.length) return;
    const setActive = (id) => items.forEach((el) => el.classList.toggle('is-active', el.dataset.navTarget === id));
    items.forEach((el) => el.addEventListener('click', () => setActive(el.dataset.navTarget)));

    if ('IntersectionObserver' in global) {
      const obs = new IntersectionObserver(
        (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
        { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
      );
      ['top', 'katalog', 'konsultasi', 'catatan'].map(byId).filter(Boolean).forEach((el) => obs.observe(el));
    }
  }

  function initHeroPreview() {
    const btns = document.querySelectorAll('[data-hero-mode]');
    const fields = {
      title: byId('hero-preview-title'), sub: byId('hero-preview-sub'),
      service: byId('hero-brief-service'), style: byId('hero-brief-style'),
      format: byId('hero-brief-format'), assets: byId('hero-brief-assets'),
      eta: byId('hero-brief-eta')
    };

    const applyMode = (key) => {
      const p = HERO_PRESETS[key] || HERO_PRESETS.sosmed;
      const artEl = byId('hero-preview-art');
      if (artEl) artEl.innerHTML = Store.getArtworkMarkup(p);
      Object.entries(fields).forEach(([k, el]) => { if (el) el.textContent = p[k]; });
      btns.forEach((b) => b.classList.toggle('is-active', b.dataset.heroMode === key));
    };

    btns.forEach((b) => b.addEventListener('click', () => applyMode(b.dataset.heroMode)));
    applyMode('sosmed');
  }

  function populateIndustryFilter() {
    const select = byId('industry-filter');
    if (!select) return;
    const set = new Set(state.settings.industries || []);
    state.catalog.forEach((c) => { if (c.industry) set.add(c.industry); });
    select.innerHTML = '<option value="Semua">Semua Industri</option>' +
      [...set].map((ind) => `<option value="${esc(ind)}">${esc(ind)}</option>`).join('');
  }

  function updateReferenceCounters() {
    const counter = byId('catalog-ref-counter');
    if (counter) counter.textContent = `${state.selectedRefs.length} / 3`;
    renderWizardRefs();
    renderBriefSummary();
  }

  function toggleReference(id) {
    const item = state.catalog.find((c) => c.id === id);
    if (!item) return;

    if (isReferenced(id)) {
      state.selectedRefs = state.selectedRefs.filter((r) => r !== id);
      showToast(`"${item.title}" dihapus dari daftar referensi.`);
    } else if (state.selectedRefs.length >= 3) {
      showToast('Maksimal 3 referensi karya. Hapus salah satu untuk mengganti.');
      return;
    } else {
      state.selectedRefs.push(id);
      showToast(`"${item.title}" ditambahkan sebagai referensi konsultasi.`);
    }

    updateReferenceCounters();
    renderCatalogGrid();
    syncDialogRefButton();
  }

  function renderCatalogGrid() {
    const grid = byId('catalog-grid');
    const stateBox = byId('catalog-state');
    if (!grid || !stateBox) return;

    if (!Array.isArray(state.catalog)) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.className = 'ui-state-box is-error';
      stateBox.innerHTML = '<h3>Gagal Memuat Katalog</h3><p>Data katalog tidak terbaca dari penyimpanan peramban.</p><button type="button" class="btn btn-dark" id="catalog-retry-btn">Muat Ulang</button>';
      byId('catalog-retry-btn')?.addEventListener('click', () => { state.catalog = Store.getCatalog(); renderCatalogGrid(); });
      return;
    }

    const filtered = state.catalog.filter((item) =>
      (state.selectedCategory === 'Semua' || item.category === state.selectedCategory) &&
      (state.selectedIndustry === 'Semua' || item.industry === state.selectedIndustry)
    );

    if (!filtered.length) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.className = 'ui-state-box';
      stateBox.innerHTML = `<h3>Belum Ada Karya pada Filter Ini</h3><p>Tidak ditemukan karya untuk "${esc(state.selectedCategory)}" · "${esc(state.selectedIndustry)}".</p><button type="button" class="btn btn-dark" id="reset-catalog-filter">Tampilkan Semua Karya</button>`;
      byId('reset-catalog-filter')?.addEventListener('click', () => {
        state.selectedCategory = 'Semua';
        state.selectedIndustry = 'Semua';
        document.querySelectorAll('#category-filter-group .filter-tab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === 'Semua')));
        const sel = byId('industry-filter');
        if (sel) sel.value = 'Semua';
        renderCatalogGrid();
      });
      return;
    }

    stateBox.hidden = true;
    grid.innerHTML = filtered.map((item) => {
      const refActive = isReferenced(item.id);
      return `<article class="catalog-card ${refActive ? 'is-referenced' : ''}">
        <div class="catalog-thumb">${Store.getArtworkMarkup(item)}</div>
        <div class="catalog-body">
          <div class="catalog-tags">
            <span class="tag-pill is-olive">${esc(item.category)}</span>
            <span class="tag-pill">${esc(item.industry)}</span>
          </div>
          <h3 class="catalog-title">${esc(item.title)}</h3>
          <p class="catalog-summary">${esc(item.summary)}</p>
          <div class="catalog-actions">
            <button type="button" class="btn btn-sm btn-outline" data-open-detail="${esc(item.id)}">Detail Karya</button>
            <button type="button" class="btn btn-sm ${refActive ? 'btn-dark' : 'btn-primary'}" data-toggle-ref="${esc(item.id)}" aria-pressed="${refActive}">${refActive ? 'Referensi Dipilih' : 'Jadikan Referensi'}</button>
          </div>
        </div>
      </article>`;
    }).join('');

    grid.querySelectorAll('[data-open-detail]').forEach((b) => b.addEventListener('click', () => openCatalogDialog(b.dataset.openDetail)));
    grid.querySelectorAll('[data-toggle-ref]').forEach((b) => b.addEventListener('click', () => toggleReference(b.dataset.toggleRef)));
  }

  function initCatalogFilters() {
    const catGroup = byId('category-filter-group');
    const indSelect = byId('industry-filter');
    const triggerRender = () => {
      const stateBox = byId('catalog-state');
      const grid = byId('catalog-grid');
      if (stateBox && grid) {
        stateBox.hidden = false;
        stateBox.className = 'ui-state-box';
        stateBox.innerHTML = '<p style="margin:0;"><span class="loading-pulse" aria-hidden="true"></span> Menyaring katalog karya...</p>';
        grid.innerHTML = '';
        global.setTimeout(renderCatalogGrid, 120);
      } else renderCatalogGrid();
    };

    catGroup?.querySelectorAll('.filter-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.dataset.category;
        catGroup.querySelectorAll('.filter-tab').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        triggerRender();
      });
    });

    indSelect?.addEventListener('change', () => { state.selectedIndustry = indSelect.value; triggerRender(); });
  }

  function syncDialogRefButton() {
    const btn = byId('dialog-ref-btn');
    if (!btn || !state.activeDialogItemId) return;
    const active = isReferenced(state.activeDialogItemId);
    btn.textContent = active ? 'Hapus dari Referensi Konsultasi' : 'Jadikan Referensi Konsultasi';
    btn.className = `btn ${active ? 'btn-dark' : 'btn-primary'}`;
  }

  function openCatalogDialog(id) {
    const item = state.catalog.find((c) => c.id === id);
    const dialog = byId('catalog-dialog');
    if (!item || !dialog) return;

    state.activeDialogItemId = id;
    byId('catalog-dialog-title').textContent = item.title;
    byId('catalog-dialog-tags').innerHTML = `<span class="tag-pill is-olive">${esc(item.category)}</span><span class="tag-pill">${esc(item.industry)}</span>`;
    byId('catalog-dialog-art').innerHTML = Store.getArtworkMarkup(item);
    byId('catalog-dialog-turnaround').textContent = item.turnaround;
    byId('catalog-dialog-style').textContent = item.style;
    byId('catalog-dialog-industry').textContent = item.industry;
    byId('catalog-dialog-summary').textContent = item.summary;
    byId('catalog-dialog-deliverables').textContent = item.deliverables;
    syncDialogRefButton();
    dialog.showModal();
  }

  function renderChipGroup(containerId, items, current, isMulti, onChange) {
    const el = byId(containerId);
    if (!el) return;
    el.innerHTML = items.map((val) => {
      const pressed = isMulti ? current.includes(val) : current === val;
      return `<button type="button" class="choice-chip" data-value="${esc(val)}" aria-pressed="${pressed}">${esc(val)}</button>`;
    }).join('');

    el.querySelectorAll('.choice-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.value;
        onChange(val);
        if (isMulti) {
          btn.setAttribute('aria-pressed', String(state.brief.formats.includes(val)));
        } else {
          el.querySelectorAll('.choice-chip').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        }
        renderBriefSummary();
      });
    });
  }

  function renderWizardDynamicChips() {
    const s = state.settings;
    const industries = s.industries || Store.DEFAULT_SETTINGS.industries;
    const styles = s.visualStyles || Store.DEFAULT_SETTINGS.visualStyles;
    const formats = s.deliverableFormats || Store.DEFAULT_SETTINGS.deliverableFormats;
    const budgets = s.budgets || Store.DEFAULT_SETTINGS.budgets;
    const urgencies = s.urgencies || Store.DEFAULT_SETTINGS.urgencies;

    if (!industries.includes(state.brief.industry)) state.brief.industry = industries[0] || '';
    if (!styles.includes(state.brief.style)) state.brief.style = styles[0] || '';

    renderChipGroup('industry-chips', industries, state.brief.industry, false, (v) => { state.brief.industry = v; });
    renderChipGroup('style-chips', styles, state.brief.style, false, (v) => { state.brief.style = v; });
    renderChipGroup('format-chips', formats, state.brief.formats, true, (v) => {
      state.brief.formats = state.brief.formats.includes(v)
        ? state.brief.formats.filter((x) => x !== v)
        : [...state.brief.formats, v];
    });
    renderChipGroup('budget-chips', budgets, state.brief.budget, false, (v) => { state.brief.budget = v; });
    renderChipGroup('urgency-chips', urgencies, state.brief.urgency, false, (v) => { state.brief.urgency = v; });

    const quickRef = byId('quick-ref-select');
    if (quickRef) {
      quickRef.innerHTML = '<option value="">+ Tambah referensi cepat dari katalog...</option>' +
        state.catalog.map((c) => `<option value="${esc(c.id)}">${esc(c.title)} (${esc(c.category)})</option>`).join('');
    }
  }

  function renderWizardRefs() {
    const listEl = byId('wizard-ref-list');
    if (!listEl) return;
    if (!state.selectedRefs.length) {
      listEl.innerHTML = '<span style="font-size:0.85rem;color:var(--ink-muted);">Belum ada karya ditandai. Pilih dari katalog atau dropdown di bawah.</span>';
      return;
    }

    listEl.innerHTML = state.selectedRefs.map((id) => {
      const item = state.catalog.find((c) => c.id === id);
      return item ? `<span class="ref-chip"><span>${esc(item.title)}</span><button type="button" class="ref-remove" data-remove-ref="${esc(id)}" aria-label="Hapus referensi ${esc(item.title)}">&times;</button></span>` : '';
    }).join('');

    listEl.querySelectorAll('[data-remove-ref]').forEach((b) => b.addEventListener('click', () => toggleReference(b.dataset.removeRef)));
  }

  function calculateEstimation() {
    const baseTurnaround = state.brief.service === 'Desain Konten Sosial Media' ? '2–3 hari kerja' : '7–14 hari kerja';
    const a = state.brief.assets;
    const fromScratch = a.includes('Belum ada, mulai dari nol');
    const allReady = ['Sudah ada logo', 'Sudah ada foto produk', 'Sudah ada teks/copywriting'].every((k) => a.includes(k));
    const prepNote = !a.length
      ? 'Catatan Aset: Pilih kesiapan aset pada Langkah 3 untuk memperjelas tahap persiapan awal.'
      : fromScratch
        ? 'Catatan Aset: Perlu sesi penyiapan materi awal & arahan konsep dari nol sebelum produksi dimulai.'
        : allReady
          ? 'Catatan Aset: Materi utama lengkap (logo, foto, copy), desain dapat langsung masuk tahap layout.'
          : 'Catatan Aset: Sebagian aset sudah siap, materi pelengkap akan disepakati saat kickoff singkat.';
    return { baseTurnaround, prepNote };
  }

  const getSelectedRefTitles = () => state.selectedRefs.map((id) => state.catalog.find((c) => c.id === id)?.title).filter(Boolean);

  function renderBriefSummary() {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const b = state.brief;
    const refTitles = getSelectedRefTitles();

    if (byId('brief-eta-title')) byId('brief-eta-title').textContent = `Estimasi Pengerjaan: ${baseTurnaround}`;
    if (byId('brief-eta-note')) byId('brief-eta-note').textContent = prepNote;

    const map = {
      'sum-brand': [b.brandName.trim(), b.clientName.trim(), b.clientContact.trim()].filter(Boolean).join(' · ') || 'Belum diisi',
      'sum-service': b.service || 'Belum dipilih',
      'sum-industry': b.industry || 'Belum dipilih',
      'sum-style': b.style || 'Belum dipilih',
      'sum-formats': b.formats.join(', ') || 'Belum dipilih',
      'sum-refs': refTitles.join('; ') || 'Belum dipilih dari katalog',
      'sum-assets': b.assets.join(', ') || 'Belum dipilih',
      'sum-goal': b.goal.trim() || 'Belum diisi',
      'sum-budget': [b.budget, b.urgency].filter(Boolean).join(' · ') || 'Belum dipilih'
    };
    Object.entries(map).forEach(([id, val]) => { const el = byId(id); if (el) el.textContent = val; });

    const ready = Boolean(b.brandName.trim() && b.goal.trim() && b.budget && b.urgency && b.clientName.trim() && b.clientContact.trim() && b.assets.length && b.formats.length);
    const badge = byId('brief-readiness-badge');
    if (badge) badge.textContent = ready ? 'Siap Kirim' : 'Draf Aktif';
  }

  function buildPlainBriefText() {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const b = state.brief;
    return [
      'KESIMPULAN BRIEF HYRL DESAIN (MAKASSAR)',
      '========================================',
      `Nama Brand / Usaha : ${b.brandName.trim() || '-'}`,
      `Nama Klien         : ${b.clientName.trim() || '-'}`,
      `Kontak             : ${b.clientContact.trim() || '-'}`,
      `Layanan Utama      : ${b.service}`,
      `Segmen Usaha       : ${b.industry}`,
      `Gaya Visual        : ${b.style}`,
      `Format Kebutuhan   : ${b.formats.join(', ') || '-'}`,
      `Referensi Katalog  : ${getSelectedRefTitles().join('; ') || 'Belum dipilih'}`,
      `Kesiapan Aset      : ${b.assets.join(', ') || '-'}`,
      `Tujuan Utama       : ${b.goal.trim() || '-'}`,
      `Rentang Budget     : ${b.budget || '-'}`,
      `Urgensi Deadline   : ${b.urgency || '-'}`,
      `Estimasi Waktu     : ${baseTurnaround}`,
      prepNote,
      '----------------------------------------',
      'Dikirim via Generator Brief Hyrl Desain'
    ].join('\n');
  }

  function validateStep(step) {
    const b = state.brief;
    if (step === 1 && (!b.service || !b.industry)) return 'Pilih layanan utama dan segmen usaha terlebih dahulu.';
    if (step === 2 && !b.style) return 'Pilih minimal satu gaya visual pada Langkah 2.';
    if (step === 2 && !b.formats.length) return 'Pilih minimal satu format desain pada Langkah 2.';
    if (step === 3 && !b.assets.length) return 'Pilih minimal satu kondisi kesiapan aset pada Langkah 3.';
    if (step === 3 && !b.brandName.trim()) return 'Isi nama brand, usaha, atau nama acara pada Langkah 3.';
    if (step === 3 && !b.goal.trim()) return 'Tuliskan tujuan utama desain pada Langkah 3.';
    if (step === 4 && !b.budget) return 'Pilih rentang budget pada Langkah 4.';
    if (step === 4 && !b.urgency) return 'Pilih tingkat urgensi deadline pada Langkah 4.';
    if (step === 4 && !b.clientName.trim()) return 'Isi nama Anda pada Langkah 4.';
    if (step === 4 && !b.clientContact.trim()) return 'Isi nomor WhatsApp atau email aktif pada Langkah 4.';
    return '';
  }

  function setValidationError(msg) {
    const box = byId('wizard-validation');
    if (!box) return;
    box.textContent = msg;
    box.hidden = !msg;
  }

  function goToStep(stepNum) {
    state.currentStep = Math.max(1, Math.min(4, stepNum));
    setValidationError('');
    document.querySelectorAll('.wizard-panel').forEach((p) => { p.hidden = Number(p.dataset.panel) !== state.currentStep; });
    document.querySelectorAll('.step-btn').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.setAttribute('aria-current', s === state.currentStep ? 'step' : 'false');
      btn.classList.toggle('is-complete', s < state.currentStep);
    });
    if (byId('wizard-prev-btn')) byId('wizard-prev-btn').hidden = state.currentStep === 1;
    if (byId('wizard-next-btn')) {
      byId('wizard-next-btn').textContent = state.currentStep < 4 ? `Lanjut ke Langkah ${state.currentStep + 1}` : 'Selesai & Kunci Ringkasan';
    }
  }

  function validateAllSteps() {
    for (let s = 1; s <= 4; s += 1) {
      const err = validateStep(s);
      if (err) { goToStep(s); setValidationError(err); return false; }
    }
    setValidationError('');
    return true;
  }

  function persistClientBrief(channel) {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const summaryText = buildPlainBriefText();
    const record = {
      id: state.savedBriefId || `brief-${Date.now()}`,
      createdAt: new Date().toISOString(), status: 'Baru', channel,
      brandName: state.brief.brandName.trim(), clientName: state.brief.clientName.trim(),
      clientContact: state.brief.clientContact.trim(), service: state.brief.service,
      industry: state.brief.industry, style: state.brief.style,
      formats: [...state.brief.formats], references: getSelectedRefTitles(),
      assets: [...state.brief.assets], goal: state.brief.goal.trim(),
      budget: state.brief.budget, urgency: state.brief.urgency,
      turnaround: baseTurnaround, prepNote, summaryText
    };

    const list = Store.getBriefs();
    const idx = list.findIndex((x) => x.id === record.id);
    if (idx >= 0) { list[idx] = record; Store.saveBriefs(list); }
    else { state.savedBriefId = record.id; Store.addBrief(record); }

    const statusEl = byId('brief-save-status');
    if (statusEl) statusEl.textContent = `Tersimpan otomatis ke arsip Admin Demo (${channel}).`;
    return summaryText;
  }

  function initWizardControls() {
    const serviceGroup = byId('service-chips');
    serviceGroup?.querySelectorAll('.choice-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.brief.service = btn.dataset.value;
        serviceGroup.querySelectorAll('.choice-chip').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        renderBriefSummary();
      });
    });

    byId('quick-ref-select')?.addEventListener('change', (e) => {
      if (e.target.value && !isReferenced(e.target.value)) toggleReference(e.target.value);
      e.target.value = '';
    });

    const assetGroup = byId('asset-chips');
    assetGroup?.querySelectorAll('.choice-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.value;
        const exists = state.brief.assets.includes(val);
        state.brief.assets = val === 'Belum ada, mulai dari nol' && !exists
          ? ['Belum ada, mulai dari nol']
          : exists
            ? state.brief.assets.filter((a) => a !== val)
            : [...state.brief.assets.filter((a) => a !== 'Belum ada, mulai dari nol'), val];
        assetGroup.querySelectorAll('.choice-chip').forEach((b) => b.setAttribute('aria-pressed', String(state.brief.assets.includes(b.dataset.value))));
        renderBriefSummary();
      });
    });

    [['input-brand-name', 'brandName'], ['input-goal', 'goal'], ['input-client-name', 'clientName'], ['input-client-contact', 'clientContact']]
      .forEach(([id, key]) => byId(id)?.addEventListener('input', (e) => { state.brief[key] = e.target.value; renderBriefSummary(); }));

    document.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.step);
        for (let s = state.currentStep; s < target; s += 1) {
          const err = validateStep(s);
          if (err) { goToStep(s); setValidationError(err); return; }
        }
        goToStep(target);
      });
    });

    byId('wizard-prev-btn')?.addEventListener('click', () => goToStep(state.currentStep - 1));
    byId('wizard-next-btn')?.addEventListener('click', () => {
      const err = validateStep(state.currentStep);
      if (err) { setValidationError(err); return; }
      if (state.currentStep < 4) goToStep(state.currentStep + 1);
      else { persistClientBrief('Ringkasan Terkunci'); showToast('Brief selesai disusun! Pilih WhatsApp, Email, Salin, atau PDF.'); }
    });

    const runAction = (channel, fn) => { if (validateAllSteps()) fn(persistClientBrief(channel)); };
    byId('btn-send-wa')?.addEventListener('click', () => runAction('WhatsApp', (text) => global.open(`https://wa.me/6285398700993?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')));
    byId('btn-send-email')?.addEventListener('click', () => runAction('Email', (text) => { global.location.href = `mailto:mhmmdchairil06@gmail.com?subject=${encodeURIComponent(`Brief Desain - ${state.brief.brandName.trim()}`)}&body=${encodeURIComponent(text)}`; }));
    byId('btn-copy-brief')?.addEventListener('click', () => runAction('Salin Teks', async (text) => {
      try { await Store.copyText(text); showToast('Ringkasan brief berhasil disalin ke clipboard.'); }
      catch { showToast('Gagal menyalin otomatis. Gunakan tombol Cetak / PDF atau WhatsApp.'); }
    }));
    byId('btn-print-brief')?.addEventListener('click', () => runAction('Cetak PDF', () => global.print()));
  }

  function renderTestimonials() {
    const grid = byId('testimonials-grid');
    if (grid) {
      grid.innerHTML = Store.DEMO_TESTIMONIALS.map((t) =>
        `<article class="quote-card"><blockquote>"${esc(t.quote)}"</blockquote><div class="quote-author"><strong>${esc(t.name)}</strong><span>${esc(t.role)}</span></div></article>`
      ).join('');
    }
  }

  function renderBlogSection() {
    const grid = byId('blog-grid');
    const stateBox = byId('blog-state');
    if (!grid || !stateBox) return;
    if (!state.blog?.length) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.innerHTML = '<h3>Belum Ada Catatan Studio</h3><p>Artikel dapat ditambahkan melalui halaman Admin Demo.</p>';
      return;
    }

    stateBox.hidden = true;
    const [lead, ...rest] = state.blog;
    grid.innerHTML = `<article class="blog-lead-card">
      <div><div class="blog-meta-row" style="margin-bottom:0.65rem;"><span class="tag-pill is-olive">${esc(lead.category)}</span><span>${esc(lead.date)}</span></div>
      <h3>${esc(lead.title)}</h3><p>${esc(lead.excerpt)}</p></div>
      <div><button type="button" class="btn btn-dark" data-read-blog="${esc(lead.id)}">Baca Catatan Lengkap</button></div>
    </article><div class="blog-stack">${rest.map((p) => `<article class="blog-compact-card">
      <div><div class="blog-meta-row" style="margin-bottom:0.45rem;"><span class="tag-pill">${esc(p.category)}</span><span>${esc(p.date)}</span></div>
      <h3>${esc(p.title)}</h3><p style="font-size:0.9rem;margin-bottom:0;">${esc(p.excerpt)}</p></div>
      <div><button type="button" class="btn btn-sm btn-outline" data-read-blog="${esc(p.id)}">Baca Catatan</button></div>
    </article>`).join('')}</div>`;

    grid.querySelectorAll('[data-read-blog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = state.blog.find((p) => p.id === btn.dataset.readBlog);
        const dialog = byId('blog-dialog');
        if (!post || !dialog) return;
        byId('blog-dialog-meta').innerHTML = `<span class="tag-pill is-olive">${esc(post.category)}</span><span>${esc(post.date)}</span>`;
        byId('blog-dialog-title').textContent = post.title;
        byId('blog-dialog-body').textContent = post.content;
        dialog.showModal();
      });
    });
  }

  function initDialogs() {
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => { const d = byId(btn.dataset.closeDialog); if (d?.open) d.close(); });
    });
    Store.bindDialogBackdrop();
    byId('dialog-ref-btn')?.addEventListener('click', () => { if (state.activeDialogItemId) toggleReference(state.activeDialogItemId); });
    byId('dialog-go-wizard-link')?.addEventListener('click', () => { const d = byId('catalog-dialog'); if (d?.open) d.close(); });
  }

  function hydrateFromStore() {
    state.catalog = Store.getCatalog();
    state.blog = Store.getBlog();
    state.settings = Store.getSettings();
    Store.applyBrandLogo();
    syncAvailabilityBadges();
    populateIndustryFilter();
    renderCatalogGrid();
    renderWizardDynamicChips();
    renderWizardRefs();
    renderBriefSummary();
    renderTestimonials();
    renderBlogSection();
  }

  document.addEventListener('DOMContentLoaded', () => {
    hydrateFromStore();
    initBottomNav();
    initHeroPreview();
    initCatalogFilters();
    initWizardControls();
    initDialogs();
    global.addEventListener('storage', hydrateFromStore);
  });
})(window);
