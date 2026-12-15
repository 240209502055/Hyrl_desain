(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    CATALOG: 'hyrl_catalog_v2',
    BLOG: 'hyrl_blog_v1',
    SETTINGS: 'hyrl_settings_v1',
    BRIEFS: 'hyrl_client_briefs_v1',
    ADMIN_SESSION: 'hyrl_admin_session_v1'
  };

  /**
   * Preset inline SVG artwork library so every catalog card stays crisp offline
   * and zero external image requests fail in file:// or offline environments.
   */
  const SVG_PRESETS = {
    'kopi-daeng': {
      label: 'Feed IG Kedai Kopi (Warm Editorial)',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau desain feed Instagram Kopi Daeng">
        <rect width="400" height="300" fill="#D3BBA3"/>
        <rect x="24" y="22" width="168" height="256" rx="12" fill="#F7F3EE" stroke="#0F1B36" stroke-width="2"/>
        <rect x="38" y="36" width="140" height="118" rx="8" fill="#0F1B36"/>
        <circle cx="108" cy="86" r="34" fill="#D87355"/>
        <path d="M90 86 C90 70, 126 70, 126 86 C126 108, 90 108, 90 86 Z" fill="#F7F3EE" opacity="0.9"/>
        <line x1="108" y1="62" x2="108" y2="110" stroke="#0F1B36" stroke-width="2.5"/>
        <rect x="38" y="166" width="84" height="12" rx="3" fill="#0F1B36"/>
        <rect x="38" y="186" width="132" height="8" rx="2" fill="#3A4660" opacity="0.65"/>
        <rect x="38" y="200" width="110" height="8" rx="2" fill="#3A4660" opacity="0.45"/>
        <rect x="38" y="226" width="76" height="28" rx="6" fill="#D87355"/>
        <text x="76" y="244" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">ROAST BARU</text>
        <rect x="208" y="22" width="168" height="120" rx="12" fill="#8B865C" stroke="#0F1B36" stroke-width="2"/>
        <text x="224" y="54" font-family="Georgia, serif" font-size="17" font-weight="700" fill="#0F1B36">Toraja Sapan</text>
        <text x="224" y="76" font-family="sans-serif" font-size="11" fill="#0F1B36">Carousel Edukasi 4:5</text>
        <rect x="224" y="96" width="128" height="26" rx="6" fill="#F7F3EE"/>
        <text x="288" y="113" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">Notas Cokelat &amp; Karamel</text>
        <rect x="208" y="158" width="168" height="120" rx="12" fill="#F7F3EE" stroke="#0F1B36" stroke-width="2"/>
        <rect x="224" y="176" width="60" height="84" rx="8" fill="#D87355"/>
        <rect x="296" y="176" width="64" height="22" rx="4" fill="#0F1B36"/>
        <rect x="296" y="208" width="64" height="10" rx="3" fill="#8B865C"/>
        <rect x="296" y="226" width="50" height="10" rx="3" fill="#D3BBA3"/>
        <rect x="296" y="246" width="64" height="14" rx="4" fill="#0F1B36"/>
      </svg>`
    },
    'tenun-sulawesi': {
      label: 'Brand Identity Fashion Lokal (Elegan)',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau identitas merek Sutra dan Tenun Makassar">
        <rect width="400" height="300" fill="#0F1B36"/>
        <rect x="24" y="24" width="212" height="252" rx="12" fill="#F7F3EE"/>
        <rect x="44" y="44" width="172" height="120" rx="8" fill="#D3BBA3"/>
        <polygon points="130,62 164,104 130,146 96,104" fill="none" stroke="#0F1B36" stroke-width="3"/>
        <polygon points="130,78 150,104 130,130 110,104" fill="#D87355"/>
        <text x="130" y="196" font-family="Georgia, serif" font-size="20" font-weight="700" fill="#0F1B36" text-anchor="middle">ATELIER LIPA</text>
        <text x="130" y="218" font-family="sans-serif" font-size="11" fill="#3A4660" text-anchor="middle">Brand Kit · Hangtag · Kemasan</text>
        <rect x="64" y="236" width="132" height="20" rx="4" fill="#0F1B36"/>
        <rect x="252" y="24" width="124" height="118" rx="12" fill="#8B865C"/>
        <circle cx="286" cy="64" r="18" fill="#F7F3EE"/>
        <circle cx="330" cy="64" r="18" fill="#D87355"/>
        <text x="270" y="114" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36">Palet &amp; Motif</text>
        <rect x="252" y="158" width="124" height="118" rx="12" fill="#D87355"/>
        <rect x="272" y="178" width="84" height="52" rx="6" fill="#F7F3EE"/>
        <text x="314" y="209" font-family="Georgia, serif" font-size="14" font-weight="700" fill="#0F1B36" text-anchor="middle">Aa Bb</text>
        <text x="314" y="254" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">Panduan Tipografi</text>
      </svg>`
    },
    'kasir-laju': {
      label: 'Carousel Edukasi Startup (Bold)',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau desain carousel startup LajuPOS">
        <rect width="400" height="300" fill="#8B865C"/>
        <rect x="22" y="34" width="112" height="232" rx="10" fill="#F7F3EE" stroke="#0F1B36" stroke-width="2"/>
        <rect x="34" y="48" width="52" height="18" rx="4" fill="#D87355"/>
        <text x="60" y="61" font-family="sans-serif" font-size="10" font-weight="700" fill="#0F1B36" text-anchor="middle">SLIDE 01</text>
        <rect x="34" y="80" width="88" height="14" rx="3" fill="#0F1B36"/>
        <rect x="34" y="102" width="70" height="14" rx="3" fill="#0F1B36"/>
        <rect x="34" y="132" width="88" height="72" rx="8" fill="#D3BBA3"/>
        <rect x="44" y="168" width="16" height="26" rx="2" fill="#0F1B36"/>
        <rect x="68" y="152" width="16" height="42" rx="2" fill="#D87355"/>
        <rect x="92" y="142" width="16" height="52" rx="2" fill="#0F1B36"/>
        <rect x="34" y="220" width="88" height="26" rx="6" fill="#0F1B36"/>
        <rect x="144" y="34" width="112" height="232" rx="10" fill="#0F1B36" stroke="#F7F3EE" stroke-width="2"/>
        <rect x="156" y="48" width="52" height="18" rx="4" fill="#8B865C"/>
        <text x="182" y="61" font-family="sans-serif" font-size="10" font-weight="700" fill="#0F1B36" text-anchor="middle">SLIDE 02</text>
        <rect x="156" y="82" width="88" height="12" rx="3" fill="#F7F3EE"/>
        <rect x="156" y="102" width="64" height="12" rx="3" fill="#D3BBA3"/>
        <rect x="156" y="132" width="88" height="44" rx="6" fill="#D87355"/>
        <rect x="156" y="186" width="88" height="44" rx="6" fill="#3A4660"/>
        <rect x="266" y="34" width="112" height="232" rx="10" fill="#F7F3EE" stroke="#0F1B36" stroke-width="2"/>
        <rect x="278" y="48" width="52" height="18" rx="4" fill="#D3BBA3"/>
        <text x="304" y="61" font-family="sans-serif" font-size="10" font-weight="700" fill="#0F1B36" text-anchor="middle">SLIDE 03</text>
        <circle cx="322" cy="140" r="36" fill="#D87355"/>
        <path d="M308 140 L318 150 L338 128" fill="none" stroke="#0F1B36" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="278" y="206" width="88" height="36" rx="6" fill="#0F1B36"/>
      </svg>`
    },
    'festival-losari': {
      label: 'Poster & Story Event Organizer (Playful)',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau poster dan story Losari Indie Fest">
        <rect width="400" height="300" fill="#F7F3EE"/>
        <rect x="24" y="20" width="186" height="260" rx="12" fill="#D87355" stroke="#0F1B36" stroke-width="2.5"/>
        <circle cx="117" cy="112" r="56" fill="#0F1B36"/>
        <circle cx="117" cy="112" r="28" fill="#D3BBA3"/>
        <text x="117" y="198" font-family="Georgia, serif" font-size="20" font-weight="700" fill="#0F1B36" text-anchor="middle">LOSARI FEST</text>
        <rect x="44" y="216" width="146" height="24" rx="6" fill="#F7F3EE"/>
        <text x="117" y="232" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">ANJUNGAN · 18–20 MEI</text>
        <rect x="228" y="20" width="148" height="260" rx="16" fill="#0F1B36"/>
        <rect x="244" y="38" width="116" height="16" rx="4" fill="#8B865C"/>
        <text x="302" y="50" font-family="sans-serif" font-size="9" font-weight="700" fill="#0F1B36" text-anchor="middle">STORY ADS 9:16</text>
        <rect x="244" y="70" width="116" height="90" rx="8" fill="#D3BBA3"/>
        <polygon points="264,142 302,88 340,142" fill="#D87355"/>
        <rect x="244" y="176" width="116" height="14" rx="3" fill="#F7F3EE"/>
        <rect x="244" y="198" width="88" height="10" rx="3" fill="#D3BBA3"/>
        <rect x="244" y="230" width="116" height="30" rx="8" fill="#D87355"/>
        <text x="302" y="249" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">PESAN TIKET</text>
      </svg>`
    },
    'mentor-raka': {
      label: 'Kit Personal Brand Minimalis',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau kit personal branding Raka Pratama">
        <rect width="400" height="300" fill="#D3BBA3"/>
        <rect x="28" y="28" width="344" height="112" rx="12" fill="#F7F3EE" stroke="#0F1B36" stroke-width="2"/>
        <circle cx="82" cy="84" r="32" fill="#0F1B36"/>
        <text x="82" y="91" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#F7F3EE" text-anchor="middle">RP</text>
        <text x="134" y="74" font-family="Georgia, serif" font-size="18" font-weight="700" fill="#0F1B36">Raka Pratama</text>
        <text x="134" y="96" font-family="sans-serif" font-size="12" fill="#3A4660">Monogram · LinkedIn Banner · Template Kutipan</text>
        <rect x="28" y="156" width="164" height="116" rx="12" fill="#0F1B36"/>
        <rect x="46" y="176" width="48" height="6" rx="2" fill="#D87355"/>
        <rect x="46" y="196" width="124" height="12" rx="3" fill="#F7F3EE"/>
        <rect x="46" y="216" width="100" height="12" rx="3" fill="#F7F3EE"/>
        <rect x="46" y="238" width="70" height="10" rx="3" fill="#D3BBA3"/>
        <rect x="208" y="156" width="164" height="116" rx="12" fill="#8B865C" stroke="#0F1B36" stroke-width="2"/>
        <rect x="226" y="176" width="128" height="50" rx="6" fill="#F7F3EE"/>
        <text x="290" y="206" font-family="Georgia, serif" font-size="14" font-weight="700" fill="#0F1B36" text-anchor="middle">Grid Konten</text>
        <rect x="226" y="236" width="128" height="18" rx="4" fill="#0F1B36"/>
      </svg>`
    },
    'dapur-karebosi': {
      label: 'Kampanye Promo Kuliner & Hampers',
      svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pratinjau kampanye promo Dapur Karebosi">
        <rect width="400" height="300" fill="#F7F3EE"/>
        <rect x="24" y="24" width="352" height="252" rx="14" fill="#8B865C" stroke="#0F1B36" stroke-width="2"/>
        <path d="M54 252 L54 116 C54 66, 174 66, 174 116 L174 252 Z" fill="#F7F3EE"/>
        <circle cx="114" cy="144" r="34" fill="#D87355"/>
        <rect x="78" y="194" width="72" height="14" rx="3" fill="#0F1B36"/>
        <rect x="88" y="216" width="52" height="10" rx="2" fill="#3A4660"/>
        <rect x="202" y="48" width="148" height="204" rx="10" fill="#0F1B36"/>
        <rect x="220" y="68" width="112" height="26" rx="6" fill="#D87355"/>
        <text x="276" y="85" font-family="sans-serif" font-size="11" font-weight="700" fill="#0F1B36" text-anchor="middle">PAKET HAMPERS</text>
        <rect x="220" y="110" width="112" height="58" rx="6" fill="#D3BBA3"/>
        <text x="276" y="144" font-family="Georgia, serif" font-size="16" font-weight="700" fill="#0F1B36" text-anchor="middle">Dapur Karebosi</text>
        <rect x="220" y="184" width="112" height="10" rx="3" fill="#F7F3EE"/>
        <rect x="220" y="202" width="84" height="10" rx="3" fill="#D3BBA3"/>
        <rect x="220" y="222" width="112" height="14" rx="4" fill="#8B865C"/>
      </svg>`
    }
  };

  const DEFAULT_CATALOG = [
    {
      id: 'cat-ybm-jumat-berkah',
      title: 'YBM BRILiaN Makassar · Feed Jum\'at Berkah',
      category: 'Konten Sosial Media',
      industry: 'Lembaga & Komunitas',
      style: 'Bold & Kekinian',
      turnaround: '2–3 hari kerja',
      deliverables: 'Feed IG 4:5, Mockup QRIS & Informasi Rekening Donasi',
      summary: 'Desain kampanye sedekah mingguan dengan fokus pada keterbacaan QRIS dan nomor rekening agar donatur langsung bertindak.',
      presetKey: 'kopi-daeng',
      imageUrl: './assets/karya-1.jpg'
    },
    {
      id: 'cat-ybm-milad-bsi',
      title: 'YBM BRILiaN Makassar · Ucapan Milad BSI Maslahat',
      category: 'Konten Sosial Media',
      industry: 'Lembaga & Komunitas',
      style: 'Elegan',
      turnaround: '2–3 hari kerja',
      deliverables: 'Story & Reels Cover 9:16, Tipografi 3D Panggung Ucapan',
      summary: 'Poster ucapan hari jadi lembaga mitra dengan komposisi podium 3D dan hierarki tipografi yang tegas.',
      presetKey: 'tenun-sulawesi',
      imageUrl: './assets/karya-2.jpg'
    },
    {
      id: 'cat-ybm-muharram',
      title: 'YBM BRILiaN Makassar · Semarak Muharram',
      category: 'Konten Sosial Media',
      industry: 'Lembaga & Komunitas',
      style: 'Hangat & Estetik',
      turnaround: '2–3 hari kerja',
      deliverables: 'Feed Kampanye 4:5, Olah Foto Talent & Frame QRIS',
      summary: 'Konten ajakan berbagi bersama yatim dengan kombinasi foto humanis dan ajakan pindai QRIS yang jelas.',
      presetKey: 'kopi-daeng',
      imageUrl: './assets/karya-3.jpg'
    },
    {
      id: 'cat-ybm-hari-anak',
      title: 'YBM BRILiaN Makassar · Hari Anak Nasional',
      category: 'Konten Sosial Media',
      industry: 'Lembaga & Komunitas',
      style: 'Playful',
      turnaround: '2–3 hari kerja',
      deliverables: 'Feed Ilustrasi Editorial 4:5, Branding Tas & Footer Kontak',
      summary: 'Desain peringatan Hari Anak Nasional bergaya ilustrasi ramah keluarga yang tetap selaras dengan identitas warna lembaga.',
      presetKey: 'festival-losari',
      imageUrl: './assets/karya-4.jpg'
    },
    {
      id: 'cat-seminar-jtik',
      title: 'Seminar Praktik Industri JTIK · Key Visual',
      category: 'Promo & Event',
      industry: 'Event Organizer',
      style: 'Elegan',
      turnaround: '2–3 hari kerja',
      deliverables: 'Poster Acara 9:16, Tata Letak Pembicara & Peserta Seminar',
      summary: 'Visual pengumuman seminar akademik bertema panggung tirai merah dan bingkai emas agar nama dosen serta peserta tampil rapi.',
      presetKey: 'festival-losari',
      imageUrl: './assets/karya-5.jpg'
    },
    {
      id: 'cat-ybm-samalona',
      title: 'YBM BRILiaN Makassar · Dokumentasi Jelajah Samalona',
      category: 'Konten Sosial Media',
      industry: 'Lembaga & Komunitas',
      style: 'Hangat & Estetik',
      turnaround: '2–3 hari kerja',
      deliverables: 'Template Dokumentasi Kegiatan 4:5 & Frame Foto Lapangan',
      summary: 'Desain laporan visual kegiatan sosial di Pulau Samalona yang memadukan foto suasana latar dengan potret penyerahan bantuan.',
      presetKey: 'dapur-karebosi',
      imageUrl: './assets/karya-6.jpg'
    },
    {
      id: 'cat-kolase-jtik-ybm',
      title: 'Kolase Praktik Industri · JTIK × YBM BRILiaN',
      category: 'Branding',
      industry: 'Personal Brand',
      style: 'Bold & Kekinian',
      turnaround: '7–14 hari kerja',
      deliverables: 'Poster Kolase Dokumentasi, Siluet Double-Exposure & Co-Branding',
      summary: 'Karya visual dokumentasi perjalanan praktik industri yang menyatukan berbagai momen kegiatan dalam komposisi double-exposure.',
      presetKey: 'kasir-laju',
      imageUrl: './assets/karya-7.jpg'
    },
    {
      id: 'cat-wisuda-reski',
      title: 'Ucapan Wisuda · Ilustrasi Reski Ramadani, Amd.Farm',
      category: 'Promo & Event',
      industry: 'Personal Brand',
      style: 'Hangat & Estetik',
      turnaround: '2–3 hari kerja',
      deliverables: 'Poster Ucapan Personal 3:4, Ilustrasi Karakter & Bingkai Klasik',
      summary: 'Kartu ucapan kelulusan bergaya ilustrasi hangat dengan sentuhan tekstur kertas dan tipografi kaligrafi.',
      presetKey: 'mentor-raka',
      imageUrl: './assets/karya-8.jpg'
    },
    {
      id: 'cat-wisuda-achmad',
      title: 'Ucapan Wisuda · Sketsa Achmad Chaerul, S.Pd',
      category: 'Branding',
      industry: 'Personal Brand',
      style: 'Minimalis',
      turnaround: '2–3 hari kerja',
      deliverables: 'Poster Ucapan Personal 3:4, Potret Sketsa Pensil & Latar Gradien',
      summary: 'Desain apresiasi kelulusan sarjana pendidikan bergaya potret sketsa formal dengan warna latar kontras.',
      presetKey: 'mentor-raka',
      imageUrl: './assets/karya-9.jpg'
    }
  ];

  const DEFAULT_BLOG = [
    {
      id: 'blog-foto-produk',
      title: 'Checklist Foto Produk UMKM Sebelum Masuk Desain Feed',
      category: 'Tips Konten',
      date: '2026-11-28',
      excerpt: 'Foto dengan cahaya jendela yang rata dan latar polos membuat proses layout konten jauh lebih cepat dan hasilnya tajam.',
      content: 'Banyak pelaku UMKM menunda jadwal tayang Instagram karena merasa butuh kamera mahal. Padahal untuk kebutuhan feed 4:5, foto dari ponsel di dekat jendela pada pagi hari sudah sangat cukup asalkan fokus tajam dan produk tidak terpotong di tepi bingkai.\n\nSebelum mengirim aset ke Hyrl Desain, siapkan 3 sudut utama: tampak depan sejajar mata, sudut 45 derajat, dan foto detail tekstur. Jika ada promo harga, pisahkan foto bersih tanpa stiker teks agar desainer leluasa menata tipografi yang nyaman dibaca.'
    },
    {
      id: 'blog-sosmed-vs-branding',
      title: 'Kapan Bisnis Butuh Desain Sosmed Saja vs Paket Branding?',
      category: 'Panduan Order',
      date: '2026-12-04',
      excerpt: 'Kenali perbedaan kebutuhan agar anggaran promosi tepat sasaran dan waktu pengerjaan tidak molor.',
      content: 'Jika usaha Anda sudah memiliki logo yang jelas dan hanya ingin segera rutin berjualan di Instagram atau iklan Story, layanan Desain Konten Sosial Media (estimasi 2–3 hari kerja) adalah pilihan paling taktis.\n\nSebaliknya, apabila usaha baru merilis merek, berganti nama, atau ingin kemasan dan seluruh kanal komunikasi seragam dari nol, mulailah dengan Paket Branding (7–14 hari kerja). Dengan fondasi warna dan huruf yang matang, desain konten bulanan berikutnya akan jauh lebih hemat waktu.'
    },
    {
      id: 'blog-brief-cepat',
      title: 'Cara Menulis Brief Desain 2 Menit Tanpa Chat Panjang',
      category: 'Di Balik Studio',
      date: '2026-12-10',
      excerpt: 'Tiga informasi inti yang langsung membantu desainer menangkap arah visual bisnis Anda sejak pesan pertama.',
      content: 'Chat bolak-balik biasanya terjadi bukan karena desainnya rumit, melainkan karena referensi visual dan kesiapan teks belum disebut di awal. Cukup tentukan 1–3 contoh karya yang Anda sukai, jelaskan tujuan utamanya (promo diskon, peluncuran menu, atau edukasi produk), dan tandai aset apa saja yang sudah siap.\n\nLewat generator brief di halaman ini, seluruh poin tersebut langsung tersusun rapi beserta estimasi hari kerja sehingga diskusi awal bisa langsung fokus pada eksekusi.'
    }
  ];

  const DEFAULT_SETTINGS = {
    availabilityText: 'Slot Tersedia · Makassar & Remote',
    logoData: '',
    visualStyles: ['Minimalis', 'Hangat & Estetik', 'Bold & Kekinian', 'Elegan', 'Playful'],
    deliverableFormats: ['Feed IG 4:5', 'Carousel Edukasi', 'Story / Ads 9:16', 'Logo & Brand Kit', 'Poster Event'],
    industries: ['UMKM F&B', 'Fashion Lokal', 'Startup', 'Event Organizer', 'Personal Brand'],
    budgets: ['< Rp500.000', 'Rp500.000 – Rp1.500.000', '> Rp1.500.000'],
    urgencies: ['Santai (Fleksibel)', 'Standar (Sesuai Estimasi)', 'Prioritas (Mendesak)']
  };

  const DEMO_TESTIMONIALS = [
    {
      id: 'demo-1',
      name: 'Nadia Kusuma',
      role: 'Founder Kedai Kopi Lokal (Simulasi UMKM F&B)',
      quote: 'Ringkasan brief membantu kami merapikan kebutuhan foto menu dan promo mingguan sebelum chat dimulai, sehingga diskusi revisi jauh lebih singkat.'
    },
    {
      id: 'demo-2',
      name: 'Farhan Syahputra',
      role: 'Owner Brand Fashion Lokal (Simulasi Fashion)',
      quote: 'Fitur pilih referensi dari katalog sangat memudahkan tim kami menyamakan selera warna dan gaya tipografi dengan desainer sejak awal.'
    },
    {
      id: 'demo-3',
      name: 'Dita Anggraini',
      role: 'Koordinator Event Organizer (Simulasi EO Makassar)',
      quote: 'Estimasi waktu pengerjaan langsung terlihat di awal sesuai kelengkapan aset, jadi jadwal rilis poster dan Story Ads acara lebih terjaga.'
    }
  ];

  function clone(data) {
    return JSON.parse(JSON.stringify(data));
  }

  function safeRead(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return clone(fallback);
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : clone(fallback);
    } catch (err) {
      return clone(fallback);
    }
  }

  function safeWrite(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function ensureSeeded() {
    if (!global.localStorage.getItem(STORAGE_KEYS.CATALOG)) {
      safeWrite(STORAGE_KEYS.CATALOG, DEFAULT_CATALOG);
    }
    if (!global.localStorage.getItem(STORAGE_KEYS.BLOG)) {
      safeWrite(STORAGE_KEYS.BLOG, DEFAULT_BLOG);
    }
    if (!global.localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      safeWrite(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    }
    if (!global.localStorage.getItem(STORAGE_KEYS.BRIEFS)) {
      safeWrite(STORAGE_KEYS.BRIEFS, []);
    }
  }

  function getCatalog() {
    ensureSeeded();
    return safeRead(STORAGE_KEYS.CATALOG, DEFAULT_CATALOG);
  }

  function saveCatalog(items) {
    return safeWrite(STORAGE_KEYS.CATALOG, items);
  }

  function getBlog() {
    ensureSeeded();
    return safeRead(STORAGE_KEYS.BLOG, DEFAULT_BLOG);
  }

  function saveBlog(posts) {
    return safeWrite(STORAGE_KEYS.BLOG, posts);
  }

  function getSettings() {
    ensureSeeded();
    const stored = safeRead(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    return Object.assign({}, clone(DEFAULT_SETTINGS), stored);
  }

  function saveSettings(settings) {
    return safeWrite(STORAGE_KEYS.SETTINGS, settings);
  }

  function getBriefs() {
    ensureSeeded();
    return safeRead(STORAGE_KEYS.BRIEFS, []);
  }

  function saveBriefs(briefs) {
    return safeWrite(STORAGE_KEYS.BRIEFS, briefs);
  }

  function addBrief(brief) {
    const current = getBriefs();
    current.unshift(brief);
    return saveBriefs(current);
  }

  function resetDemoData() {
    safeWrite(STORAGE_KEYS.CATALOG, DEFAULT_CATALOG);
    safeWrite(STORAGE_KEYS.BLOG, DEFAULT_BLOG);
    safeWrite(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    safeWrite(STORAGE_KEYS.BRIEFS, []);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeImageSource(src) {
    const val = String(src || '').trim();
    if (!val) return false;
    if (/^https?:\/\//i.test(val)) return true;
    if (/^\.?\/?[a-zA-Z0-9_\-./]+\.(png|jpe?g|webp|gif)$/i.test(val)) return true;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) return true;
    return false;
  }

  function getArtworkMarkup(item) {
    const customSrc = (item && (item.imageData || item.imageUrl)) || '';
    if (isSafeImageSource(customSrc)) {
      const safeUrl = escapeHtml(customSrc.trim());
      const safeAlt = escapeHtml((item && item.title) || 'Karya Hyrl Desain');
      return `<img src="${safeUrl}" alt="${safeAlt}" loading="lazy" />`;
    }
    const preset = SVG_PRESETS[item && item.presetKey] || SVG_PRESETS['kopi-daeng'];
    return preset.svg;
  }

  function applyBrandLogo() {
    const settings = getSettings();
    const customLogo = settings && settings.logoData;
    const src = isSafeImageSource(customLogo) ? customLogo.trim() : './assets/logo.jpg';
    document.querySelectorAll('.brand-logo').forEach((img) => {
      img.src = src;
    });
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) {
      favicon.href = src;
    }
    return src;
  }

  global.HyrlStore = {
    STORAGE_KEYS,
    SVG_PRESETS,
    DEMO_TESTIMONIALS,
    DEFAULT_SETTINGS,
    getCatalog,
    saveCatalog,
    getBlog,
    saveBlog,
    getSettings,
    saveSettings,
    getBriefs,
    saveBriefs,
    addBrief,
    resetDemoData,
    escapeHtml,
    isSafeImageSource,
    getArtworkMarkup,
    applyBrandLogo
  };
})(window);
