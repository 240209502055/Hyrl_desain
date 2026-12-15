(function (global) {
  'use strict';

  const CDN_WEBGPU = 'https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.webgpu.min.js';
  const CDN_WEBGL = 'https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.min.js';

  function splitWords(el) {
    const text = (el.textContent || '').trim();
    if (!text) return [];
    el.setAttribute('aria-label', text);
    el.innerHTML = '';
    const spans = [];

    text.split(/\s+/).forEach((word, idx, arr) => {
      const mask = document.createElement('span');
      mask.className = 'word-mask';
      mask.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.className = 'word-inner';
      inner.textContent = word;
      mask.appendChild(inner);
      el.appendChild(mask);
      spans.push(inner);
      if (idx < arr.length - 1) el.appendChild(document.createTextNode(' '));
    });

    return spans;
  }

  function initSmoothScrollAndHeadings(motionQuery) {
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
        pause: () => lenis?.stop(),
        resume: () => lenis?.start(),
        scrollTo: (target, opts) => lenis?.scrollTo(target, opts)
      };

      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
          const href = link.getAttribute('href');
          const targetEl = href && href !== '#' ? document.querySelector(href) : null;
          if (!targetEl) return;
          e.preventDefault();
          lenis.scrollTo(targetEl, { offset: href === '#top' ? -96 : -88 });
        });
      });

      document.querySelectorAll('dialog.studio-dialog').forEach((dialog) => {
        new MutationObserver(() => (dialog.open ? lenis.stop() : lenis.start()))
          .observe(dialog, { attributes: true, attributeFilter: ['open'] });
        dialog.addEventListener('close', () => lenis.start());
      });
    }

    const hasGsap = typeof global.gsap !== 'undefined' && typeof global.ScrollTrigger !== 'undefined';
    if (hasGsap) {
      global.gsap.registerPlugin(global.ScrollTrigger);

      if (lenis) {
        lenis.on('scroll', global.ScrollTrigger.update);
        global.gsap.ticker.add((time) => {
          if (!document.hidden && !motionQuery.matches) lenis.raf(time * 1000);
        });
        global.gsap.ticker.lagSmoothing(0);
      }

      const heroTitle = document.querySelector('h1.hero-title');
      if (heroTitle) {
        global.gsap.from(splitWords(heroTitle), {
          yPercent: 115, opacity: 0, duration: 0.72, stagger: 0.08, ease: 'power3.out', clearProps: 'transform'
        });
      }

      document
        .querySelectorAll('#workflow-heading, #catalog-heading, #wizard-heading, #proof-heading, #blog-heading')
        .forEach((heading) => {
          const words = splitWords(heading);
          if (!words.length) return;
          global.gsap.from(words, {
            yPercent: 115, opacity: 0, duration: 0.68, stagger: 0.065, ease: 'power3.out', clearProps: 'transform',
            scrollTrigger: { trigger: heading, start: 'top 88%', once: true }
          });
        });
    } else if (lenis) {
      const raf = (time) => {
        if (!document.hidden && !motionQuery.matches) lenis.raf(time);
        global.requestAnimationFrame(raf);
      };
      global.requestAnimationFrame(raf);
    }

    motionQuery.addEventListener('change', (e) => {
      if (e.matches && lenis) {
        lenis.destroy();
        lenis = null;
      }
    });
  }

  async function initAmbientMotion(motionQuery) {
    const canvas = document.getElementById('bg-motion-canvas');
    if (!canvas) return;
    if (motionQuery.matches) {
      document.documentElement.classList.add('motion-reduced');
      return;
    }

    let THREE = null;
    let renderer = null;

    if (typeof navigator !== 'undefined' && navigator.gpu) {
      try {
        const mod = await import(CDN_WEBGPU);
        if (mod?.WebGPURenderer) {
          const r = new mod.WebGPURenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
          await r.init();
          THREE = mod;
          renderer = r;
          canvas.dataset.engine = 'webgpu';
        }
      } catch { renderer = null; }
    }

    if (!renderer) {
      try {
        const mod = await import(CDN_WEBGL);
        if (mod?.WebGLRenderer) {
          THREE = mod;
          renderer = new mod.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
          canvas.dataset.engine = 'webgl';
        }
      } catch { renderer = null; }
    }

    if (!THREE || !renderer) {
      document.documentElement.classList.add('motion-fallback-static');
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, global.innerWidth / Math.max(global.innerHeight, 1), 0.1, 100);
    camera.position.set(0, 0, 12);

    const setSize = () => {
      camera.aspect = global.innerWidth / Math.max(global.innerHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      renderer.setSize(global.innerWidth, global.innerHeight, false);
    };
    setSize();

    const makeRibbon = (pts, r, color, opacity) => new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 64, r, 12, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
    );

    const group = new THREE.Group();
    const creamRibbon = makeRibbon([[-9, 4.5, -3], [-3.5, 2.2, -1.5], [2.5, 3.6, -2.5], [8.5, 0.8, -1.2]], 0.34, 0xD3BBA3, 0.32);
    const oliveRibbon = makeRibbon([[-8.5, -3.2, -2.2], [-2.2, -1.0, -3.0], [3.4, -3.4, -1.8], [9.2, -1.4, -2.6]], 0.24, 0x8B865C, 0.24);
    const terracottaArc = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 16, 64, Math.PI * 1.35), new THREE.MeshBasicMaterial({ color: 0xD87355, transparent: true, opacity: 0.22 }));
    terracottaArc.position.set(4.4, 2.2, -2.2);
    const editorialRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.045, 12, 72), new THREE.MeshBasicMaterial({ color: 0x8B865C, transparent: true, opacity: 0.18 }));
    editorialRing.position.set(-4.6, -1.8, -2.8);
    const softOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), new THREE.MeshBasicMaterial({ color: 0xD3BBA3, transparent: true, opacity: 0.24, wireframe: true }));
    softOrb.position.set(3.8, -2.4, -2.0);

    group.add(creamRibbon, oliveRibbon, terracottaArc, editorialRing, softOrb);
    scene.add(group);

    let scrollProgress = 0, tx = 0, ty = 0, cx = 0, cy = 0, rafId = null, elapsed = 0, lastTime = performance.now();
    const updateScroll = () => {
      scrollProgress = global.scrollY / Math.max(document.documentElement.scrollHeight - global.innerHeight, 1);
    };

    const renderFrame = (now) => {
      if (document.hidden || motionQuery.matches) { rafId = null; return; }
      elapsed += Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      cx += (tx - cx) * 0.04;
      cy += (ty - cy) * 0.04;

      group.position.set(-cx * 0.65, cy * 0.5 + scrollProgress * 1.4 - 0.5, 0);
      group.rotation.set(cy * 0.1 - scrollProgress * 0.18, cx * 0.14 + scrollProgress * 0.35, 0);
      creamRibbon.position.y = Math.sin(elapsed * 0.35) * 0.18;
      oliveRibbon.position.y = Math.cos(elapsed * 0.28) * 0.16;
      terracottaArc.rotation.z = 0.65 + scrollProgress * 1.2 + Math.sin(elapsed * 0.3) * 0.08;
      editorialRing.rotation.set(0.4 + scrollProgress * 0.9, elapsed * 0.12, 0);
      softOrb.rotation.set(scrollProgress * 0.8, -elapsed * 0.15, 0);

      renderer.render(scene, camera);
      rafId = global.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (!rafId && !document.hidden && !motionQuery.matches) {
        lastTime = performance.now();
        rafId = global.requestAnimationFrame(renderFrame);
      }
    };
    const stopLoop = () => { if (rafId) { global.cancelAnimationFrame(rafId); rafId = null; } };

    global.addEventListener('scroll', updateScroll, { passive: true });
    global.addEventListener('pointermove', (e) => {
      tx = (e.clientX / Math.max(global.innerWidth, 1) - 0.5) * 0.7;
      ty = (e.clientY / Math.max(global.innerHeight, 1) - 0.5) * 0.5;
    }, { passive: true });
    global.addEventListener('resize', setSize, { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? stopLoop() : startLoop()));
    motionQuery.addEventListener('change', (e) => {
      document.documentElement.classList.toggle('motion-reduced', e.matches);
      if (e.matches) stopLoop(); else startLoop();
    });

    updateScroll();
    startLoop();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const motionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
    initSmoothScrollAndHeadings(motionQuery);
    initAmbientMotion(motionQuery);
  });
})(window);
