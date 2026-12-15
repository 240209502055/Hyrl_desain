(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;
  const { byId, isSafeImageSource } = Store;

  const CDN_THREE = 'https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.min.js';

  const ROOM_BOUNDS = { minX: -12.1, maxX: 12.1, minZ: -16.8, maxZ: 15.2 };

  // Architectural obstacle AABBs for clean wall & exhibition monolith collision
  const COLLIDERS = [
    { minX: -6.1, maxX: -3.5, minZ: 2.3, maxZ: 4.1 },    // Left-Front Exhibition Monolith
    { minX: 3.5, maxX: 6.1, minZ: 2.3, maxZ: 4.1 },      // Right-Front Exhibition Monolith
    { minX: -6.1, maxX: -3.5, minZ: -5.4, maxZ: -3.6 },  // Left-Mid Exhibition Monolith
    { minX: 3.5, maxX: 6.1, minZ: -5.4, maxZ: -3.6 },    // Right-Mid Exhibition Monolith
    { minX: -1.45, maxX: 1.45, minZ: 5.2, maxZ: 7.4 },   // Center lobby totem pedestal
    { minX: -4.1, maxX: -2.5, minZ: 7.8, maxZ: 9.0 },   // Bingkai Tamu easel stand
    { minX: 2.5, maxX: 4.1, minZ: 7.8, maxZ: 9.0 },     // Makeover Before/After stand
    { minX: -2.4, maxX: 2.4, minZ: -15.4, maxZ: -13.1 }, // Curator consultation desk
    { minX: -1.6, maxX: 1.6, minZ: -1.2, maxZ: 0.1 }     // Center gallery viewing bench
  ];

  const ZONES = {
    lobi: { label: 'Lobi Utama', x: 0, z: 11.2, yaw: 0 },
    sosmed: { label: 'Galeri Sosial Media', x: -7.8, z: 6.0, yaw: 0.35 },
    branding: { label: 'Galeri Branding & Event', x: 7.8, z: 6.0, yaw: -0.35 },
    konsultasi: { label: 'Meja Kurator & Brief', x: 0, z: -10.8, yaw: 0 }
  };

  function makeFloorTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#EFE8DF';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(139, 134, 92, 0.22)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(211, 187, 163, 0.28)';
    ctx.fillRect(4, 4, 120, 120);
    ctx.fillRect(260, 260, 120, 120);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 12);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeLabelTexture(THREE, title, badgeText) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0F1B36';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#D3BBA3';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 140);
    ctx.fillStyle = '#D87355';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(String(badgeText || 'KARYA STUDIO').toUpperCase().slice(0, 34), 28, 48);
    ctx.fillStyle = '#F7F3EE';
    ctx.font = 'bold 28px Georgia, serif';
    const cleanTitle = String(title || 'Portofolio').slice(0, 32);
    ctx.fillText(cleanTitle, 28, 106);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeArtworkTexture(THREE, item, onImageReady) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F7F3EE';
    ctx.fillRect(0, 0, 512, 640);
    ctx.fillStyle = '#D3BBA3';
    ctx.fillRect(28, 28, 456, 584);
    ctx.fillStyle = '#0F1B36';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.title || 'Hyrl Desain').slice(0, 22), 256, 315);

    const placeholderTex = new THREE.CanvasTexture(c);
    placeholderTex.colorSpace = THREE.SRGBColorSpace;

    const rawSrc = (item.imageData || item.imageUrl || '').trim();
    const isFileMode = global.location && global.location.protocol === 'file:';
    const src = (isFileMode && global.HYRL_MUSEUM_THUMBS && global.HYRL_MUSEUM_THUMBS[rawSrc])
      ? global.HYRL_MUSEUM_THUMBS[rawSrc]
      : rawSrc;

    if (src && isSafeImageSource(src)) {
      const img = new Image();
      if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const imgTex = new THREE.Texture(img);
          imgTex.colorSpace = THREE.SRGBColorSpace;
          imgTex.minFilter = THREE.LinearFilter;
          imgTex.magFilter = THREE.LinearFilter;
          imgTex.generateMipmaps = false;
          imgTex.needsUpdate = true;
          onImageReady?.(imgTex, img.naturalWidth / img.naturalHeight);
        }
      };
      img.src = src;
    }
    return placeholderTex;
  }

  function computeHangSlots(catalog) {
    // Open-atrium hero monoliths (facing south toward spawn) + West/East/North gallery walls
    const sosmedSlots = [
      { x: -4.8, z: 3.68, ry: 0.28, standOffset: [0.65, 2.3] },   // Left-Front hero facing visitor!
      { x: -4.8, z: -4.02, ry: 0.22, standOffset: [0.5, 2.3] },   // Left-Mid facing visitor!
      { x: -12.32, z: 6.5, ry: Math.PI / 2, standOffset: [2.2, 0] },
      { x: -12.32, z: 1.5, ry: Math.PI / 2, standOffset: [2.2, 0] },
      { x: -12.32, z: -3.5, ry: Math.PI / 2, standOffset: [2.2, 0] },
      { x: -12.32, z: -8.5, ry: Math.PI / 2, standOffset: [2.2, 0] }
    ];
    const brandingSlots = [
      { x: 4.8, z: 3.68, ry: -0.28, standOffset: [-0.65, 2.3] },  // Right-Front hero facing visitor!
      { x: 4.8, z: -4.02, ry: -0.22, standOffset: [-0.5, 2.3] },  // Right-Mid facing visitor!
      { x: 12.32, z: 6.5, ry: -Math.PI / 2, standOffset: [-2.2, 0] },
      { x: 12.32, z: 1.5, ry: -Math.PI / 2, standOffset: [-2.2, 0] },
      { x: 12.32, z: -3.5, ry: -Math.PI / 2, standOffset: [-2.2, 0] },
      { x: 12.32, z: -8.5, ry: -Math.PI / 2, standOffset: [-2.2, 0] }
    ];
    const backWallSlots = [
      { x: -7.5, z: -17.2, ry: 0, standOffset: [0, 2.3] },
      { x: 7.5, z: -17.2, ry: 0, standOffset: [0, 2.3] },
      { x: -4.8, z: 2.72, ry: Math.PI + 0.28, standOffset: [-0.65, -2.3] },
      { x: 4.8, z: 2.72, ry: Math.PI - 0.28, standOffset: [0.65, -2.3] }
    ];

    let sIdx = 0;
    let bIdx = 0;
    let wIdx = 0;
    return catalog.map((item) => {
      let slot;
      if (item.category === 'Konten Sosial Media' && sIdx < sosmedSlots.length) {
        slot = sosmedSlots[sIdx++];
      } else if (bIdx < brandingSlots.length) {
        slot = brandingSlots[bIdx++];
      } else if (wIdx < backWallSlots.length) {
        slot = backWallSlots[wIdx++];
      } else {
        slot = { x: -10 + (sIdx++ % 5) * 5, z: -17.2, ry: 0, standOffset: [0, 2.3] };
      }
      return { item, slot };
    });
  }

  function resolveCollision(nx, nz, radius) {
    let x = Math.max(ROOM_BOUNDS.minX + radius, Math.min(ROOM_BOUNDS.maxX - radius, nx));
    let z = Math.max(ROOM_BOUNDS.minZ + radius, Math.min(ROOM_BOUNDS.maxZ - radius, nz));
    for (const box of COLLIDERS) {
      const cx = Math.max(box.minX, Math.min(box.maxX, x));
      const cz = Math.max(box.minZ, Math.min(box.maxZ, z));
      const dx = x - cx;
      const dz = z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const push = radius - dist;
        if (distSq === 0) {
          z = box.maxZ + radius;
        } else {
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        }
      }
    }
    return { x, z };
  }

  async function initMuseumWorld(callbacks) {
    const canvas = byId('museum-world-canvas');
    const minimap = byId('museum-minimap');
    const stageEl = byId('museum-stage');
    if (!canvas) return null;

    let THREE = null;
    let renderer = null;
    try {
      THREE = await import(CDN_THREE);
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
      renderer = null;
    }

    if (!THREE || !renderer) {
      stageEl?.classList.add('is-fallback-mode');
      callbacks?.onFallbackRequired?.();
      return null;
    }

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xEFE7DC);
    scene.fog = new THREE.Fog(0xEFE7DC, 24, 52);

    const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 90);

    const resize = () => {
      const w = stageEl?.clientWidth || global.innerWidth;
      const h = stageEl?.clientHeight || global.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    global.addEventListener('resize', resize, { passive: true });

    // Museum Lighting: Warm skylights + exhibition key lights
    const hemi = new THREE.HemisphereLight(0xFFFDF8, 0xD3BBA3, 1.45);
    const sun = new THREE.DirectionalLight(0xFFF3E2, 0.95);
    sun.position.set(8, 16, 10);
    const fill = new THREE.DirectionalLight(0xD87355, 0.35);
    fill.position.set(-10, 9, -8);
    scene.add(hemi, sun, fill);

    // Materials
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xF7F3EE, roughness: 0.85 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: 0xD3BBA3, roughness: 0.78 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x0F1B36, roughness: 0.55 });
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x8B865C, roughness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xD87355, roughness: 0.45, emissive: 0x3A160B });
    const runnerMat = new THREE.MeshStandardMaterial({ color: 0xC86B4F, roughness: 0.9 });

    // Architectural Floor + Center Carpet Runner
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 35),
      new THREE.MeshStandardMaterial({ map: makeFloorTexture(THREE), roughness: 0.82 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26), runnerMat);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.008, 0);
    scene.add(runner);

    // Ceiling rafters (open skylight feel)
    for (let z = -14; z <= 12; z += 5.2) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.28, 0.36), navyMat);
      beam.position.set(0, 5.1, z);
      scene.add(beam);
    }

    const addWall = (x, z, w, d, ry = 0, height = 5.0) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat);
      body.position.y = height / 2;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.85, d + 0.06), wainscotMat);
      base.position.y = 0.425;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), navyMat);
      trim.position.y = height - 0.07;
      g.add(body, base, trim);
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      scene.add(g);
    };

    // Perimeter museum walls + 4 angled exhibition monolith partitions (open atrium sightlines)
    addWall(0, -17.6, 26, 0.6);     // North back wall
    addWall(0, 16.0, 26, 0.6);      // South entrance wall
    addWall(-12.7, -0.8, 0.6, 34.2); // Left outer wall
    addWall(12.7, -0.8, 0.6, 34.2);  // Right outer wall
    addWall(-4.8, 3.2, 2.6, 0.72, 0.28, 3.85);   // Left-Front monolith
    addWall(4.8, 3.2, 2.6, 0.72, -0.28, 3.85);   // Right-Front monolith
    addWall(-4.8, -4.5, 2.6, 0.72, 0.22, 3.85);  // Left-Mid monolith
    addWall(4.8, -4.5, 2.6, 0.72, -0.22, 3.85);  // Right-Mid monolith

    // Wing header signs
    const addSign = (x, y, z, ry, title, sub) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.05),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture(THREE, title, sub) })
      );
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      scene.add(mesh);
    };
    addSign(0, 3.65, -17.15, 0, 'MEJA KURATOR & BRIEF', 'HYRL DESAIN · MAKASSAR');
    addSign(-8.8, 3.6, -12.0, 0, 'SAYAP SOSIAL MEDIA', 'FEED · CAROUSEL · STORY');
    addSign(8.8, 3.6, -12.0, 0, 'SAYAP BRANDING & EVENT', 'IDENTITAS · POSTER · ILUSTRASI');

    // Central Brand Emblem Pedestal (Lobi)
    const lobbyGroup = new THREE.Group();
    const pedBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 2.2), wainscotMat);
    pedBase.position.y = 0.525;
    const pedTop = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.12, 2.35), navyMat);
    pedTop.position.y = 1.1;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), accentMat);
    emblem.position.y = 2.05;
    lobbyGroup.add(pedBase, pedTop, emblem);
    lobbyGroup.position.set(0, 0, 6.1);
    scene.add(lobbyGroup);

    // Center gallery viewing bench
    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 1.0), wainscotMat);
    benchSeat.position.set(0, 0.48, -0.55);
    const benchLegL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, 0.8), navyMat);
    benchLegL.position.set(-1.1, 0.225, -0.55);
    const benchLegR = benchLegL.clone();
    benchLegR.position.x = 1.1;
    scene.add(benchSeat, benchLegL, benchLegR);

    // Curator Consultation Desk at North End
    const deskBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.08, 1.9), navyMat);
    deskBody.position.set(0, 0.54, -14.2);
    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.14, 2.05), wainscotMat);
    deskTrim.position.set(0, 1.12, -14.2);
    const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 12, 42), accentMat);
    holoRing.position.set(0, 2.05, -14.2);
    const deskMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.65, 36),
      new THREE.MeshBasicMaterial({ color: 0xD87355, side: THREE.DoubleSide })
    );
    deskMarker.rotation.x = -Math.PI / 2;
    deskMarker.position.set(0, 0.02, -11.6);
    scene.add(deskBody, deskTrim, holoRing, deskMarker);

    // Exhibit Group (Rebuilt dynamically whenever Admin updates catalog)
    const exhibitsGroup = new THREE.Group();
    scene.add(exhibitsGroup);
    let exhibits = [];
    const clickableMeshes = [];
    const spotBeamMat = new THREE.MeshBasicMaterial({
      color: 0xFFE5B4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // Dedicated Bingkai Tamu (Guest Photo Upload Showcase Stand near Lobby)
    const customStand = new THREE.Group();
    const customPillar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.6, 0.45), wallMat);
    customPillar.position.y = 1.8;
    const customBase = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 0.55), wainscotMat);
    customBase.position.y = 0.36;
    const customFrameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.96, 0.12), accentMat);
    customFrameOuter.position.set(0, 2.08, 0.24);
    const customArtMat = new THREE.MeshBasicMaterial({
      map: makeArtworkTexture(THREE, { title: 'Foto Brand Anda', imageUrl: '' })
    });
    const customArtPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.72), customArtMat);
    customArtPlane.position.set(0, 2.08, 0.31);
    customArtPlane.userData = { customFrame: true };
    clickableMeshes.push(customArtPlane);
    const customPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.34),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture(THREE, 'Bingkai Tamu Anda', 'UNGGAH FOTO / LOGO') })
    );
    customPlaque.position.set(0, 0.85, 0.29);
    const customBeam = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.2, 18, 1, true), spotBeamMat);
    customBeam.position.set(0, 2.3, 0.85);
    customStand.add(customPillar, customBase, customFrameOuter, customArtPlane, customPlaque, customBeam);
    customStand.position.set(-3.3, 0, 8.4);
    customStand.rotation.y = 0.42;
    scene.add(customStand);

    const customRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0xD87355, side: THREE.DoubleSide })
    );
    customRing.rotation.x = -Math.PI / 2;
    customRing.position.set(-2.5, 0.02, 10.1);
    scene.add(customRing);

    // Interactive "Sebelum vs Sesudah Hyrl Desain" Makeover Stand (Symmetric Right Lobby)
    const makeMakeoverTex = (isAfter) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 640;
      const ctx = c.getContext('2d');
      if (!isAfter) {
        ctx.fillStyle = '#E8E39A';
        ctx.fillRect(0, 0, 512, 640);
        ctx.fillStyle = '#B80000';
        ctx.fillRect(14, 18, 484, 96);
        ctx.fillStyle = '#FFFF00';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('PROMO DISKON BESAR!!!', 24, 78);
        ctx.fillStyle = '#111111';
        ctx.font = '22px serif';
        ctx.fillText('Beli 2 gratis 1 semua menu hari ini', 22, 165);
        ctx.fillText('Hub WA 0812xxx sekarang juga!!', 22, 200);
        ctx.fillStyle = '#00AA00';
        ctx.fillRect(36, 238, 430, 170);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('TEKS TERLALU PENUH', 65, 330);
        ctx.fillStyle = '#333333';
        ctx.fillRect(40, 445, 95, 95);
        ctx.fillStyle = '#000000';
        ctx.font = '18px sans-serif';
        ctx.fillText('QR terlalu kecil & warna tabrak', 150, 500);
      } else {
        ctx.fillStyle = '#0F1B36';
        ctx.fillRect(0, 0, 512, 640);
        ctx.fillStyle = '#D87355';
        ctx.fillRect(32, 36, 176, 36);
        ctx.fillStyle = '#0F1B36';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText('HYRL DESAIN', 56, 61);
        ctx.fillStyle = '#F7F3EE';
        ctx.font = 'bold 46px Georgia, serif';
        ctx.fillText('Kopi Pagi', 32, 145);
        ctx.fillText('Diskon 20%', 32, 198);
        ctx.fillStyle = '#D3BBA3';
        ctx.beginPath();
        ctx.arc(256, 355, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F1B36';
        ctx.font = 'bold 26px Georgia, serif';
        ctx.fillText('FOTO PRODUK FOKUS', 105, 364);
        ctx.fillStyle = '#D87355';
        ctx.fillRect(32, 515, 448, 76);
        ctx.fillStyle = '#0F1B36';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText('PESAN VIA QRIS · TERBACA 1 DETIK', 46, 562);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const texBefore = makeMakeoverTex(false);
    const texAfter = makeMakeoverTex(true);
    let makeoverIsAfter = true;

    const mkStand = new THREE.Group();
    const mkPillar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.6, 0.45), wallMat);
    mkPillar.position.y = 1.8;
    const mkBase = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 0.55), wainscotMat);
    mkBase.position.y = 0.36;
    const mkFrame = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.96, 0.12), oliveMat);
    mkFrame.position.set(0, 2.08, 0.24);
    const mkArtPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 1.72),
      new THREE.MeshBasicMaterial({ map: texAfter })
    );
    mkArtPlane.position.set(0, 2.08, 0.31);
    mkArtPlane.userData = { makeoverFrame: true };
    clickableMeshes.push(mkArtPlane);
    const mkPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 0.34),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture(THREE, 'Sebelum vs Sesudah', 'KLIK BANDINGKAN') })
    );
    mkPlaque.position.set(0, 0.85, 0.29);
    const mkBeam = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.2, 18, 1, true), spotBeamMat);
    mkBeam.position.set(0, 2.3, 0.85);
    mkStand.add(mkPillar, mkBase, mkFrame, mkArtPlane, mkPlaque, mkBeam);
    mkStand.position.set(3.3, 0, 8.4);
    mkStand.rotation.y = -0.42;
    scene.add(mkStand);

    const mkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0x8B865C, side: THREE.DoubleSide })
    );
    mkRing.rotation.x = -Math.PI / 2;
    mkRing.position.set(2.5, 0.02, 10.1);
    scene.add(mkRing);

    // Curator NPC 3D standing behind Consultation Desk
    const npcGroup = new THREE.Group();
    const npcTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.3), navyMat);
    npcTorso.position.y = 1.15;
    const npcVest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.32), wallMat);
    npcVest.position.y = 1.44;
    const npcSkin = new THREE.MeshStandardMaterial({ color: 0xE7C0A2, roughness: 0.7 });
    const npcHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), npcSkin);
    npcHead.position.y = 1.76;
    const npcHair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), navyMat);
    npcHair.position.y = 1.98;
    const npcArmL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), oliveMat);
    npcArmL.position.set(-0.37, 1.14, 0);
    const npcArmR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), oliveMat);
    npcArmR.position.set(0.37, 1.28, 0.1);
    const npcTag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.4),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture(THREE, 'Kurator Studio', 'SIAP MEMBANTU') })
    );
    npcTag.position.set(0, 2.38, 0);
    npcGroup.add(npcTorso, npcVest, npcHead, npcHair, npcArmL, npcArmR, npcTag);
    npcTorso.userData = { npcKurator: true };
    npcHead.userData = { npcKurator: true };
    clickableMeshes.push(npcTorso, npcHead);
    npcGroup.position.set(0, 0, -15.65);
    scene.add(npcGroup);

    function buildExhibits() {
      while (exhibitsGroup.children.length) exhibitsGroup.remove(exhibitsGroup.children[0]);
      clickableMeshes.length = 0;
      const catalog = Store.getCatalog();
      const layout = computeHangSlots(catalog);

      exhibits = layout.map(({ item, slot }) => {
        const g = new THREE.Group();
        const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.65, 0.12), navyMat);
        const matBoard = new THREE.Mesh(new THREE.BoxGeometry(1.88, 2.42, 0.14), wallMat);

        const artPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.65, 2.05),
          new THREE.MeshBasicMaterial({ color: 0xFFFFFF })
        );
        const placeholderTex = makeArtworkTexture(THREE, item, (realTex, aspect) => {
          artPlane.material.map = realTex;
          artPlane.material.needsUpdate = true;
          const maxW = 1.72;
          const maxH = 2.22;
          let pw = maxW;
          let ph = pw / aspect;
          if (ph > maxH) { ph = maxH; pw = ph * aspect; }
          artPlane.scale.set(pw / 1.65, ph / 2.05, 1);
          frameOuter.scale.set((pw + 0.34) / 2.1, (ph + 0.34) / 2.65, 1);
          matBoard.scale.set((pw + 0.16) / 1.88, (ph + 0.16) / 2.42, 1);
        });
        artPlane.material.map = placeholderTex;
        artPlane.position.z = 0.082;
        artPlane.userData = { exhibitId: item.id, item };
        clickableMeshes.push(artPlane);

        // Overhead gallery rail lamp + wall placard
        const lampBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.25), navyMat);
        lampBar.position.set(0, 1.56, 0.22);
        const lampBulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.08), accentMat);
        lampBulb.position.set(0, 1.51, 0.26);
        const spotCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.4, 16, 1, true), spotBeamMat);
        spotCone.position.set(0, 0.28, 0.45);

        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.36),
          new THREE.MeshBasicMaterial({ map: makeLabelTexture(THREE, item.title, item.category) })
        );
        plaque.position.set(0, -1.62, 0.06);

        g.add(frameOuter, matBoard, artPlane, lampBar, lampBulb, spotCone, plaque);
        g.position.set(slot.x, 2.25, slot.z);
        g.rotation.y = slot.ry;
        exhibitsGroup.add(g);

        // Floor reference indicator spot directly in front of artwork
        const spotRing = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.56, 28),
          new THREE.MeshBasicMaterial({ color: 0x8B865C, side: THREE.DoubleSide })
        );
        spotRing.rotation.x = -Math.PI / 2;
        spotRing.position.set(slot.x + slot.standOffset[0], 0.02, slot.z + slot.standOffset[1]);
        exhibitsGroup.add(spotRing);

        return {
          id: item.id,
          item,
          x: slot.x + slot.standOffset[0] * 0.72,
          z: slot.z + slot.standOffset[1] * 0.72,
          standX: slot.x + slot.standOffset[0],
          standZ: slot.z + slot.standOffset[1],
          viewYaw: Math.atan2(slot.standOffset[0], slot.standOffset[1]),
          spotRing
        };
      });
    }
    buildExhibits();

    // Articulated 3D Character Avatar with Customizable Materials
    const avatarTorsoMat = new THREE.MeshStandardMaterial({ color: 0x0F1B36, roughness: 0.55 });
    const avatarSleeveMat = new THREE.MeshStandardMaterial({ color: 0x8B865C, roughness: 0.65 });
    const avatarHatMat = new THREE.MeshStandardMaterial({ color: 0xD87355, roughness: 0.45 });

    const playerGroup = new THREE.Group();
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x0F1B36, transparent: true, opacity: 0.28 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), navyMat);
    legL.position.set(-0.14, 0.32, 0);
    const legR = legL.clone();
    legR.position.x = 0.14;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.28), avatarTorsoMat);
    torso.position.y = 0.96;
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.3), avatarHatMat);
    scarf.position.y = 1.24;

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.16), avatarSleeveMat);
    armL.position.set(-0.35, 0.94, 0);
    const armR = armL.clone();
    armR.position.x = 0.35;

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xE7C0A2, roughness: 0.7 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skinMat);
    head.position.y = 1.52;
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 16), avatarHatMat);
    beret.position.set(0.02, 1.73, -0.02);

    playerGroup.add(shadowDisc, legL, legR, torso, scarf, armL, armR, head, beret);
    scene.add(playerGroup);

    // Waypoint ring for click/tap-floor-to-walk
    const waypointMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 28),
      new THREE.MeshBasicMaterial({ color: 0xD87355, side: THREE.DoubleSide })
    );
    waypointMesh.rotation.x = -Math.PI / 2;
    waypointMesh.visible = false;
    scene.add(waypointMesh);

    const state = {
      x: ZONES.lobi.x,
      z: ZONES.lobi.z,
      facingYaw: Math.PI, // Facing North (-Z) inside hall
      camYaw: 0,
      camPitch: 0.22,
      firstPerson: false,
      keys: new Set(),
      joyX: 0,
      joyY: 0,
      walkTarget: null,
      walkCycle: 0,
      lastStepSin: 0,
      isNight: false,
      dialogueActive: false,
      talkingSpeaker: '',
      tourActive: false,
      tourStep: 0,
      tourWait: 0,
      activeZone: 'lobi',
      nearTargetKey: '',
      referencedIds: new Set()
    };

    const TOUR_WAYPOINTS = [
      { x: -3.9, z: 6.1, dwell: 3.4, msg: 'Sayap Sosial Media: Feed IG & Carousel siap tayang 2-3 hari kerja.' },
      { x: 3.9, z: 6.1, dwell: 3.4, msg: 'Sayap Branding & Event: Identitas merek, poster acara & kolase visual.' },
      { x: 0, z: -11.4, dwell: 0, msg: 'Tiba di Meja Kurator! Buka konsultasi untuk menyusun brief 2 menit.' }
    ];

    // Input handling: Keyboard + Pointer Orbit + Click-Floor Walk + Painting Raycast + Touch Joystick
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragActive = false;
    let dragMoved = false;
    let lastPX = 0;
    let lastPY = 0;

    global.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
        state.keys.add(k);
        state.walkTarget = null;
        if (state.tourActive) { state.tourActive = false; callbacks?.onTourStateChange?.(false); }
        callbacks?.onFirstMove?.();
      } else if (k === 'e' || k === 'enter') {
        if (state.nearTargetKey) callbacks?.onInteractTarget?.(state.nearTargetKey);
      }
    });
    global.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));
    global.addEventListener('blur', () => state.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      dragActive = true;
      dragMoved = false;
      lastPX = e.clientX;
      lastPY = e.clientY;
    });
    global.addEventListener('pointermove', (e) => {
      if (!dragActive) return;
      const dx = e.clientX - lastPX;
      const dy = e.clientY - lastPY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
      state.camYaw -= dx * 0.0055;
      state.camPitch = Math.max(-0.1, Math.min(0.65, state.camPitch + dy * 0.004));
      lastPX = e.clientX;
      lastPY = e.clientY;
    });
    global.addEventListener('pointerup', (e) => {
      if (!dragActive) return;
      dragActive = false;
      if (dragMoved || e.target !== canvas) return;

      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const artHits = raycaster.intersectObjects(clickableMeshes, false);
      if (artHits.length && artHits[0].distance < 24) {
        const ud = artHits[0].object.userData;
        if (ud?.npcKurator) {
          callbacks?.onFirstMove?.();
          callbacks?.onInteractTarget?.('desk');
          return;
        }
        if (ud?.customFrame) {
          callbacks?.onFirstMove?.();
          callbacks?.onInteractTarget?.('custom');
          return;
        }
        if (ud?.makeoverFrame) {
          callbacks?.onFirstMove?.();
          callbacks?.onInteractTarget?.('makeover');
          return;
        }
        const id = ud?.exhibitId;
        if (id) {
          callbacks?.onFirstMove?.();
          callbacks?.onInteractTarget?.(`art:${id}`);
          return;
        }
      }

      const floorHits = raycaster.intersectObject(floor, false);
      if (floorHits.length) {
        const pt = floorHits[0].point;
        state.walkTarget = resolveCollision(pt.x, pt.z, 0.5);
        if (state.tourActive) { state.tourActive = false; callbacks?.onTourStateChange?.(false); }
        waypointMesh.position.set(state.walkTarget.x, 0.03, state.walkTarget.z);
        waypointMesh.visible = true;
        callbacks?.onFirstMove?.();
      }
    });

    // Touch / Mouse Virtual Joystick in HUD
    const joyBase = byId('museum-joystick');
    const joyKnob = byId('museum-joystick-knob');
    if (joyBase && joyKnob) {
      let joyPtr = null;
      const updateJoy = (clientX, clientY) => {
        const r = joyBase.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxR = r.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        state.joyX = dx / maxR;
        state.joyY = dy / maxR;
        state.walkTarget = null;
        if (state.tourActive) { state.tourActive = false; callbacks?.onTourStateChange?.(false); }
        callbacks?.onFirstMove?.();
      };
      joyBase.addEventListener('pointerdown', (e) => {
        joyPtr = e.pointerId;
        joyBase.setPointerCapture(e.pointerId);
        updateJoy(e.clientX, e.clientY);
      });
      joyBase.addEventListener('pointermove', (e) => {
        if (joyPtr === e.pointerId) updateJoy(e.clientX, e.clientY);
      });
      const resetJoy = () => {
        joyPtr = null;
        state.joyX = 0;
        state.joyY = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      };
      joyBase.addEventListener('pointerup', resetJoy);
      joyBase.addEventListener('pointercancel', resetJoy);
    }

    function detectZone(x, z) {
      if (z <= -9.8 && Math.abs(x) < 5.5) return 'konsultasi';
      if (x < -5.5) return 'sosmed';
      if (x > 5.5) return 'branding';
      return 'lobi';
    }

    function drawMinimap() {
      if (!minimap) return;
      const mctx = minimap.getContext('2d');
      if (!mctx) return;
      const W = minimap.width;
      const H = minimap.height;
      mctx.clearRect(0, 0, W, H);
      mctx.fillStyle = '#F7F3EE';
      mctx.fillRect(0, 0, W, H);

      const mapX = (wx) => ((wx - (-13)) / 26) * W;
      const mapZ = (wz) => ((wz - (-18)) / 35) * H;

      // Wings + partition blocks
      mctx.fillStyle = '#0F1B36';
      for (const b of COLLIDERS) {
        const x1 = mapX(b.minX);
        const z1 = mapZ(b.minZ);
        mctx.fillRect(x1, z1, mapX(b.maxX) - x1, mapZ(b.maxZ) - z1);
      }

      // Artwork pins
      for (const ex of exhibits) {
        const isRef = state.referencedIds.has(ex.id);
        mctx.beginPath();
        mctx.arc(mapX(ex.standX), mapZ(ex.standZ), isRef ? 4.2 : 3, 0, Math.PI * 2);
        mctx.fillStyle = isRef ? '#D87355' : '#8B865C';
        mctx.fill();
      }

      // Curator desk beacon
      mctx.beginPath();
      mctx.arc(mapX(0), mapZ(-12.5), 4.5, 0, Math.PI * 2);
      mctx.fillStyle = '#0F1B36';
      mctx.fill();

      // Player position + facing arrow
      const px = mapX(state.x);
      const pz = mapZ(state.z);
      mctx.save();
      mctx.translate(px, pz);
      mctx.rotate(Math.PI - state.facingYaw);
      mctx.beginPath();
      mctx.moveTo(0, -6);
      mctx.lineTo(4.5, 5);
      mctx.lineTo(-4.5, 5);
      mctx.closePath();
      mctx.fillStyle = '#D87355';
      mctx.fill();
      mctx.strokeStyle = '#0F1B36';
      mctx.lineWidth = 1.5;
      mctx.stroke();
      mctx.restore();
    }

    let lastTime = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!document.hidden) {
        emblem.rotation.y += dt * 0.9;
        holoRing.rotation.y += dt * 1.1;

        // Animate Curator NPC behind desk (friendly idle + expressive talking gesture)
        const deskProximity = Math.hypot(state.x, state.z - (-13.5));
        const npcSpeaking = state.dialogueActive && state.talkingSpeaker === 'npc';
        npcGroup.position.y = Math.sin(now * 0.0025) * 0.03;
        npcHead.rotation.x = npcSpeaking ? Math.sin(now * 0.014) * 0.1 : 0;
        npcArmR.rotation.z = npcSpeaking
          ? -0.45 + Math.sin(now * 0.012) * 0.35
          : (deskProximity < 6.5 ? -0.55 + Math.sin(now * 0.008) * 0.35 : -0.15);
        npcGroup.rotation.y = Math.max(-0.5, Math.min(0.5, Math.atan2(state.x, state.z - (-15.65))));

        let moveX = state.joyX;
        let moveZ = state.joyY;
        if (state.keys.has('w') || state.keys.has('arrowup')) moveZ -= 1;
        if (state.keys.has('s') || state.keys.has('arrowdown')) moveZ += 1;
        if (state.keys.has('a') || state.keys.has('arrowleft')) moveX -= 1;
        if (state.keys.has('d') || state.keys.has('arrowright')) moveX += 1;

        let worldVX = 0;
        let worldVZ = 0;
        const speed = state.keys.has('shift') ? 7.6 : 5.1;

        if (Math.hypot(moveX, moveZ) > 0.08) {
          const len = Math.hypot(moveX, moveZ);
          const nx = moveX / Math.max(1, len);
          const nz = moveZ / Math.max(1, len);
          const sin = Math.sin(state.camYaw);
          const cos = Math.cos(state.camYaw);
          worldVX = (nx * cos + nz * sin) * speed;
          worldVZ = (-nx * sin + nz * cos) * speed;
        } else if (state.tourActive) {
          const wp = TOUR_WAYPOINTS[state.tourStep];
          if (!wp) {
            state.tourActive = false;
            callbacks?.onTourStateChange?.(false);
          } else if (state.tourWait > 0) {
            state.tourWait -= dt;
            if (state.tourWait <= 0) state.tourStep += 1;
          } else {
            const dx = wp.x - state.x;
            const dz = wp.z - state.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.35) {
              callbacks?.onTourNote?.(wp.msg);
              if (wp.dwell > 0) state.tourWait = wp.dwell;
              else { state.tourActive = false; callbacks?.onTourStateChange?.(false); }
            } else {
              worldVX = (dx / d) * 4.4;
              worldVZ = (dz / d) * 4.4;
            }
          }
        } else if (state.walkTarget) {
          const dx = state.walkTarget.x - state.x;
          const dz = state.walkTarget.z - state.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.28) {
            state.walkTarget = null;
            waypointMesh.visible = false;
          } else {
            worldVX = (dx / d) * speed;
            worldVZ = (dz / d) * speed;
          }
        }

        const moving = Math.hypot(worldVX, worldVZ) > 0.1;
        if (moving) {
          const next = resolveCollision(state.x + worldVX * dt, state.z + worldVZ * dt, 0.48);
          state.x = next.x;
          state.z = next.z;
          const targetYaw = Math.atan2(worldVX, worldVZ);
          let diff = targetYaw - state.facingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          state.facingYaw += diff * Math.min(1, dt * 10);
          state.walkCycle += dt * 11;
          const curSin = Math.sin(state.walkCycle);
          if (state.lastStepSin <= 0 && curSin > 0) callbacks?.onFootstep?.();
          state.lastStepSin = curSin;
        } else {
          state.walkCycle *= 0.85;
        }

        // Update avatar limbs (walk or MC talking gesture)
        const mcSpeaking = state.dialogueActive && state.talkingSpeaker === 'mc';
        playerGroup.position.set(state.x, moving ? Math.abs(Math.sin(state.walkCycle)) * 0.05 : 0, state.z);
        playerGroup.rotation.y = state.facingYaw;
        playerGroup.visible = !state.firstPerson || state.dialogueActive;
        const swing = moving ? Math.sin(state.walkCycle) * 0.55 : 0;
        legL.rotation.x = swing;
        legR.rotation.x = -swing;
        armL.rotation.x = -swing * 0.8;
        armR.rotation.x = mcSpeaking ? -0.45 + Math.sin(now * 0.014) * 0.3 : swing * 0.8;
        head.rotation.x = mcSpeaking ? Math.sin(now * 0.015) * 0.09 : 0;

        // Smooth camera follow OR cinematic MC <-> NPC two-shot during dialogue
        if (state.dialogueActive) {
          camera.position.x += (2.35 - camera.position.x) * Math.min(1, dt * 6);
          camera.position.y += (2.1 - camera.position.y) * Math.min(1, dt * 6);
          camera.position.z += (-10.95 - camera.position.z) * Math.min(1, dt * 6);
          camera.lookAt(0, 1.38, -14.3);
        } else if (state.firstPerson) {
          const camX = state.x;
          const camZ = state.z;
          camera.position.set(camX, 1.65, camZ);
          camera.lookAt(
            camX - Math.sin(state.camYaw) * 4,
            1.65 - Math.sin(state.camPitch) * 2.2,
            camZ - Math.cos(state.camYaw) * 4
          );
        } else {
          const camDist = 4.6;
          const targetCamX = state.x + Math.sin(state.camYaw) * camDist;
          const targetCamZ = state.z + Math.cos(state.camYaw) * camDist;
          const targetCamY = 2.55 + state.camPitch * 2.4;
          camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 9);
          camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 9);
          camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 9);
          camera.lookAt(state.x, 1.45, state.z);
        }

        // Zone & Nearest Exhibit Proximity Check
        const zKey = detectZone(state.x, state.z);
        if (zKey !== state.activeZone) {
          state.activeZone = zKey;
          callbacks?.onZoneChange?.(zKey, ZONES[zKey]?.label || 'Galeri');
        }

        let bestKey = '';
        let bestDist = 3.2;
        const deskDist = Math.hypot(state.x - 0, state.z - (-12.5));
        if (deskDist < 3.4) {
          bestKey = 'desk';
          bestDist = deskDist;
        }
        const customDist = Math.hypot(state.x - (-2.5), state.z - 10.1);
        if (customDist < 2.8 && customDist < bestDist) {
          bestKey = 'custom';
          bestDist = customDist;
        }
        const mkDist = Math.hypot(state.x - 2.5, state.z - 10.1);
        if (mkDist < 2.8 && mkDist < bestDist) {
          bestKey = 'makeover';
          bestDist = mkDist;
        }
        for (const ex of exhibits) {
          const d = Math.hypot(state.x - ex.x, state.z - ex.z);
          if (d < bestDist) {
            bestDist = d;
            bestKey = `art:${ex.id}`;
          }
        }
        if (bestKey !== state.nearTargetKey) {
          state.nearTargetKey = bestKey;
          callbacks?.onProximityChange?.(bestKey);
        }

        drawMinimap();
        renderer.render(scene, camera);
      }
      global.requestAnimationFrame(tick);
    }
    global.requestAnimationFrame(tick);

    return {
      teleportTo(zoneKey) {
        const z = ZONES[zoneKey];
        if (!z) return;
        state.walkTarget = null;
        waypointMesh.visible = false;
        state.x = z.x;
        state.z = z.z;
        state.camYaw = z.yaw;
        state.facingYaw = Math.PI + z.yaw;
        callbacks?.onFirstMove?.();
      },
      walkToStep(dx, dz) {
        const next = resolveCollision(state.x + dx, state.z + dz, 0.48);
        state.x = next.x;
        state.z = next.z;
      },
      setFirstPerson(flag) {
        state.firstPerson = Boolean(flag);
      },
      isFirstPerson() {
        return state.firstPerson;
      },
      setNightMode(flag) {
        state.isNight = Boolean(flag);
        if (state.isNight) {
          scene.background.setHex(0x0B1325);
          scene.fog.color.setHex(0x0B1325);
          hemi.intensity = 0.42;
          sun.intensity = 0.25;
          spotBeamMat.opacity = 0.24;
        } else {
          scene.background.setHex(0xEFE7DC);
          scene.fog.color.setHex(0xEFE7DC);
          hemi.intensity = 1.45;
          sun.intensity = 0.95;
          spotBeamMat.opacity = 0;
        }
      },
      isNightMode() {
        return state.isNight;
      },
      setCustomFrameImage(dataUrl) {
        if (!dataUrl || !isSafeImageSource(dataUrl)) return;
        const img = new Image();
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const tex = new THREE.Texture(img);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            tex.needsUpdate = true;
            customArtPlane.material.map = tex;
            customArtPlane.material.needsUpdate = true;
          }
        };
        img.src = dataUrl;
      },
      startAutoTour() {
        state.tourActive = true;
        state.tourStep = 0;
        state.tourWait = 0;
        state.walkTarget = null;
        callbacks?.onFirstMove?.();
        callbacks?.onTourStateChange?.(true);
      },
      stopAutoTour() {
        state.tourActive = false;
        callbacks?.onTourStateChange?.(false);
      },
      isTourActive() {
        return state.tourActive;
      },
      setDialogueMode(active, speaker = 'npc') {
        state.dialogueActive = Boolean(active);
        state.talkingSpeaker = speaker || '';
        if (state.dialogueActive) {
          state.walkTarget = null;
          state.tourActive = false;
          waypointMesh.visible = false;
          state.x = 0;
          state.z = -12.35;
          state.facingYaw = Math.PI;
          callbacks?.onFirstMove?.();
        }
      },
      setTalkingSpeaker(speaker) {
        state.talkingSpeaker = speaker || '';
      },
      setAvatarStyle(styleKey) {
        const STYLES = {
          kreator: { torso: 0x0F1B36, sleeve: 0x8B865C, hat: 0xD87355 },
          umkm: { torso: 0xD3BBA3, sleeve: 0x0F1B36, hat: 0x8B865C },
          eo: { torso: 0xD87355, sleeve: 0xF7F3EE, hat: 0x0F1B36 }
        };
        const pal = STYLES[styleKey] || STYLES.kreator;
        avatarTorsoMat.color.setHex(pal.torso);
        avatarSleeveMat.color.setHex(pal.sleeve);
        avatarHatMat.color.setHex(pal.hat);
      },
      setMakeoverAfter(flag) {
        makeoverIsAfter = Boolean(flag);
        mkArtPlane.material.map = makeoverIsAfter ? texAfter : texBefore;
        mkArtPlane.material.needsUpdate = true;
        return makeoverIsAfter;
      },
      isMakeoverAfter() {
        return makeoverIsAfter;
      },
      captureSnapshot() {
        renderer.render(scene, camera);
        return canvas.toDataURL('image/png');
      },
      refreshExhibits() {
        buildExhibits();
      },
      refreshReferences(ids) {
        state.referencedIds = new Set(ids || []);
        for (const ex of exhibits) {
          const isRef = state.referencedIds.has(ex.id);
          ex.spotRing.material.color.setHex(isRef ? 0xD87355 : 0x8B865C);
        }
      },
      getPlayerPos() {
        return { x: Number(state.x.toFixed(2)), z: Number(state.z.toFixed(2)), zone: state.activeZone, near: state.nearTargetKey };
      }
    };
  }

  global.HyrlMuseumEngine = { initMuseumWorld, ZONES };
})(window);
