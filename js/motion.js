(function (global) {
  'use strict';

  const CDN_WEBGPU = 'https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.webgpu.min.js';
  const CDN_WEBGL = 'https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.min.js';

  async function initAmbientMotion() {
    const canvas = document.getElementById('bg-motion-canvas');
    if (!canvas) return;

    const motionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      document.documentElement.classList.add('motion-reduced');
      return;
    }

    let THREE = null;
    let renderer = null;
    let mode = 'static';

    // Try WebGPURenderer first when supported, then silent fallback to WebGLRenderer
    if (typeof navigator !== 'undefined' && navigator.gpu) {
      try {
        const mod = await import(CDN_WEBGPU);
        if (mod && mod.WebGPURenderer) {
          const candidate = new mod.WebGPURenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'low-power'
          });
          await candidate.init();
          THREE = mod;
          renderer = candidate;
          mode = 'webgpu';
        }
      } catch (err) {
        renderer = null;
      }
    }

    if (!renderer) {
      try {
        const mod = await import(CDN_WEBGL);
        if (mod && mod.WebGLRenderer) {
          const candidate = new mod.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'low-power'
          });
          THREE = mod;
          renderer = candidate;
          mode = 'webgl';
        }
      } catch (err) {
        renderer = null;
      }
    }

    if (!THREE || !renderer) {
      document.documentElement.classList.add('motion-fallback-static');
      return;
    }

    canvas.dataset.engine = mode;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, global.innerWidth / global.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 12);

    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(global.innerWidth, global.innerHeight, false);

    // Subtle organic ribbons & editorial geometric shapes in Cream, Olive, Terracotta
    const group = new THREE.Group();
    scene.add(group);

    function createRibbon(points, radius, colorHex, opacity) {
      const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
      );
      const geometry = new THREE.TubeGeometry(curve, 64, radius, 12, false);
      const material = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        wireframe: false
      });
      return new THREE.Mesh(geometry, material);
    }

    const creamRibbon = createRibbon(
      [
        [-9, 4.5, -3],
        [-3.5, 2.2, -1.5],
        [2.5, 3.6, -2.5],
        [8.5, 0.8, -1.2]
      ],
      0.34,
      0xD3BBA3,
      0.32
    );

    const oliveRibbon = createRibbon(
      [
        [-8.5, -3.2, -2.2],
        [-2.2, -1.0, -3.0],
        [3.4, -3.4, -1.8],
        [9.2, -1.4, -2.6]
      ],
      0.24,
      0x8B865C,
      0.24
    );

    const terracottaCurve = new THREE.TorusGeometry(1.45, 0.08, 16, 64, Math.PI * 1.35);
    const terracottaMat = new THREE.MeshBasicMaterial({
      color: 0xD87355,
      transparent: true,
      opacity: 0.22
    });
    const terracottaArc = new THREE.Mesh(terracottaCurve, terracottaMat);
    terracottaArc.position.set(4.4, 2.2, -2.2);
    terracottaArc.rotation.z = 0.65;

    const editorialRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.045, 12, 72),
      new THREE.MeshBasicMaterial({
        color: 0x8B865C,
        transparent: true,
        opacity: 0.18
      })
    );
    editorialRing.position.set(-4.6, -1.8, -2.8);

    const softOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshBasicMaterial({
        color: 0xD3BBA3,
        transparent: true,
        opacity: 0.24,
        wireframe: true
      })
    );
    softOrb.position.set(3.8, -2.4, -2.0);

    group.add(creamRibbon, oliveRibbon, terracottaArc, editorialRing, softOrb);

    let scrollProgress = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = null;
    let isPaused = document.hidden;

    function updateScroll() {
      const maxScroll = Math.max(document.documentElement.scrollHeight - global.innerHeight, 1);
      scrollProgress = global.scrollY / maxScroll;
    }

    function onPointerMove(e) {
      targetX = (e.clientX / Math.max(global.innerWidth, 1) - 0.5) * 0.7;
      targetY = (e.clientY / Math.max(global.innerHeight, 1) - 0.5) * 0.5;
    }

    function onResize() {
      const nextDpr = Math.min(global.devicePixelRatio || 1, 2);
      camera.aspect = global.innerWidth / Math.max(global.innerHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(global.innerWidth, global.innerHeight, false);
    }

    let elapsed = 0;
    let lastTime = performance.now();

    function renderFrame(now) {
      if (isPaused || motionQuery.matches) {
        rafId = null;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      currentX += (targetX - currentX) * 0.04;
      currentY += (targetY - currentY) * 0.04;

      group.position.x = -currentX * 0.65;
      group.position.y = currentY * 0.5 + scrollProgress * 1.4 - 0.5;
      group.rotation.y = currentX * 0.14 + scrollProgress * 0.35;
      group.rotation.x = currentY * 0.1 - scrollProgress * 0.18;

      creamRibbon.position.y = Math.sin(elapsed * 0.35) * 0.18;
      oliveRibbon.position.y = Math.cos(elapsed * 0.28) * 0.16;
      terracottaArc.rotation.z = 0.65 + scrollProgress * 1.2 + Math.sin(elapsed * 0.3) * 0.08;
      editorialRing.rotation.x = 0.4 + scrollProgress * 0.9;
      editorialRing.rotation.y = elapsed * 0.12;
      softOrb.rotation.y = -elapsed * 0.15;
      softOrb.rotation.x = scrollProgress * 0.8;

      renderer.render(scene, camera);
      rafId = global.requestAnimationFrame(renderFrame);
    }

    function startLoop() {
      if (!rafId && !isPaused && !motionQuery.matches) {
        lastTime = performance.now();
        rafId = global.requestAnimationFrame(renderFrame);
      }
    }

    function stopLoop() {
      if (rafId) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    global.addEventListener('scroll', updateScroll, { passive: true });
    global.addEventListener('pointermove', onPointerMove, { passive: true });
    global.addEventListener('resize', onResize, { passive: true });

    document.addEventListener('visibilitychange', () => {
      isPaused = document.hidden;
      if (isPaused) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    motionQuery.addEventListener('change', (evt) => {
      if (evt.matches) {
        stopLoop();
        document.documentElement.classList.add('motion-reduced');
      } else {
        document.documentElement.classList.remove('motion-reduced');
        startLoop();
      }
    });

    updateScroll();
    startLoop();
  }

  function splitHeadingWords(el) {
    const rawText = (el.textContent || '').trim();
    if (!rawText) return [];
    el.setAttribute('aria-label', rawText);
    const words = rawText.split(/\s+/);
    el.innerHTML = '';
    const innerSpans = [];

    words.forEach((word, index) => {
      const mask = document.createElement('span');
      mask.className = 'word-mask';
      mask.setAttribute('aria-hidden', 'true');

      const inner = document.createElement('span');
      inner.className = 'word-inner';
      inner.textContent = word;
      mask.appendChild(inner);
      el.appendChild(mask);
      innerSpans.push(inner);

      if (index < words.length - 1) {
        el.appendChild(document.createTextNode(' '));
      }
    });

    return innerSpans;
  }

  function initSmoothScrollAndHeadings() {
    const motionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    let lenis = null;

    if (typeof global.Lenis === 'function') {
      lenis = new global.Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.35
      });

      global.HyrlScroll = {
        pause: () => lenis && lenis.stop(),
        resume: () => lenis && lenis.start(),
        scrollTo: (target, opts) => lenis && lenis.scrollTo(target, opts)
      };

      // Smooth anchor scrolling synced with Lenis
      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
          const href = link.getAttribute('href');
          if (!href || href === '#') return;
          const targetEl = document.querySelector(href);
          if (!targetEl) return;
          e.preventDefault();
          lenis.scrollTo(targetEl, { offset: href === '#top' ? -96 : -88 });
        });
      });

      // Pause Lenis while modal dialogs are open so modal content scrolls naturally
      document.querySelectorAll('dialog.studio-dialog').forEach((dialog) => {
        const obs = new MutationObserver(() => {
          if (dialog.open) lenis.stop();
          else lenis.start();
        });
        obs.observe(dialog, { attributes: true, attributeFilter: ['open'] });
        dialog.addEventListener('close', () => lenis.start());
      });
    }

    const hasGsap = typeof global.gsap !== 'undefined' && typeof global.ScrollTrigger !== 'undefined';

    if (hasGsap) {
      global.gsap.registerPlugin(global.ScrollTrigger);

      if (lenis) {
        lenis.on('scroll', global.ScrollTrigger.update);
        global.gsap.ticker.add((time) => {
          if (!document.hidden && !motionQuery.matches) {
            lenis.raf(time * 1000);
          }
        });
        global.gsap.ticker.lagSmoothing(0);
      }

      const heroTitle = document.querySelector('h1.hero-title');
      if (heroTitle) {
        const heroWords = splitHeadingWords(heroTitle);
        if (heroWords.length > 0) {
          global.gsap.from(heroWords, {
            yPercent: 115,
            opacity: 0,
            duration: 0.72,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform'
          });
        }
      }

      const sectionHeadings = document.querySelectorAll(
        '#workflow-heading, #catalog-heading, #wizard-heading, #proof-heading, #blog-heading'
      );

      sectionHeadings.forEach((heading) => {
        const words = splitHeadingWords(heading);
        if (words.length === 0) return;

        global.gsap.from(words, {
          yPercent: 115,
          opacity: 0,
          duration: 0.68,
          stagger: 0.065,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: heading,
            start: 'top 88%',
            once: true
          }
        });
      });
    } else if (lenis) {
      function lenisRaf(time) {
        if (!document.hidden && !motionQuery.matches) {
          lenis.raf(time);
        }
        global.requestAnimationFrame(lenisRaf);
      }
      global.requestAnimationFrame(lenisRaf);
    }

    motionQuery.addEventListener('change', (evt) => {
      if (evt.matches && lenis) {
        lenis.destroy();
        lenis = null;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSmoothScrollAndHeadings();
    initAmbientMotion();
  });
})(window);
