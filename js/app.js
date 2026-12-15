(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;

  const HERO_PRESETS = {
    sosmed: {
      imageUrl: './assets/karya-1.jpg',
      presetKey: 'kopi-daeng',
      title: 'YBM BRILiaN · Jum\'at Berkah',
      sub: 'Konten Sosial Media · Lembaga',
      service: 'Konten Sosial Media',
      style: 'Bold & Kekinian',
      format: 'Feed 4:5 & QRIS',
      assets: 'Foto & materi siap',
      eta: 'Estimasi: 2–3 hari kerja'
    },
    branding: {
      imageUrl: './assets/karya-7.jpg',
      presetKey: 'kasir-laju',
      title: 'Kolase JTIK × YBM BRILiaN',
      sub: 'Branding & Kolase Visual',
      service: 'Branding & Identitas',
      style: 'Bold & Kekinian',
      format: 'Poster Kolase & Co-Branding',
      assets: 'Arsip foto kegiatan siap',
      eta: 'Estimasi: 7–14 hari kerja'
    },
    event: {
      imageUrl: './assets/karya-5.jpg',
      presetKey: 'festival-losari',
      title: 'Seminar Praktik Industri',
      sub: 'Promo & Event · Poster Acara',
      service: 'Konten Sosial Media & Promo',
      style: 'Elegan',
      format: 'Poster & Story 9:16',
      assets: 'Foto pembicara siap',
      eta: 'Estimasi: 2–3 hari kerja'
    }
  };

  const state = {
    catalog: [],
    blog: [],
    settings: null,
    selectedCategory: 'Semua',
    selectedIndustry: 'Semua',
    selectedRefs: [],
    currentStep: 1,
    activeDialogItemId: null,
    savedBriefId: null,
    brief: {
      service: 'Desain Konten Sosial Media',
      industry: 'UMKM F&B',
      style: 'Hangat & Estetik',
      formats: ['Feed IG 4:5'],
      assets: [],
      brandName: '',
      goal: '',
      budget: '',
      urgency: '',
      clientName: '',
      clientContact: ''
    }
  };

  let toastTimer = null;

  function showToast(message) {
    const toast = document.getElementById('toast-notice');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function syncAvailabilityBadges() {
    const text = state.settings.availabilityText || 'Slot Tersedia · Makassar & Remote';
    document.querySelectorAll('.availability-text').forEach((el) => {
      el.textContent = text;
    });
  }

  function initBottomNav() {
    const items = document.querySelectorAll('.bottom-nav-item');
    if (items.length === 0) return;

    function setActive(targetId) {
      items.forEach((item) => {
        item.classList.toggle('is-active', item.dataset.navTarget === targetId);
      });
    }

    items.forEach((item) => {
      item.addEventListener('click', () => {
        setActive(item.dataset.navTarget);
      });
    });

    if ('IntersectionObserver' in global) {
      const sections = ['top', 'katalog', 'konsultasi', 'catatan']
        .map((id) => document.getElementById(id))
        .filter(Boolean);

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setActive(entry.target.id);
            }
          });
        },
        { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
      );

      sections.forEach((sec) => observer.observe(sec));
    }
  }

  function initHeroPreview() {
    const buttons = document.querySelectorAll('[data-hero-mode]');
    const artEl = document.getElementById('hero-preview-art');
    const titleEl = document.getElementById('hero-preview-title');
    const subEl = document.getElementById('hero-preview-sub');
    const serviceEl = document.getElementById('hero-brief-service');
    const styleEl = document.getElementById('hero-brief-style');
    const formatEl = document.getElementById('hero-brief-format');
    const assetsEl = document.getElementById('hero-brief-assets');
    const etaEl = document.getElementById('hero-brief-eta');

    function applyMode(modeKey) {
      const preset = HERO_PRESETS[modeKey] || HERO_PRESETS.sosmed;
      if (artEl) artEl.innerHTML = Store.getArtworkMarkup(preset);
      if (titleEl) titleEl.textContent = preset.title;
      if (subEl) subEl.textContent = preset.sub;
      if (serviceEl) serviceEl.textContent = preset.service;
      if (styleEl) styleEl.textContent = preset.style;
      if (formatEl) formatEl.textContent = preset.format;
      if (assetsEl) assetsEl.textContent = preset.assets;
      if (etaEl) etaEl.textContent = preset.eta;

      buttons.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.heroMode === modeKey);
      });
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => applyMode(btn.dataset.heroMode));
    });

    applyMode('sosmed');
  }

  /* ========================================================================
     Catalog Rendering, Filtering & Reference Sync
     ======================================================================== */

  function populateIndustryFilter() {
    const select = document.getElementById('industry-filter');
    if (!select) return;
    const industries = new Set(state.settings.industries || []);
    state.catalog.forEach((item) => {
      if (item.industry) industries.add(item.industry);
    });

    select.innerHTML = '<option value="Semua">Semua Industri</option>';
    industries.forEach((ind) => {
      const opt = document.createElement('option');
      opt.value = ind;
      opt.textContent = ind;
      select.appendChild(opt);
    });
  }

  function updateReferenceCounters() {
    const counter = document.getElementById('catalog-ref-counter');
    if (counter) {
      counter.textContent = `${state.selectedRefs.length} / 3`;
    }
    renderWizardRefs();
    renderBriefSummary();
  }

  function isReferenced(id) {
    return state.selectedRefs.includes(id);
  }

  function toggleReference(id) {
    const item = state.catalog.find((c) => c.id === id);
    if (!item) return;

    if (isReferenced(id)) {
      state.selectedRefs = state.selectedRefs.filter((refId) => refId !== id);
      showToast(`"${item.title}" dihapus dari daftar referensi.`);
    } else {
      if (state.selectedRefs.length >= 3) {
        showToast('Maksimal 3 referensi karya. Hapus salah satu untuk mengganti.');
        return;
      }
      state.selectedRefs.push(id);
      showToast(`"${item.title}" ditambahkan sebagai referensi konsultasi.`);
    }

    updateReferenceCounters();
    renderCatalogGrid();
    syncDialogRefButton();
  }

  function renderCatalogGrid() {
    const grid = document.getElementById('catalog-grid');
    const stateBox = document.getElementById('catalog-state');
    if (!grid || !stateBox) return;

    if (!Array.isArray(state.catalog)) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.className = 'ui-state-box is-error';
      stateBox.innerHTML = `
        <h3>Gagal Memuat Katalog</h3>
        <p>Data katalog tidak terbaca dari penyimpanan peramban. Muat ulang halaman atau reset data demo.</p>
        <button type="button" class="btn btn-dark" id="catalog-retry-btn">Muat Ulang Katalog</button>
      `;
      const retry = document.getElementById('catalog-retry-btn');
      if (retry) {
        retry.addEventListener('click', () => {
          state.catalog = Store.getCatalog();
          renderCatalogGrid();
        });
      }
      return;
    }

    const filtered = state.catalog.filter((item) => {
      const matchCat = state.selectedCategory === 'Semua' || item.category === state.selectedCategory;
      const matchInd = state.selectedIndustry === 'Semua' || item.industry === state.selectedIndustry;
      return matchCat && matchInd;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.className = 'ui-state-box';
      stateBox.innerHTML = `
        <h3>Belum Ada Karya pada Filter Ini</h3>
        <p>Tidak ditemukan portofolio untuk kombinasi kategori "${Store.escapeHtml(state.selectedCategory)}" dan industri "${Store.escapeHtml(state.selectedIndustry)}".</p>
        <button type="button" class="btn btn-dark" id="reset-catalog-filter">Tampilkan Semua Karya</button>
      `;
      const resetBtn = document.getElementById('reset-catalog-filter');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.selectedCategory = 'Semua';
          state.selectedIndustry = 'Semua';
          document.querySelectorAll('#category-filter-group .filter-tab').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.category === 'Semua'));
          });
          const sel = document.getElementById('industry-filter');
          if (sel) sel.value = 'Semua';
          renderCatalogGrid();
        });
      }
      return;
    }

    stateBox.hidden = true;
    stateBox.innerHTML = '';

    grid.innerHTML = filtered
      .map((item) => {
        const refActive = isReferenced(item.id);
        return `
          <article class="catalog-card ${refActive ? 'is-referenced' : ''}">
            <div class="catalog-thumb">
              ${Store.getArtworkMarkup(item)}
            </div>
            <div class="catalog-body">
              <div class="catalog-tags">
                <span class="tag-pill is-olive">${Store.escapeHtml(item.category)}</span>
                <span class="tag-pill">${Store.escapeHtml(item.industry)}</span>
              </div>
              <h3 class="catalog-title">${Store.escapeHtml(item.title)}</h3>
              <p class="catalog-summary">${Store.escapeHtml(item.summary)}</p>
              <div class="catalog-actions">
                <button type="button" class="btn btn-sm btn-outline" data-open-detail="${Store.escapeHtml(item.id)}">
                  Detail Karya
                </button>
                <button
                  type="button"
                  class="btn btn-sm ${refActive ? 'btn-dark' : 'btn-primary'}"
                  data-toggle-ref="${Store.escapeHtml(item.id)}"
                  aria-pressed="${refActive}"
                >
                  ${refActive ? 'Referensi Dipilih' : 'Jadikan Referensi'}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openCatalogDialog(btn.dataset.openDetail));
    });

    grid.querySelectorAll('[data-toggle-ref]').forEach((btn) => {
      btn.addEventListener('click', () => toggleReference(btn.dataset.toggleRef));
    });
  }

  function initCatalogFilters() {
    const catGroup = document.getElementById('category-filter-group');
    const indSelect = document.getElementById('industry-filter');
    const stateBox = document.getElementById('catalog-state');
    const grid = document.getElementById('catalog-grid');

    function triggerFilteredRender() {
      if (stateBox && grid) {
        stateBox.hidden = false;
        stateBox.className = 'ui-state-box';
        stateBox.innerHTML = `<p style="margin:0;"><span class="loading-pulse" aria-hidden="true"></span> Menyaring katalog karya...</p>`;
        grid.innerHTML = '';
        global.setTimeout(renderCatalogGrid, 120);
      } else {
        renderCatalogGrid();
      }
    }

    if (catGroup) {
      catGroup.querySelectorAll('.filter-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedCategory = btn.dataset.category;
          catGroup.querySelectorAll('.filter-tab').forEach((b) => {
            b.setAttribute('aria-pressed', String(b === btn));
          });
          triggerFilteredRender();
        });
      });
    }

    if (indSelect) {
      indSelect.addEventListener('change', () => {
        state.selectedIndustry = indSelect.value;
        triggerFilteredRender();
      });
    }
  }

  function syncDialogRefButton() {
    const btn = document.getElementById('dialog-ref-btn');
    if (!btn || !state.activeDialogItemId) return;
    const active = isReferenced(state.activeDialogItemId);
    btn.textContent = active ? 'Hapus dari Referensi Konsultasi' : 'Jadikan Referensi Konsultasi';
    btn.className = `btn ${active ? 'btn-dark' : 'btn-primary'}`;
  }

  function openCatalogDialog(id) {
    const item = state.catalog.find((c) => c.id === id);
    const dialog = document.getElementById('catalog-dialog');
    if (!item || !dialog) return;

    state.activeDialogItemId = id;
    document.getElementById('catalog-dialog-title').textContent = item.title;
    document.getElementById('catalog-dialog-tags').innerHTML = `
      <span class="tag-pill is-olive">${Store.escapeHtml(item.category)}</span>
      <span class="tag-pill">${Store.escapeHtml(item.industry)}</span>
    `;
    document.getElementById('catalog-dialog-art').innerHTML = Store.getArtworkMarkup(item);
    document.getElementById('catalog-dialog-turnaround').textContent = item.turnaround;
    document.getElementById('catalog-dialog-style').textContent = item.style;
    document.getElementById('catalog-dialog-industry').textContent = item.industry;
    document.getElementById('catalog-dialog-summary').textContent = item.summary;
    document.getElementById('catalog-dialog-deliverables').textContent = item.deliverables;

    syncDialogRefButton();
    dialog.showModal();
  }

  /* ========================================================================
     Consultation Wizard & Rule-Based Brief Summary
     ======================================================================== */

  function renderWizardDynamicChips() {
    const industryContainer = document.getElementById('industry-chips');
    const styleContainer = document.getElementById('style-chips');
    const formatContainer = document.getElementById('format-chips');
    const budgetContainer = document.getElementById('budget-chips');
    const urgencyContainer = document.getElementById('urgency-chips');
    const quickRefSelect = document.getElementById('quick-ref-select');

    function populateSingleSelectChips(container, items, currentValue, onSelect) {
      if (!container) return;
      container.innerHTML = items
        .map(
          (val) => `
            <button
              type="button"
              class="choice-chip"
              data-value="${Store.escapeHtml(val)}"
              aria-pressed="${val === currentValue}"
            >${Store.escapeHtml(val)}</button>
          `
        )
        .join('');

      container.querySelectorAll('.choice-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          onSelect(btn.dataset.value);
          container.querySelectorAll('.choice-chip').forEach((b) => {
            b.setAttribute('aria-pressed', String(b === btn));
          });
          renderBriefSummary();
        });
      });
    }

    const industries = state.settings.industries || Store.DEFAULT_SETTINGS.industries;
    if (!industries.includes(state.brief.industry)) state.brief.industry = industries[0] || '';
    populateSingleSelectChips(industryContainer, industries, state.brief.industry, (val) => {
      state.brief.industry = val;
    });

    const styles = state.settings.visualStyles || Store.DEFAULT_SETTINGS.visualStyles;
    if (!styles.includes(state.brief.style)) state.brief.style = styles[0] || '';
    populateSingleSelectChips(styleContainer, styles, state.brief.style, (val) => {
      state.brief.style = val;
    });

    const formats = state.settings.deliverableFormats || Store.DEFAULT_SETTINGS.deliverableFormats;
    if (formatContainer) {
      formatContainer.innerHTML = formats
        .map((val) => {
          const pressed = state.brief.formats.includes(val);
          return `
            <button
              type="button"
              class="choice-chip"
              data-value="${Store.escapeHtml(val)}"
              aria-pressed="${pressed}"
            >${Store.escapeHtml(val)}</button>
          `;
        })
        .join('');

      formatContainer.querySelectorAll('.choice-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.value;
          const exists = state.brief.formats.includes(val);
          state.brief.formats = exists
            ? state.brief.formats.filter((item) => item !== val)
            : [...state.brief.formats, val];
          btn.setAttribute('aria-pressed', String(!exists));
          renderBriefSummary();
        });
      });
    }

    const budgets = state.settings.budgets || Store.DEFAULT_SETTINGS.budgets;
    populateSingleSelectChips(budgetContainer, budgets, state.brief.budget, (val) => {
      state.brief.budget = val;
    });

    const urgencies = state.settings.urgencies || Store.DEFAULT_SETTINGS.urgencies;
    populateSingleSelectChips(urgencyContainer, urgencies, state.brief.urgency, (val) => {
      state.brief.urgency = val;
    });

    if (quickRefSelect) {
      quickRefSelect.innerHTML = '<option value="">+ Tambah referensi cepat dari katalog...</option>';
      state.catalog.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = `${item.title} (${item.category})`;
        quickRefSelect.appendChild(opt);
      });
    }
  }

  function renderWizardRefs() {
    const listEl = document.getElementById('wizard-ref-list');
    if (!listEl) return;

    if (state.selectedRefs.length === 0) {
      listEl.innerHTML =
        '<span style="font-size: 0.85rem; color: var(--ink-muted);">Belum ada karya yang ditandai. Pilih dari katalog di atas atau gunakan dropdown di bawah.</span>';
      return;
    }

    listEl.innerHTML = state.selectedRefs
      .map((id) => {
        const item = state.catalog.find((c) => c.id === id);
        if (!item) return '';
        return `
          <span class="ref-chip">
            <span>${Store.escapeHtml(item.title)}</span>
            <button
              type="button"
              class="ref-remove"
              data-remove-ref="${Store.escapeHtml(id)}"
              aria-label="Hapus referensi ${Store.escapeHtml(item.title)}"
            >&times;</button>
          </span>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-remove-ref]').forEach((btn) => {
      btn.addEventListener('click', () => toggleReference(btn.dataset.removeRef));
    });
  }

  function calculateEstimation() {
    const isSosmedOnly = state.brief.service === 'Desain Konten Sosial Media';
    const baseTurnaround = isSosmedOnly ? '2–3 hari kerja' : '7–14 hari kerja';

    const fromScratch = state.brief.assets.includes('Belum ada, mulai dari nol');
    const hasLogo = state.brief.assets.includes('Sudah ada logo');
    const hasPhotos = state.brief.assets.includes('Sudah ada foto produk');
    const hasCopy = state.brief.assets.includes('Sudah ada teks/copywriting');

    let prepNote = '';
    if (state.brief.assets.length === 0) {
      prepNote = 'Catatan Aset: Pilih kesiapan aset pada Langkah 3 untuk memperjelas tahap persiapan awal.';
    } else if (fromScratch || (!hasLogo && !hasPhotos && !hasCopy)) {
      prepNote = 'Catatan Aset: Perlu sesi penyiapan materi awal & arahan konsep dari nol sebelum produksi dimulai.';
    } else if (hasLogo && hasPhotos && hasCopy) {
      prepNote = 'Catatan Aset: Materi utama lengkap (logo, foto, copy), desain dapat langsung masuk tahap layout.';
    } else {
      prepNote = 'Catatan Aset: Sebagian aset sudah siap, materi pelengkap akan disepakati saat kickoff singkat.';
    }

    return { baseTurnaround, prepNote };
  }

  function getSelectedRefTitles() {
    return state.selectedRefs
      .map((id) => {
        const found = state.catalog.find((c) => c.id === id);
        return found ? found.title : null;
      })
      .filter(Boolean);
  }

  function renderBriefSummary() {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const refTitles = getSelectedRefTitles();

    const etaTitle = document.getElementById('brief-eta-title');
    const etaNote = document.getElementById('brief-eta-note');
    if (etaTitle) etaTitle.textContent = `Estimasi Pengerjaan: ${baseTurnaround}`;
    if (etaNote) etaNote.textContent = prepNote;

    const brandLine = [state.brief.brandName.trim(), state.brief.clientName.trim(), state.brief.clientContact.trim()]
      .filter(Boolean)
      .join(' · ');

    document.getElementById('sum-brand').textContent = brandLine || 'Belum diisi';
    document.getElementById('sum-service').textContent = state.brief.service || 'Belum dipilih';
    document.getElementById('sum-industry').textContent = state.brief.industry || 'Belum dipilih';
    document.getElementById('sum-style').textContent = state.brief.style || 'Belum dipilih';
    document.getElementById('sum-formats').textContent =
      state.brief.formats.length > 0 ? state.brief.formats.join(', ') : 'Belum dipilih';
    document.getElementById('sum-refs').textContent =
      refTitles.length > 0 ? refTitles.join('; ') : 'Belum dipilih dari katalog';
    document.getElementById('sum-assets').textContent =
      state.brief.assets.length > 0 ? state.brief.assets.join(', ') : 'Belum dipilih';
    document.getElementById('sum-goal').textContent = state.brief.goal.trim() || 'Belum diisi';

    const budgetLine = [state.brief.budget, state.brief.urgency].filter(Boolean).join(' · ');
    document.getElementById('sum-budget').textContent = budgetLine || 'Belum dipilih';

    const readyBadge = document.getElementById('brief-readiness-badge');
    const isComplete = Boolean(
      state.brief.brandName.trim() &&
        state.brief.goal.trim() &&
        state.brief.budget &&
        state.brief.urgency &&
        state.brief.clientName.trim() &&
        state.brief.clientContact.trim() &&
        state.brief.assets.length > 0 &&
        state.brief.formats.length > 0
    );

    if (readyBadge) {
      readyBadge.textContent = isComplete ? 'Siap Kirim' : 'Draf Aktif';
    }
  }

  function buildPlainBriefText() {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const refTitles = getSelectedRefTitles();

    return [
      'KESIMPULAN BRIEF HYRL DESAIN (MAKASSAR)',
      '========================================',
      `Nama Brand / Usaha : ${state.brief.brandName.trim() || '-'}`,
      `Nama Klien         : ${state.brief.clientName.trim() || '-'}`,
      `Kontak             : ${state.brief.clientContact.trim() || '-'}`,
      `Layanan Utama      : ${state.brief.service}`,
      `Segmen Usaha       : ${state.brief.industry}`,
      `Gaya Visual        : ${state.brief.style}`,
      `Format Kebutuhan   : ${state.brief.formats.join(', ') || '-'}`,
      `Referensi Katalog  : ${refTitles.join('; ') || 'Belum dipilih'}`,
      `Kesiapan Aset      : ${state.brief.assets.join(', ') || '-'}`,
      `Tujuan Utama       : ${state.brief.goal.trim() || '-'}`,
      `Rentang Budget     : ${state.brief.budget || '-'}`,
      `Urgensi Deadline   : ${state.brief.urgency || '-'}`,
      `Estimasi Waktu     : ${baseTurnaround}`,
      `${prepNote}`,
      '----------------------------------------',
      'Dikirim via Generator Brief Hyrl Desain'
    ].join('\n');
  }

  function validateStep(stepNumber) {
    if (stepNumber === 1) {
      if (!state.brief.service || !state.brief.industry) {
        return 'Pilih layanan utama dan segmen usaha terlebih dahulu.';
      }
    }
    if (stepNumber === 2) {
      if (!state.brief.style) return 'Pilih minimal satu gaya visual pada Langkah 2.';
      if (state.brief.formats.length === 0) return 'Pilih minimal satu format desain pada Langkah 2.';
    }
    if (stepNumber === 3) {
      if (state.brief.assets.length === 0) return 'Pilih minimal satu kondisi kesiapan aset pada Langkah 3.';
      if (!state.brief.brandName.trim()) return 'Isi nama brand, usaha, atau nama acara pada Langkah 3.';
      if (!state.brief.goal.trim()) return 'Tuliskan tujuan utama desain pada Langkah 3.';
    }
    if (stepNumber === 4) {
      if (!state.brief.budget) return 'Pilih rentang budget pada Langkah 4.';
      if (!state.brief.urgency) return 'Pilih tingkat urgensi deadline pada Langkah 4.';
      if (!state.brief.clientName.trim()) return 'Isi nama Anda pada Langkah 4.';
      if (!state.brief.clientContact.trim()) return 'Isi nomor WhatsApp atau email aktif pada Langkah 4.';
    }
    return '';
  }

  function validateAllSteps() {
    for (let s = 1; s <= 4; s += 1) {
      const err = validateStep(s);
      if (err) {
        goToStep(s);
        showValidationError(err);
        return false;
      }
    }
    hideValidationError();
    return true;
  }

  function showValidationError(message) {
    const box = document.getElementById('wizard-validation');
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
  }

  function hideValidationError() {
    const box = document.getElementById('wizard-validation');
    if (!box) return;
    box.hidden = true;
    box.textContent = '';
  }

  function goToStep(stepNum) {
    state.currentStep = Math.max(1, Math.min(4, stepNum));
    hideValidationError();

    document.querySelectorAll('.wizard-panel').forEach((panel) => {
      panel.hidden = Number(panel.dataset.panel) !== state.currentStep;
    });

    document.querySelectorAll('.step-btn').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.setAttribute('aria-current', s === state.currentStep ? 'step' : 'false');
      btn.classList.toggle('is-complete', s < state.currentStep);
    });

    const prevBtn = document.getElementById('wizard-prev-btn');
    const nextBtn = document.getElementById('wizard-next-btn');
    if (prevBtn) prevBtn.hidden = state.currentStep === 1;
    if (nextBtn) {
      nextBtn.textContent =
        state.currentStep < 4 ? `Lanjut ke Langkah ${state.currentStep + 1}` : 'Selesai & Kunci Ringkasan';
    }
  }

  function persistClientBrief(channelLabel) {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const summaryText = buildPlainBriefText();
    const record = {
      id: state.savedBriefId || `brief-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'Baru',
      channel: channelLabel,
      brandName: state.brief.brandName.trim(),
      clientName: state.brief.clientName.trim(),
      clientContact: state.brief.clientContact.trim(),
      service: state.brief.service,
      industry: state.brief.industry,
      style: state.brief.style,
      formats: [...state.brief.formats],
      references: getSelectedRefTitles(),
      assets: [...state.brief.assets],
      goal: state.brief.goal.trim(),
      budget: state.brief.budget,
      urgency: state.brief.urgency,
      turnaround: baseTurnaround,
      prepNote,
      summaryText
    };

    const existing = Store.getBriefs();
    const idx = existing.findIndex((b) => b.id === record.id);
    if (idx >= 0) {
      existing[idx] = record;
      Store.saveBriefs(existing);
    } else {
      state.savedBriefId = record.id;
      Store.addBrief(record);
    }

    const statusEl = document.getElementById('brief-save-status');
    if (statusEl) {
      statusEl.textContent = `Tersimpan otomatis ke arsip Admin Demo (${channelLabel}).`;
    }
    return summaryText;
  }

  function initWizardControls() {
    // Step 1 Service Chips
    const serviceContainer = document.getElementById('service-chips');
    if (serviceContainer) {
      serviceContainer.querySelectorAll('.choice-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.brief.service = btn.dataset.value;
          serviceContainer.querySelectorAll('.choice-chip').forEach((b) => {
            b.setAttribute('aria-pressed', String(b === btn));
          });
          renderBriefSummary();
        });
      });
    }

    // Step 2 Quick Reference Dropdown
    const quickRefSelect = document.getElementById('quick-ref-select');
    if (quickRefSelect) {
      quickRefSelect.addEventListener('change', () => {
        if (!quickRefSelect.value) return;
        if (!isReferenced(quickRefSelect.value)) {
          toggleReference(quickRefSelect.value);
        }
        quickRefSelect.value = '';
      });
    }

    // Step 3 Assets Chips
    const assetContainer = document.getElementById('asset-chips');
    if (assetContainer) {
      assetContainer.querySelectorAll('.choice-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.value;
          const exists = state.brief.assets.includes(val);
          if (val === 'Belum ada, mulai dari nol' && !exists) {
            state.brief.assets = ['Belum ada, mulai dari nol'];
          } else {
            state.brief.assets = exists
              ? state.brief.assets.filter((a) => a !== val)
              : [...state.brief.assets.filter((a) => a !== 'Belum ada, mulai dari nol'), val];
          }
          assetContainer.querySelectorAll('.choice-chip').forEach((b) => {
            b.setAttribute('aria-pressed', String(state.brief.assets.includes(b.dataset.value)));
          });
          renderBriefSummary();
        });
      });
    }

    // Text inputs live sync
    const bindings = [
      ['input-brand-name', 'brandName'],
      ['input-goal', 'goal'],
      ['input-client-name', 'clientName'],
      ['input-client-contact', 'clientContact']
    ];
    bindings.forEach(([elId, key]) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', () => {
        state.brief[key] = el.value;
        renderBriefSummary();
      });
    });

    // Step buttons
    document.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.step);
        if (target > state.currentStep) {
          for (let s = state.currentStep; s < target; s += 1) {
            const err = validateStep(s);
            if (err) {
              goToStep(s);
              showValidationError(err);
              return;
            }
          }
        }
        goToStep(target);
      });
    });

    document.getElementById('wizard-prev-btn')?.addEventListener('click', () => {
      goToStep(state.currentStep - 1);
    });

    document.getElementById('wizard-next-btn')?.addEventListener('click', () => {
      const err = validateStep(state.currentStep);
      if (err) {
        showValidationError(err);
        return;
      }
      if (state.currentStep < 4) {
        goToStep(state.currentStep + 1);
      } else {
        persistClientBrief('Ringkasan Terkunci');
        showToast('Brief selesai disusun! Pilih WhatsApp, Email, Salin, atau PDF.');
      }
    });

    // Summary Action Buttons
    document.getElementById('btn-send-wa')?.addEventListener('click', () => {
      if (!validateAllSteps()) return;
      const text = persistClientBrief('WhatsApp');
      const waUrl = `https://wa.me/6285398700993?text=${encodeURIComponent(text)}`;
      global.open(waUrl, '_blank', 'noopener,noreferrer');
    });

    document.getElementById('btn-send-email')?.addEventListener('click', () => {
      if (!validateAllSteps()) return;
      const text = persistClientBrief('Email');
      const subject = `Brief Desain - ${state.brief.brandName.trim()}`;
      const mailUrl = `mailto:mhmmdchairil06@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      global.location.href = mailUrl;
    });

    document.getElementById('btn-copy-brief')?.addEventListener('click', async () => {
      if (!validateAllSteps()) return;
      const text = persistClientBrief('Salin Teks');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const temp = document.createElement('textarea');
          temp.value = text;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        showToast('Ringkasan brief berhasil disalin ke clipboard.');
      } catch (err) {
        showToast('Gagal menyalin otomatis. Gunakan tombol Cetak / PDF atau WhatsApp.');
      }
    });

    document.getElementById('btn-print-brief')?.addEventListener('click', () => {
      if (!validateAllSteps()) return;
      persistClientBrief('Cetak PDF');
      global.print();
    });
  }

  /* ========================================================================
     Testimonials (Demo) & Microblog Reader
     ======================================================================== */

  function renderTestimonials() {
    const grid = document.getElementById('testimonials-grid');
    if (!grid) return;
    grid.innerHTML = Store.DEMO_TESTIMONIALS.map(
      (t) => `
        <article class="quote-card">
          <blockquote>"${Store.escapeHtml(t.quote)}"</blockquote>
          <div class="quote-author">
            <strong>${Store.escapeHtml(t.name)}</strong>
            <span>${Store.escapeHtml(t.role)}</span>
          </div>
        </article>
      `
    ).join('');
  }

  function renderBlogSection() {
    const grid = document.getElementById('blog-grid');
    const stateBox = document.getElementById('blog-state');
    if (!grid || !stateBox) return;

    if (!state.blog || state.blog.length === 0) {
      grid.innerHTML = '';
      stateBox.hidden = false;
      stateBox.innerHTML = `
        <h3>Belum Ada Catatan Studio</h3>
        <p>Artikel dan pembaruan jadwal desain dapat ditambahkan melalui halaman Admin Demo.</p>
      `;
      return;
    }

    stateBox.hidden = true;
    const [lead, ...rest] = state.blog;

    const leadMarkup = `
      <article class="blog-lead-card">
        <div>
          <div class="blog-meta-row" style="margin-bottom: 0.65rem;">
            <span class="tag-pill is-olive">${Store.escapeHtml(lead.category)}</span>
            <span>${Store.escapeHtml(lead.date)}</span>
          </div>
          <h3>${Store.escapeHtml(lead.title)}</h3>
          <p>${Store.escapeHtml(lead.excerpt)}</p>
        </div>
        <div>
          <button type="button" class="btn btn-dark" data-read-blog="${Store.escapeHtml(lead.id)}">Baca Catatan Lengkap</button>
        </div>
      </article>
    `;

    const sideMarkup = `
      <div class="blog-stack">
        ${rest
          .map(
            (post) => `
              <article class="blog-compact-card">
                <div>
                  <div class="blog-meta-row" style="margin-bottom: 0.45rem;">
                    <span class="tag-pill">${Store.escapeHtml(post.category)}</span>
                    <span>${Store.escapeHtml(post.date)}</span>
                  </div>
                  <h3>${Store.escapeHtml(post.title)}</h3>
                  <p style="font-size: 0.9rem; margin-bottom: 0;">${Store.escapeHtml(post.excerpt)}</p>
                </div>
                <div>
                  <button type="button" class="btn btn-sm btn-outline" data-read-blog="${Store.escapeHtml(post.id)}">Baca Catatan</button>
                </div>
              </article>
            `
          )
          .join('')}
      </div>
    `;

    grid.innerHTML = leadMarkup + sideMarkup;

    grid.querySelectorAll('[data-read-blog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = state.blog.find((p) => p.id === btn.dataset.readBlog);
        const dialog = document.getElementById('blog-dialog');
        if (!post || !dialog) return;

        document.getElementById('blog-dialog-meta').innerHTML = `
          <span class="tag-pill is-olive">${Store.escapeHtml(post.category)}</span>
          <span>${Store.escapeHtml(post.date)}</span>
        `;
        document.getElementById('blog-dialog-title').textContent = post.title;
        document.getElementById('blog-dialog-body').textContent = post.content;
        dialog.showModal();
      });
    });
  }

  function initDialogs() {
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dialog = document.getElementById(btn.dataset.closeDialog);
        if (dialog && dialog.open) dialog.close();
      });
    });

    document.querySelectorAll('dialog.studio-dialog').forEach((dialog) => {
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
      });
    });

    document.getElementById('dialog-ref-btn')?.addEventListener('click', () => {
      if (state.activeDialogItemId) toggleReference(state.activeDialogItemId);
    });

    document.getElementById('dialog-go-wizard-link')?.addEventListener('click', () => {
      const dialog = document.getElementById('catalog-dialog');
      if (dialog && dialog.open) dialog.close();
    });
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

    // Sync updates live if Admin Dashboard edits localStorage in another tab
    global.addEventListener('storage', () => {
      hydrateFromStore();
    });
  });
})(window);
