(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;
  const { byId, escapeHtml: esc, showToast } = Store;

  let museumCtrl = null;
  let speakingVoice = false;
  let audioCtx = null;
  let ambientTimer = null;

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
    ticketCode: '',
    is2DMode: false,
    sfxEnabled: true,
    stamps: { sosmed: false, branding: false, desk: false },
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

  const isReferenced = (id) => state.selectedRefs.includes(id);
  const isVipUnlocked = () => state.stamps.sosmed && state.stamps.branding && state.stamps.desk;

  function playSfx(kind) {
    if (!state.sfxEnabled) return;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === 'step') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.055);
      } else if (kind === 'stamp') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch { /* ignore unsupported audio context */ }
  }

  function playVoiceSyllable(speaker = 'npc') {
    if (!state.sfxEnabled) return;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const scale = speaker === 'mc' ? [329.6, 392.0, 440.0, 493.9] : [246.9, 277.2, 329.6, 369.9];
      const freq = scale[Math.floor(Math.random() * scale.length)];
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.045);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch { /* ignore */ }
  }

  function pickNaturalIndonesianVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    const idVoices = voices.filter((v) => /^id/i.test(v.lang));
    return idVoices.find((v) => /google|natural|online|enhanced|premium/i.test(v.name)) || null;
  }

  function unlockAudioSync() {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
      // Safari / iOS synchronous 1-sample unlock inside direct user gesture
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(0);
      return true;
    } catch {
      return false;
    }
  }

  function stopAmbientLoop() {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }

  function startAmbientLoop() {
    if (!state.sfxEnabled || ambientTimer) return;
    if (!unlockAudioSync() || !audioCtx) return;

    // Warm museum lofi progression: Cmaj9 -> Am9 -> Fmaj9 -> G6 (pad + soft melody)
    const PROGRESSION = [
      { pad: [261.63, 329.63, 392.0, 493.88], melody: [523.25, 659.25, 587.33, 493.88] },
      { pad: [220.0, 261.63, 329.63, 493.88], melody: [440.0, 523.25, 659.25, 523.25] },
      { pad: [174.61, 220.0, 261.63, 392.0], melody: [523.25, 440.0, 392.0, 440.0] },
      { pad: [196.0, 246.94, 293.66, 329.63], melody: [392.0, 493.88, 587.33, 659.25] }
    ];
    let step = 0;

    const playStep = () => {
      if (!state.sfxEnabled || document.hidden || !audioCtx) return;
      try {
        if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
        const now = audioCtx.currentTime + 0.02;
        const bar = Math.floor(step / 4) % PROGRESSION.length;
        const beat = step % 4;
        const cur = PROGRESSION[bar];
        step += 1;

        // Warm chord pad at start of each 4-beat bar
        if (beat === 0) {
          cur.pad.forEach((f) => {
            const osc = audioCtx.createOscillator();
            const filter = audioCtx.createBiquadFilter();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1250, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.055, now + 0.3);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 2.45);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 2.5);
          });
        }

        // Clear warm kalimba/rhodes melody note every beat (620ms)
        const noteFreq = cur.melody[beat];
        const mOsc = audioCtx.createOscillator();
        const mFilter = audioCtx.createBiquadFilter();
        const mGain = audioCtx.createGain();
        mOsc.type = 'sine';
        mOsc.frequency.setValueAtTime(noteFreq, now);
        mFilter.type = 'lowpass';
        mFilter.frequency.setValueAtTime(2200, now);
        mGain.gain.setValueAtTime(0.001, now);
        mGain.gain.linearRampToValueAtTime(0.115, now + 0.025);
        mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        mOsc.connect(mFilter);
        mFilter.connect(mGain);
        mGain.connect(audioCtx.destination);
        mOsc.start(now);
        mOsc.stop(now + 0.75);
      } catch { /* ignore */ }
    };

    playStep();
    ambientTimer = setInterval(playStep, 620);
  }

  function downloadExhibitionTicketPng() {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 440;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const { baseTurnaround } = calculateEstimation();
    const code = state.ticketCode || 'HYRL-MKS-000';
    const brand = state.brief.brandName.trim() || 'Pengunjung Galeri';

    ctx.fillStyle = '#F7F3EE';
    ctx.fillRect(0, 0, 800, 440);
    ctx.fillStyle = '#0F1B36';
    ctx.fillRect(0, 0, 800, 108);
    ctx.fillStyle = '#D87355';
    ctx.fillRect(0, 108, 800, 10);

    ctx.fillStyle = '#F7F3EE';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('HYRL DESAIN · MAKASSAR', 40, 56);
    ctx.font = '600 15px sans-serif';
    ctx.fillStyle = '#D3BBA3';
    ctx.fillText('TIKET EKSHIBISI & RINGKASAN BRIEF RESMI', 40, 86);

    ctx.strokeStyle = '#0F1B36';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 764, 404);

    ctx.fillStyle = '#0F1B36';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`NO. TIKET: #${code}`, 40, 162);
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(brand.slice(0, 28), 40, 212);

    ctx.font = '600 18px sans-serif';
    ctx.fillStyle = '#3A4660';
    ctx.fillText(`Layanan: ${state.brief.service}`, 40, 256);
    ctx.fillText(`Segmen: ${state.brief.industry} · Gaya: ${state.brief.style}`, 40, 288);
    ctx.fillText(`Estimasi Pengerjaan: ${baseTurnaround}`, 40, 320);
    ctx.fillText(`Kontak Studio: WA 0853-9870-0993 · IG @porto.jalil`, 40, 382);

    if (isVipUnlocked()) {
      ctx.fillStyle = '#D87355';
      ctx.fillRect(545, 150, 210, 86);
      ctx.strokeRect(545, 150, 210, 86);
      ctx.fillStyle = '#0F1B36';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('STEMPEL 3/3 LENGKAP', 562, 184);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('KODE: #HYRL-VIP', 562, 216);
    }

    const a = document.createElement('a');
    a.download = `hyrl-tiket-${code.toLowerCase()}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    playSfx('stamp');
    showToast('Tiket Ekshibisi PNG berhasil diunduh!');
  }

  function captureMuseumPhoto() {
    if (!museumCtrl) return;
    const rawUrl = museumCtrl.captureSnapshot();
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width || 1280;
      c.height = img.height || 720;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const barH = 44;
      ctx.fillStyle = 'rgba(15, 27, 54, 0.88)';
      ctx.fillRect(0, c.height - barH, c.width, barH);
      ctx.fillStyle = '#F7F3EE';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('HYRL DESAIN · MUSEUM KARYA 3D MAKASSAR', 20, c.height - 16);
      ctx.fillStyle = '#D87355';
      ctx.textAlign = 'right';
      ctx.fillText('WA 0853-9870-0993 · @porto.jalil', c.width - 20, c.height - 16);

      const a = document.createElement('a');
      a.download = 'hyrl-museum-foto.png';
      a.href = c.toDataURL('image/png');
      a.click();
      playSfx('stamp');
      showToast('Foto Museum 3D berhasil disimpan!');
    };
    img.src = rawUrl;
  }

  function updateQuestHud() {
    const pill = byId('museum-quest-pill');
    const doneCount = Object.values(state.stamps).filter(Boolean).length;
    if (pill) {
      pill.textContent = doneCount === 3 ? 'Misi 3/3 · #HYRL-VIP Aktif' : `Misi Stempel: ${doneCount}/3`;
      pill.classList.toggle('is-vip', doneCount === 3);
    }
    renderBriefSummary();
  }

  function markStamp(key) {
    if (!key || state.stamps[key]) return;
    const wasAll = isVipUnlocked();
    state.stamps[key] = true;
    playSfx('stamp');
    updateQuestHud();
    if (!wasAll && isVipUnlocked()) {
      showToast('Selamat! 3 Stempel lengkap. Kode prioritas #HYRL-VIP otomatis masuk ke Brief!');
    }
  }

  function syncAvailabilityBadges() {
    const text = state.settings.availabilityText || 'Slot Tersedia · Makassar & Remote';
    document.querySelectorAll('.availability-text').forEach((el) => { el.textContent = text; });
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
    const count = state.selectedRefs.length;
    if (byId('catalog-ref-counter')) byId('catalog-ref-counter').textContent = `${count} / 3`;
    if (byId('hud-ref-badge')) byId('hud-ref-badge').textContent = `${count}/3`;
    renderWizardRefs();
    renderBriefSummary();
    museumCtrl?.refreshReferences(state.selectedRefs);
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
      showToast(`"${item.title}" ditandai sebagai referensi konsultasi.`);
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
    const triggerRender = () => renderCatalogGrid();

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
    btn.textContent = active ? 'Hapus dari Referensi Brief' : 'Jadikan Referensi Brief';
    btn.className = `btn ${active ? 'btn-dark' : 'btn-primary'}`;
  }

  function openCatalogDialog(id) {
    const item = state.catalog.find((c) => c.id === id);
    const dialog = byId('catalog-dialog');
    if (!item || !dialog) return;

    if (speakingVoice && 'speechSynthesis' in global) {
      global.speechSynthesis.cancel();
      speakingVoice = false;
      if (byId('dialog-voice-btn')) byId('dialog-voice-btn').textContent = 'Dengar Penjelasan Kurator';
    }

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
    markStamp(item.category === 'Konten Sosial Media' ? 'sosmed' : 'branding');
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
      listEl.innerHTML = '<span style="font-size:0.85rem;color:var(--ink-muted);">Belum ada karya ditandai. Pilih dari dinding museum atau daftar di bawah.</span>';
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
      'sum-refs': refTitles.join('; ') || 'Belum dipilih dari galeri',
      'sum-assets': b.assets.join(', ') || 'Belum dipilih',
      'sum-goal': b.goal.trim() || 'Belum diisi',
      'sum-budget': [b.budget, b.urgency].filter(Boolean).join(' · ') || 'Belum dipilih'
    };
    Object.entries(map).forEach(([id, val]) => { const el = byId(id); if (el) el.textContent = val; });

    const ready = Boolean(b.brandName.trim() && b.goal.trim() && b.budget && b.urgency && b.clientName.trim() && b.clientContact.trim() && b.assets.length && b.formats.length);
    const badge = byId('brief-readiness-badge');
    if (badge) badge.textContent = ready ? 'Siap Kirim' : 'Draf Aktif';

    if (!state.ticketCode) state.ticketCode = `HYRL-MKS-${String(Date.now()).slice(-4)}`;
    if (byId('brief-ticket-code')) byId('brief-ticket-code').textContent = `#${state.ticketCode}`;

    const waBubble = byId('wa-preview-bubble');
    if (waBubble) {
      const brandLabel = b.brandName.trim() || '[Nama Brand Anda]';
      const vipSuffix = isVipUnlocked() ? ' [Kode Prioritas: #HYRL-VIP]' : '';
      waBubble.textContent = `Halo Hyrl Desain! Tiket #${state.ticketCode} · Brand: ${brandLabel} (${b.service}, ${b.budget || 'budget menyusul'}). Referensi: ${refTitles.length} karya. Estimasi: ${baseTurnaround}.${vipSuffix}`;
    }
  }

  function buildPlainBriefText() {
    const { baseTurnaround, prepNote } = calculateEstimation();
    const b = state.brief;
    return [
      'KESIMPULAN BRIEF HYRL DESAIN (MAKASSAR)',
      '========================================',
      `Nomor Tiket        : #${state.ticketCode || 'HYRL-MKS'}${isVipUnlocked() ? ' (#HYRL-VIP)' : ''}`,
      `Nama Brand / Usaha : ${b.brandName.trim() || '-'}`,
      `Nama Klien         : ${b.clientName.trim() || '-'}`,
      `Kontak             : ${b.clientContact.trim() || '-'}`,
      `Layanan Utama      : ${b.service}`,
      `Segmen Usaha       : ${b.industry}`,
      `Gaya Visual        : ${b.style}`,
      `Format Kebutuhan   : ${b.formats.join(', ') || '-'}`,
      `Referensi Galeri   : ${getSelectedRefTitles().join('; ') || 'Belum dipilih'}`,
      `Kesiapan Aset      : ${b.assets.join(', ') || '-'}`,
      `Tujuan Utama       : ${b.goal.trim() || '-'}`,
      `Rentang Budget     : ${b.budget || '-'}`,
      `Urgensi Deadline   : ${b.urgency || '-'}`,
      `Estimasi Waktu     : ${baseTurnaround}`,
      prepNote,
      '----------------------------------------',
      'Dikirim via Museum Karya 3D Hyrl Desain'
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
    byId('btn-ticket-png')?.addEventListener('click', downloadExhibitionTicketPng);
  }

  function applyPresetBrief(partial, targetStep) {
    if (!partial) return;
    if (partial.refs && Array.isArray(partial.refs)) {
      state.selectedRefs = partial.refs.filter((id) => state.catalog.some((c) => c.id === id)).slice(0, 3);
    }
    Object.assign(state.brief, partial);
    delete state.brief.refs;

    [['input-brand-name', 'brandName'], ['input-goal', 'goal'], ['input-client-name', 'clientName'], ['input-client-contact', 'clientContact']]
      .forEach(([id, key]) => { const el = byId(id); if (el) el.value = state.brief[key] || ''; });

    byId('service-chips')?.querySelectorAll('.choice-chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === state.brief.service)));
    byId('asset-chips')?.querySelectorAll('.choice-chip').forEach((b) => b.setAttribute('aria-pressed', String(state.brief.assets.includes(b.dataset.value))));

    renderWizardDynamicChips();
    updateReferenceCounters();
    renderCatalogGrid();
    if (targetStep) goToStep(targetStep);
  }

  const JUDGE_PRESETS = {
    kopi: {
      service: 'Desain Konten Sosial Media',
      industry: 'UMKM F&B',
      style: 'Hangat & Estetik',
      formats: ['Feed IG 4:5', 'Story / Ads 9:16'],
      assets: ['Sudah ada foto produk'],
      brandName: 'Kedai Kopi Pantai Makassar',
      goal: 'Promo peluncuran menu es kopi susu akhir pekan dan tingkatkan pesanan QRIS.',
      budget: 'Rp500.000 – Rp1.500.000',
      urgency: 'Standar (Sesuai Estimasi)',
      clientName: 'Raka (Simulasi Pengunjung)',
      clientContact: '0852-9900-1122',
      refs: ['cat-ybm-jumat-berkah', 'cat-ybm-samalona']
    },
    event: {
      service: 'Paket Gabungan',
      industry: 'Event Organizer',
      style: 'Elegan',
      formats: ['Poster Event', 'Feed IG 4:5', 'Story / Ads 9:16'],
      assets: ['Belum ada, mulai dari nol'],
      brandName: 'Festival Kreatif JTIK 2026',
      goal: 'Desain key visual panggung, poster seminar, dan jadwal tayang Story Ads pendaftaran.',
      budget: '> Rp1.500.000',
      urgency: 'Prioritas (Mendesak)',
      clientName: 'Dita (Simulasi EO)',
      clientContact: 'dita.eo@contoh.id',
      refs: ['cat-seminar-jtik', 'cat-kolase-jtik-ybm']
    }
  };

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
    grid.innerHTML = state.blog.map((p) => `<article class="blog-compact-card">
      <div><div class="blog-meta-row" style="margin-bottom:0.45rem;"><span class="tag-pill is-olive">${esc(p.category)}</span><span>${esc(p.date)}</span></div>
      <h3>${esc(p.title)}</h3><p style="font-size:0.9rem;margin-bottom:0;">${esc(p.excerpt)}</p></div>
      <div><button type="button" class="btn btn-sm btn-outline" data-read-blog="${esc(p.id)}">Baca Catatan</button></div>
    </article>`).join('');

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

  function initPricingAndAssistant() {
    // Interactive Receipt Comparator
    const checks = document.querySelectorAll('.receipt-item-check');
    const recLines = byId('receipt-dynamic-lines');
    const recTotal = byId('receipt-total-price');
    const recEta = byId('receipt-total-eta');
    let receiptState = { total: 250000, hasBranding: false, hasPrep: false, formats: ['Feed IG 4:5'] };

    const updateReceipt = () => {
      let total = 0;
      let days = 0;
      let hasBranding = false;
      let hasPrep = false;
      const lines = [];
      const formats = [];
      checks.forEach((chk) => {
        if (!chk.checked) return;
        const price = Number(chk.dataset.price || 0);
        total += price;
        days += Number(chk.dataset.days || 0);
        if (chk.dataset.format) formats.push(chk.dataset.format);
        if (chk.dataset.kind === 'branding') hasBranding = true;
        if (chk.dataset.kind === 'prep') hasPrep = true;
        lines.push(`<li><span>${esc(chk.dataset.label)}</span><strong>Rp${price.toLocaleString('id-ID')}</strong></li>`);
      });
      if (!lines.length) lines.push('<li><span>Pilih minimal 1 item layanan</span><strong>Rp0</strong></li>');
      if (recLines) recLines.innerHTML = lines.join('');
      if (recTotal) recTotal.textContent = `Rp${total.toLocaleString('id-ID')}`;
      if (recEta) recEta.textContent = hasBranding ? 'Estimasi: 7–14 hari kerja' : days > 4 ? 'Estimasi: 4–6 hari kerja' : 'Estimasi: 2–3 hari kerja';
      receiptState = { total, hasBranding, hasPrep, formats };
    };
    checks.forEach((c) => c.addEventListener('change', updateReceipt));
    updateReceipt();

    byId('btn-lock-receipt')?.addEventListener('click', () => {
      const { total, hasBranding, hasPrep, formats } = receiptState;
      const budget = total < 500000 ? '< Rp500.000' : total <= 1500000 ? 'Rp500.000 – Rp1.500.000' : '> Rp1.500.000';
      applyPresetBrief({
        service: hasBranding && formats.length > 1 ? 'Paket Gabungan' : hasBranding ? 'Branding & Identitas' : 'Desain Konten Sosial Media',
        formats: formats.length ? formats : ['Feed IG 4:5'],
        assets: hasPrep ? ['Belum ada, mulai dari nol'] : ['Sudah ada foto produk'],
        budget
      }, 3);
      switchDrawerTab('wizard');
      showToast('Rincian struk diterapkan ke Wizard Brief!');
    });

    // Break-even Simulator
    const prodSelect = byId('breakeven-product');
    const budgetRange = byId('budget-first-range');
    const budgetLabel = byId('budget-first-label');
    const beOutput = byId('breakeven-cards');
    const updateBreakEven = () => {
      if (!prodSelect || !budgetRange || !beOutput) return;
      const unitPrice = Number(prodSelect.value || 18000);
      const prodName = prodSelect.options[prodSelect.selectedIndex]?.dataset.name || 'produk';
      const budget = Number(budgetRange.value || 500000);
      if (budgetLabel) budgetLabel.textContent = `Rp${budget.toLocaleString('id-ID')}`;
      const units = Math.max(1, Math.ceil(budget / unitPrice));
      const plans = [
        { title: 'Konten Rutin', desc: `${Math.max(4, Math.floor(budget / 55000))} desain Feed/Carousel` },
        { title: 'Promo Event', desc: `Poster + ${Math.max(2, Math.floor(budget / 90000))} Story Ads` },
        { title: 'Pondasi Brand', desc: budget >= 750000 ? 'Logo + Palet + 3 Template' : 'Mini Brand Kit' }
      ];
      beOutput.innerHTML = plans.map((p) => `<article class="pricing-mini-card"><strong>${esc(p.title)}</strong><p>${esc(p.desc)}</p><div class="breakeven-pill">Setara ${units} ${esc(prodName)}</div></article>`).join('');
    };
    prodSelect?.addEventListener('change', updateBreakEven);
    budgetRange?.addEventListener('input', updateBreakEven);
    updateBreakEven();

    // Smart Curator Assistant inside Drawer
    const log = byId('assistant-log');
    const form = byId('assistant-form');
    const input = byId('assistant-input');

    const replyToQuery = (raw) => {
      const q = raw.trim();
      if (!q || !log) return;
      const low = q.toLowerCase();
      let service = 'Desain Konten Sosial Media';
      let style = 'Hangat & Estetik';
      let refId = 'cat-ybm-jumat-berkah';
      let budget = '< Rp500.000';
      let formats = ['Feed IG 4:5'];

      if (low.includes('event') || low.includes('acara') || low.includes('seminar')) {
        refId = 'cat-seminar-jtik'; formats = ['Poster Event', 'Story / Ads 9:16']; style = 'Elegan';
      } else if (low.includes('brand') || low.includes('logo')) {
        service = 'Branding & Identitas'; refId = 'cat-kolase-jtik-ybm'; formats = ['Logo & Brand Kit']; budget = 'Rp500.000 – Rp1.500.000';
      } else if (low.includes('wisuda') || low.includes('ilustrasi')) {
        refId = 'cat-wisuda-reski'; formats = ['Feed IG 4:5'];
      }
      const fromScratch = low.includes('nol') || low.includes('bingung') || low.includes('belum');
      const rec = state.catalog.find((c) => c.id === refId) || state.catalog[0];

      const uMsg = document.createElement('div');
      uMsg.className = 'chat-msg is-user';
      uMsg.textContent = q;
      const bMsg = document.createElement('div');
      bMsg.className = 'chat-msg is-bot';
      bMsg.innerHTML = `<p><strong>Rekomendasi Kurator:</strong> ${esc(service)} · Gaya <b>${esc(style)}</b> · Format ${esc(formats.join(', '))}. Karya rujukan: <em>${esc(rec?.title || 'Portofolio')}</em>.</p><button type="button" class="btn btn-sm btn-primary chat-apply-btn">Pasang ke Wizard Brief</button>`;
      bMsg.querySelector('.chat-apply-btn')?.addEventListener('click', () => {
        applyPresetBrief({
          service, style, formats, budget,
          assets: fromScratch ? ['Belum ada, mulai dari nol'] : ['Sudah ada foto produk'],
          goal: q,
          refs: rec ? [rec.id] : []
        }, 4);
        switchDrawerTab('wizard');
        showToast('Rekomendasi kurator dipasang ke Wizard Brief!');
      });
      log.append(uMsg, bMsg);
      log.scrollTop = log.scrollHeight;
    };

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!input?.value.trim()) return;
      replyToQuery(input.value);
      input.value = '';
    });
    document.querySelectorAll('[data-assist-q]').forEach((btn) => btn.addEventListener('click', () => replyToQuery(btn.dataset.assistQ)));
  }

  function switchDrawerTab(tabKey) {
    document.querySelectorAll('[data-drawer-tab]').forEach((t) => {
      const active = t.dataset.drawerTab === tabKey;
      t.setAttribute('aria-selected', String(active));
      t.classList.toggle('is-active', active);
    });
    document.querySelectorAll('[data-drawer-panel]').forEach((p) => { p.hidden = p.dataset.drawerPanel !== tabKey; });
  }

  function openStudioDrawer(tabKey = 'wizard') {
    const d = byId('studio-drawer-dialog');
    if (!d) return;
    markStamp('desk');
    switchDrawerTab(tabKey);
    if (!d.open) d.showModal();
  }

  function setViewMode(show2D) {
    if (!show2D && !museumCtrl) {
      showToast('Mode Museum 3D membutuhkan WebGL. Menampilkan Galeri 2D.');
      state.is2DMode = true;
    } else {
      state.is2DMode = Boolean(show2D);
    }
    const stage3D = byId('museum-stage');
    const view2D = byId('gallery-2d-view');
    const modeBtn = byId('mode-view-toggle');
    if (stage3D) stage3D.hidden = state.is2DMode;
    if (view2D) view2D.hidden = !state.is2DMode;
    if (modeBtn) modeBtn.textContent = state.is2DMode ? 'Masuk Museum 3D' : 'Mode Katalog 2D';
    document.body.classList.toggle('is-3d-active', !state.is2DMode);
  }

  async function initMuseumShell() {
    const proxCard = byId('museum-proximity-card');
    const welcomeCard = byId('museum-welcome-card');
    const roomLabel = byId('hud-room-label');
    const dismissWelcome = () => {
      if (welcomeCard && !welcomeCard.hidden) welcomeCard.hidden = true;
    };

    // Unlock Safari/Chrome WebAudio synchronously on ANY first user interaction
    ['pointerdown', 'touchstart', 'keydown'].forEach((evName) => {
      global.addEventListener(evName, () => {
        if (state.sfxEnabled) {
          unlockAudioSync();
          if (!ambientTimer) startAmbientLoop();
        }
      }, { once: true, capture: true, passive: true });
    });

    byId('museum-enter-btn')?.addEventListener('click', () => { unlockAudioSync(); playSfx('click'); startAmbientLoop(); dismissWelcome(); });
    byId('museum-open-2d-btn')?.addEventListener('click', () => { dismissWelcome(); setViewMode(true); });
    byId('mode-view-toggle')?.addEventListener('click', () => { playSfx('click'); setViewMode(!state.is2DMode); });
    byId('hud-brief-btn')?.addEventListener('click', () => { playSfx('click'); openStudioDrawer('wizard'); });
    byId('photo-mode-btn')?.addEventListener('click', captureMuseumPhoto);

    document.querySelectorAll('[data-avatar-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.avatarStyle;
        museumCtrl?.setAvatarStyle(key);
        document.querySelectorAll('[data-avatar-style]').forEach((b) => {
          const active = b.dataset.avatarStyle === key;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        playSfx('click');
        showToast(`Gaya karakter diubah ke ${btn.textContent.trim()}.`);
      });
    });

    const lightBtn = byId('theme-light-btn');
    lightBtn?.addEventListener('click', () => {
      if (!museumCtrl) return;
      const nextNight = !museumCtrl.isNightMode();
      museumCtrl.setNightMode(nextNight);
      lightBtn.textContent = nextNight ? 'Siang Terang' : 'Malam Ekshibisi';
      lightBtn.setAttribute('aria-pressed', String(nextNight));
      playSfx('click');
    });

    const sfxBtn = byId('sfx-toggle-btn');
    sfxBtn?.addEventListener('click', () => {
      state.sfxEnabled = !state.sfxEnabled;
      sfxBtn.textContent = state.sfxEnabled ? 'Suara: Nyala' : 'Suara: Mati';
      sfxBtn.setAttribute('aria-pressed', String(state.sfxEnabled));
      if (state.sfxEnabled) { playSfx('click'); startAmbientLoop(); }
      else stopAmbientLoop();
    });

    const tourBtn = byId('auto-tour-btn');
    tourBtn?.addEventListener('click', () => {
      if (!museumCtrl) return;
      dismissWelcome();
      if (museumCtrl.isTourActive()) museumCtrl.stopAutoTour();
      else museumCtrl.startAutoTour();
    });

    const customInput = byId('custom-frame-file');
    customInput?.addEventListener('change', () => {
      const file = customInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && museumCtrl) {
          museumCtrl.setCustomFrameImage(reader.result);
          playSfx('stamp');
          showToast('Foto Anda berhasil dipajang ke Bingkai Tamu 3D!');
        }
      };
      reader.readAsDataURL(file);
      customInput.value = '';
    });

    document.querySelectorAll('[data-drawer-tab]').forEach((t) => {
      t.addEventListener('click', () => switchDrawerTab(t.dataset.drawerTab));
    });

    document.querySelectorAll('[data-teleport]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.is2DMode) setViewMode(false);
        museumCtrl?.teleportTo(btn.dataset.teleport);
        document.querySelectorAll('[data-teleport]').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    const camBtn = byId('cam-mode-btn');
    camBtn?.addEventListener('click', () => {
      if (!museumCtrl) return;
      const nextFP = !museumCtrl.isFirstPerson();
      museumCtrl.setFirstPerson(nextFP);
      camBtn.textContent = nextFP ? 'Kamera: Orang Pertama' : 'Kamera: Orang Ketiga';
    });

    if (!global.HyrlMuseumEngine) {
      setViewMode(true);
      return;
    }

    const handleProximity = (targetKey) => {
      if (!proxCard) return;
      if (!targetKey) {
        proxCard.hidden = true;
        return;
      }
      if (targetKey === 'desk') {
        markStamp('desk');
        proxCard.hidden = false;
        proxCard.innerHTML = `
          <div class="prox-info">
            <span class="tag-pill is-terracotta">Kurator Studio &amp; Meja Brief</span>
            <strong>Kurator Hyrl: "Halo! Ngobrol sebentar yuk untuk susun brief Anda?"</strong>
          </div>
          <div class="prox-actions">
            <button type="button" class="btn btn-sm btn-primary" data-prox-talk-npc>Bicara dengan Kurator [E]</button>
            <button type="button" class="btn btn-sm btn-outline" data-prox-open-desk>Buka Form Brief</button>
          </div>`;
        proxCard.querySelector('[data-prox-talk-npc]')?.addEventListener('click', () => openNpcDialogue(0));
        proxCard.querySelector('[data-prox-open-desk]')?.addEventListener('click', () => openStudioDrawer('wizard'));
        return;
      }
      if (targetKey === 'custom') {
        proxCard.hidden = false;
        proxCard.innerHTML = `
          <div class="prox-info">
            <span class="tag-pill is-terracotta">Bingkai Tamu Interaktif</span>
            <strong>Pajang Foto Produk / Logo Anda Langsung ke Dinding 3D</strong>
          </div>
          <div class="prox-actions">
            <button type="button" class="btn btn-sm btn-primary" data-prox-upload-custom>Unggah Foto Anda [E]</button>
          </div>`;
        proxCard.querySelector('[data-prox-upload-custom]')?.addEventListener('click', () => byId('custom-frame-file')?.click());
        return;
      }
      if (targetKey === 'makeover') {
        const isAfter = museumCtrl ? museumCtrl.isMakeoverAfter() : true;
        proxCard.hidden = false;
        proxCard.innerHTML = `
          <div class="prox-info">
            <span class="tag-pill is-olive">Stand Perbandingan Desain</span>
            <strong>${isAfter ? 'Sesudah Hyrl Desain: Hierarki & QRIS Jelas' : 'Sebelum Dirapikan: Teks Penuh & Sulit Dibaca'}</strong>
          </div>
          <div class="prox-actions">
            <button type="button" class="btn btn-sm btn-primary" data-prox-flip-makeover>${isAfter ? 'Lihat Versi Sebelum [E]' : 'Lihat Versi Sesudah [E]'}</button>
          </div>`;
        proxCard.querySelector('[data-prox-flip-makeover]')?.addEventListener('click', () => {
          if (!museumCtrl) return;
          museumCtrl.setMakeoverAfter(!museumCtrl.isMakeoverAfter());
          playSfx('stamp');
          handleProximity('makeover');
        });
        return;
      }
      const artId = targetKey.replace('art:', '');
      const item = state.catalog.find((c) => c.id === artId);
      if (!item) { proxCard.hidden = true; return; }
      const refActive = isReferenced(artId);
      const src = (item.imageData || item.imageUrl || '').trim();
      const thumbHtml = Store.isSafeImageSource(src)
        ? `<img class="prox-thumb" src="${esc(src)}" alt="${esc(item.title)}" />`
        : '';
      proxCard.hidden = false;
      proxCard.innerHTML = `
        ${thumbHtml}
        <div class="prox-info">
          <span class="tag-pill is-olive">${esc(item.category)} · ${esc(item.turnaround)}</span>
          <strong>${esc(item.title)}</strong>
        </div>
        <div class="prox-actions">
          <button type="button" class="btn btn-sm btn-outline" data-prox-detail="${esc(artId)}">Periksa Karya [E]</button>
          <button type="button" class="btn btn-sm ${refActive ? 'btn-dark' : 'btn-primary'}" data-prox-ref="${esc(artId)}">${refActive ? 'Tersimpan' : '+ Referensi'}</button>
        </div>`;
      proxCard.querySelector('[data-prox-detail]')?.addEventListener('click', (e) => openCatalogDialog(e.currentTarget.dataset.proxDetail));
      proxCard.querySelector('[data-prox-ref]')?.addEventListener('click', (e) => {
        toggleReference(e.currentTarget.dataset.proxRef);
        handleProximity(targetKey);
      });
    };

    museumCtrl = await global.HyrlMuseumEngine.initMuseumWorld({
      onFirstMove: () => { dismissWelcome(); startAmbientLoop(); },
      onZoneChange: (zoneKey, label) => {
        if (roomLabel) roomLabel.textContent = label;
        document.querySelectorAll('[data-teleport]').forEach((b) => b.classList.toggle('is-active', b.dataset.teleport === zoneKey));
      },
      onProximityChange: handleProximity,
      onInteractTarget: (targetKey) => {
        playSfx('click');
        if (targetKey === 'desk') openNpcDialogue(0);
        else if (targetKey === 'custom') byId('custom-frame-file')?.click();
        else if (targetKey === 'makeover' && museumCtrl) {
          museumCtrl.setMakeoverAfter(!museumCtrl.isMakeoverAfter());
          playSfx('stamp');
          handleProximity('makeover');
        } else if (targetKey.startsWith('art:')) openCatalogDialog(targetKey.replace('art:', ''));
      },
      onFootstep: () => playSfx('step'),
      onTourStateChange: (active) => {
        if (tourBtn) {
          tourBtn.textContent = active ? 'Hentikan Tur' : 'Tur Otomatis';
          tourBtn.classList.toggle('btn-primary', active);
          tourBtn.classList.toggle('btn-outline', !active);
        }
      },
      onTourNote: (msg) => showToast(msg),
      onFallbackRequired: () => setViewMode(true)
    });

    museumCtrl?.refreshReferences(state.selectedRefs);
  }

  function initDialogs() {
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => { const d = byId(btn.dataset.closeDialog); if (d?.open) d.close(); });
    });
    Store.bindDialogBackdrop();
    byId('dialog-ref-btn')?.addEventListener('click', () => { if (state.activeDialogItemId) toggleReference(state.activeDialogItemId); });
    byId('dialog-go-wizard-link')?.addEventListener('click', () => {
      const d = byId('catalog-dialog');
      if (d?.open) d.close();
      openStudioDrawer('wizard');
    });

    byId('dialog-voice-btn')?.addEventListener('click', () => {
      const btn = byId('dialog-voice-btn');
      const item = state.catalog.find((c) => c.id === state.activeDialogItemId);
      if (!item) return;

      const naturalVoice = pickNaturalIndonesianVoice();
      if (!naturalVoice) {
        // Fallback: warm musical storytelling cue + subtle toast instead of robotic OS voice
        playVoiceSyllable('npc');
        setTimeout(() => playVoiceSyllable('npc'), 130);
        setTimeout(() => playVoiceSyllable('mc'), 260);
        showToast(`Kurator: "${item.summary}"`);
        return;
      }

      if (speakingVoice) {
        global.speechSynthesis.cancel();
        speakingVoice = false;
        if (btn) btn.textContent = 'Dengar Penjelasan Kurator';
        return;
      }
      const utter = new SpeechSynthesisUtterance(`${item.title}. ${item.summary}`);
      utter.voice = naturalVoice;
      utter.lang = naturalVoice.lang || 'id-ID';
      utter.rate = 0.98;
      utter.pitch = 1.04;
      utter.onend = () => {
        speakingVoice = false;
        if (btn) btn.textContent = 'Dengar Penjelasan Kurator';
      };
      speakingVoice = true;
      if (btn) btn.textContent = 'Hentikan Audio Kurator';
      global.speechSynthesis.cancel();
      global.speechSynthesis.speak(utter);
    });
  }

  /* ========================================================================
     MC <-> NPC Realistic Game Dialogue Consultation Mode
     ======================================================================== */
  let dialogueTimer = null;

  function closeNpcDialogue() {
    clearInterval(dialogueTimer);
    const box = byId('npc-dialogue-box');
    if (box) box.hidden = true;
    document.body.classList.remove('is-dialogue-open');
    museumCtrl?.setDialogueMode(false, '');
    if ('speechSynthesis' in global) global.speechSynthesis.cancel();
  }

  function typeDialogueText(speaker, fullText, onDone) {
    const textEl = byId('npc-dialogue-text');
    const speakerEl = byId('npc-dialogue-speaker');
    if (!textEl || !speakerEl) return;

    speakerEl.textContent = speaker === 'mc' ? 'Anda (MC)' : 'Kurator Hyrl';
    speakerEl.classList.toggle('is-mc', speaker === 'mc');
    museumCtrl?.setTalkingSpeaker(speaker);

    clearInterval(dialogueTimer);
    textEl.textContent = '';

    // Optional ultra-natural Neural TTS ONLY when genuine natural Indonesian voice is present
    const naturalVoice = pickNaturalIndonesianVoice();
    if (naturalVoice && state.sfxEnabled) {
      global.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(fullText);
      u.voice = naturalVoice;
      u.lang = naturalVoice.lang || 'id-ID';
      u.rate = 1.0;
      u.pitch = speaker === 'mc' ? 1.06 : 0.96;
      global.speechSynthesis.speak(u);
    }

    let i = 0;
    const finish = () => {
      clearInterval(dialogueTimer);
      textEl.textContent = fullText;
      museumCtrl?.setTalkingSpeaker('');
      onDone?.();
    };
    textEl.onclick = finish;

    dialogueTimer = setInterval(() => {
      i += 1;
      textEl.textContent = fullText.slice(0, i);
      if (!naturalVoice && i % 3 === 1 && /[a-zA-Z]/.test(fullText[i - 1] || '')) {
        playVoiceSyllable(speaker);
      }
      if (i >= fullText.length) finish();
    }, 20);
  }

  function openNpcDialogue(stepIdx = 0) {
    const box = byId('npc-dialogue-box');
    const choicesEl = byId('npc-dialogue-choices');
    if (!box || !choicesEl) {
      openStudioDrawer('wizard');
      return;
    }

    markStamp('desk');
    box.hidden = false;
    document.body.classList.add('is-dialogue-open');
    museumCtrl?.setDialogueMode(true, 'npc');

    const refTitles = getSelectedRefTitles();
    const refNote = refTitles.length ? ` Saya lihat Anda juga sudah menandai ${refTitles.length} karya referensi.` : '';

    if (stepIdx === 0) {
      choicesEl.innerHTML = '';
      typeDialogueText('npc', `Selamat datang di Meja Kurator Hyrl Desain!${refNote} Untuk proyek kali ini, layanan mana yang paling Anda butuhkan?`, () => {
        choicesEl.innerHTML = `
          <button type="button" class="btn btn-sm btn-primary" data-dlg-srv="Desain Konten Sosial Media">"Mau desain Konten Sosial Media (IG)"</button>
          <button type="button" class="btn btn-sm btn-outline" data-dlg-srv="Branding & Identitas">"Mau paket Branding & Identitas"</button>
          <button type="button" class="btn btn-sm btn-outline" data-dlg-srv="Paket Gabungan">"Paket Gabungan Sosmed + Branding"</button>`;
        choicesEl.querySelectorAll('[data-dlg-srv]').forEach((b) => b.addEventListener('click', () => {
          applyPresetBrief({ service: b.dataset.dlgSrv }, 1);
          playVoiceSyllable('mc');
          openNpcDialogue(1);
        }));
      });
    } else if (stepIdx === 1) {
      choicesEl.innerHTML = '';
      const industries = state.settings?.industries || Store.DEFAULT_SETTINGS.industries;
      const styles = state.settings?.visualStyles || Store.DEFAULT_SETTINGS.visualStyles;
      typeDialogueText('npc', `Siap! Untuk ${state.brief.service}, bidang usaha dan gaya visual seperti apa yang ingin ditonjolkan?`, () => {
        choicesEl.innerHTML = `
          <div class="dlg-inline-row">
            <select id="dlg-ind-sel" class="select-control" aria-label="Pilih bidang usaha">${industries.map((v) => `<option value="${esc(v)}" ${v === state.brief.industry ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
            <select id="dlg-sty-sel" class="select-control" aria-label="Pilih gaya visual">${styles.map((v) => `<option value="${esc(v)}" ${v === state.brief.style ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
            <button type="button" class="btn btn-sm btn-primary" id="dlg-step1-next">"Pakai pilihan ini &rarr;"</button>
          </div>`;
        byId('dlg-step1-next')?.addEventListener('click', () => {
          applyPresetBrief({
            industry: byId('dlg-ind-sel')?.value || state.brief.industry,
            style: byId('dlg-sty-sel')?.value || state.brief.style
          }, 2);
          playVoiceSyllable('mc');
          openNpcDialogue(2);
        });
      });
    } else if (stepIdx === 2) {
      choicesEl.innerHTML = '';
      typeDialogueText('npc', 'Baik, dicatat! Sekarang boleh sebutkan nama brand/acara Anda, tujuan desain, dan kesiapan bahannya?', () => {
        choicesEl.innerHTML = `
          <div class="dlg-inline-form">
            <input id="dlg-brand-in" class="input-control" type="text" placeholder="Nama Brand / Acara (cth: Kopi Daeng)" value="${esc(state.brief.brandName)}" />
            <input id="dlg-goal-in" class="input-control" type="text" placeholder="Tujuan (cth: Promo opening diskon 20%)" value="${esc(state.brief.goal)}" />
            <select id="dlg-asset-sel" class="select-control" aria-label="Kesiapan aset">
              <option value="Sudah ada foto produk">Sudah ada foto produk / materi</option>
              <option value="Sudah ada logo">Sudah ada logo &amp; foto</option>
              <option value="Belum ada, mulai dari nol">Belum ada, mulai dari nol</option>
            </select>
            <button type="button" class="btn btn-sm btn-primary" id="dlg-step2-next">"Lanjut ke estimasi &rarr;"</button>
          </div>`;
        byId('dlg-step2-next')?.addEventListener('click', () => {
          const brandName = byId('dlg-brand-in')?.value.trim() || '';
          const goal = byId('dlg-goal-in')?.value.trim() || '';
          if (!brandName || !goal) {
            showToast('Isi nama brand dan tujuan singkat terlebih dahulu.');
            return;
          }
          const assetVal = byId('dlg-asset-sel')?.value || 'Sudah ada foto produk';
          applyPresetBrief({ brandName, goal, assets: [assetVal] }, 3);
          playVoiceSyllable('mc');
          openNpcDialogue(3);
        });
      });
    } else if (stepIdx === 3) {
      choicesEl.innerHTML = '';
      const budgets = state.settings?.budgets || Store.DEFAULT_SETTINGS.budgets;
      const urgencies = state.settings?.urgencies || Store.DEFAULT_SETTINGS.urgencies;
      typeDialogueText('npc', `Oke untuk "${state.brief.brandName}"! Terakhir, kisaran budget, deadline, serta nama & kontak Anda supaya brief langsung siap kirim:`, () => {
        choicesEl.innerHTML = `
          <div class="dlg-inline-form">
            <select id="dlg-budget-sel" class="select-control" aria-label="Kisaran budget">${budgets.map((v) => `<option value="${esc(v)}" ${v === state.brief.budget ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
            <select id="dlg-urg-sel" class="select-control" aria-label="Urgensi deadline">${urgencies.map((v) => `<option value="${esc(v)}" ${v === state.brief.urgency ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
            <input id="dlg-cname-in" class="input-control" type="text" placeholder="Nama Anda" value="${esc(state.brief.clientName)}" />
            <input id="dlg-ccontact-in" class="input-control" type="text" placeholder="Nomor WA / Email aktif" value="${esc(state.brief.clientContact)}" />
            <button type="button" class="btn btn-sm btn-primary" id="dlg-step3-next">"Susun Brief Saya!"</button>
          </div>`;
        byId('dlg-step3-next')?.addEventListener('click', () => {
          const clientName = byId('dlg-cname-in')?.value.trim() || '';
          const clientContact = byId('dlg-ccontact-in')?.value.trim() || '';
          if (!clientName || !clientContact) {
            showToast('Isi nama dan kontak aktif Anda ya.');
            return;
          }
          applyPresetBrief({
            budget: byId('dlg-budget-sel')?.value || budgets[0],
            urgency: byId('dlg-urg-sel')?.value || urgencies[0],
            clientName,
            clientContact
          }, 4);
          playSfx('stamp');
          openNpcDialogue(4);
        });
      });
    } else {
      const { baseTurnaround } = calculateEstimation();
      const vipMsg = isVipUnlocked() ? ' Bonus prioritas #HYRL-VIP juga aktif!' : '';
      choicesEl.innerHTML = '';
      typeDialogueText('npc', `Beres! Tiket #${state.ticketCode} untuk "${state.brief.brandName}" sudah rapi (Estimasi ${baseTurnaround}).${vipMsg} Mau langsung kirim sekarang?`, () => {
        choicesEl.innerHTML = `
          <button type="button" class="btn btn-sm btn-primary" id="dlg-send-wa">Kirim ke WhatsApp</button>
          <button type="button" class="btn btn-sm btn-dark" id="dlg-send-email">Kirim via Email</button>
          <button type="button" class="btn btn-sm btn-outline" id="dlg-ticket-png">Unduh Tiket PNG</button>
          <button type="button" class="btn btn-sm btn-outline" id="dlg-open-sheet">Lihat Ringkasan / PDF</button>
          <button type="button" class="btn btn-sm btn-outline" id="dlg-finish-chat">Selesai &amp; Jalan Lagi</button>`;
        byId('dlg-send-wa')?.addEventListener('click', () => {
          const text = persistClientBrief('WhatsApp (Dialog NPC)');
          global.open(`https://wa.me/6285398700993?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
        });
        byId('dlg-send-email')?.addEventListener('click', () => {
          const text = persistClientBrief('Email (Dialog NPC)');
          global.location.href = `mailto:mhmmdchairil06@gmail.com?subject=${encodeURIComponent(`Brief Desain - ${state.brief.brandName}`)}&body=${encodeURIComponent(text)}`;
        });
        byId('dlg-ticket-png')?.addEventListener('click', downloadExhibitionTicketPng);
        byId('dlg-open-sheet')?.addEventListener('click', () => {
          closeNpcDialogue();
          openStudioDrawer('wizard');
        });
        byId('dlg-finish-chat')?.addEventListener('click', closeNpcDialogue);
      });
    }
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
    museumCtrl?.refreshExhibits();
    museumCtrl?.refreshReferences(state.selectedRefs);
  }

  document.addEventListener('DOMContentLoaded', () => {
    hydrateFromStore();
    initCatalogFilters();
    initWizardControls();
    initPricingAndAssistant();
    initDialogs();
    initMuseumShell();

    document.querySelectorAll('[data-judge-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = JUDGE_PRESETS[btn.dataset.judgePreset];
        if (!preset) return;
        applyPresetBrief(preset, 4);
        showToast('Contoh brief terisi otomatis. Siap kirim ke WhatsApp atau PDF!');
      });
    });

    byId('dlg-close-btn')?.addEventListener('click', closeNpcDialogue);
    byId('dlg-switch-editor-btn')?.addEventListener('click', () => {
      closeNpcDialogue();
      openStudioDrawer('wizard');
    });

    global.HyrlPublic = {
      attachReferenceById: (id) => {
        if (!isReferenced(id)) toggleReference(id);
        else showToast('Karya ini sudah ada di daftar referensi Anda.');
      },
      applyPresetBrief,
      openStudioDrawer,
      openNpcDialogue,
      downloadExhibitionTicketPng,
      captureMuseumPhoto,
      getAudioState: () => ({ running: Boolean(ambientTimer), ctxState: audioCtx?.state || 'none', sfxEnabled: state.sfxEnabled }),
      setViewMode,
      getCatalog: () => state.catalog,
      getMuseum: () => museumCtrl
    };

    global.addEventListener('storage', hydrateFromStore);
  });
})(window);
