/* ==========================================================================
   VYNK Motion Engine (vynk-motion.js)
   Unifica MotionHub (Codearia · Scenes · Motif · Awesome) + /animate:
   Wave Reveal Stagger, Tilt 3D, Magnetic Pull, HyperText Scramble,
   Pointer Spotlight y Ambient Particles Canvas en todo el proyecto.
   ========================================================================== */
(function () {
  if (typeof window === 'undefined') return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  function initWaveReveal() {
    const targets = document.querySelectorAll(
      '.comp-section, .row-item, .exp-block, .bento-card, .social-icon, .profile-card, .stat-card, .stat-card-glass, .plan-card, .feat, .feature, .plan, .showcase-card-item, .testi, .block-wrapper, .share-card'
    );
    if (!targets.length || !('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            const delay = Number(el.dataset.motionDelay || 0);
            setTimeout(() => el.classList.add('vynk-reveal-in'), delay);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.88) return;
      el.classList.add('vynk-reveal-ready');
      el.dataset.motionDelay = String((idx % 6) * 40);
      io.observe(el);
    });
  }

  function initTiltCards() {
    if (isTouch) return;
    const cards = document.querySelectorAll(
      '.pass-hero, .card-mock, .showcase-card-item, .plan.pro, .vynk-insight-card, .bento-hero-card, .share-card, .stat-card-glass'
    );
    cards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 4.5).toFixed(2)}deg) rotateY(${(x * 5.5).toFixed(2)}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  function initMagneticButtons() {
    if (isTouch) return;
    const btns = document.querySelectorAll(
      '.action-btn, .share-btn, .btn-primary, .comp-hero-cta, .vynk-btn--primary, .auth-submit'
    );
    btns.forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.12;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.16;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(1.015)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
      });
    });
  }

  function initHyperText() {
    const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const els = document.querySelectorAll('.pass-brand-mark, .brand span, [data-motion-hyper]');
    els.forEach((el) => {
      const original = el.textContent;
      if (!original || original.length > 32) return;
      let running = false;

      el.addEventListener('mouseenter', () => {
        if (running) return;
        running = true;
        let frame = 0;
        const total = Math.max(10, original.length * 3);
        const timer = setInterval(() => {
          frame++;
          const progress = frame / total;
          el.textContent = original
            .split('')
            .map((ch, i) => {
              if (ch === ' ') return ' ';
              if (i / original.length < progress) return original[i];
              return CHARS[Math.floor(Math.random() * CHARS.length)];
            })
            .join('');
          if (frame >= total) {
            clearInterval(timer);
            el.textContent = original;
            running = false;
          }
        }, 28);
      });
    });
  }

  function initPointerSpotlight() {
    if (isTouch) return;
    const SELECTOR =
      '.profile-card, .stat-card, .plan-card, .share-card, .card-mock, .showcase-card-item, .feature, .plan, .vynk-public a.block-link, .vynk-public .block-wa, .vynk-public .bento-rich-card, .vynk-public .pass-hero';
    let rafId = 0;
    let lastEvent = null;

    document.addEventListener(
      'pointermove',
      (e) => {
        lastEvent = e;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const ev = lastEvent;
          if (!ev || !ev.target || typeof ev.target.closest !== 'function') return;
          const card = ev.target.closest(SELECTOR);
          if (!card) return;
          const r = card.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const x = (((ev.clientX - r.left) / r.width) * 100).toFixed(1) + '%';
          const y = (((ev.clientY - r.top) / r.height) * 100).toFixed(1) + '%';
          card.style.setProperty('--mx', x);
          card.style.setProperty('--my', y);
        });
      },
      { passive: true }
    );
  }

  // Codearia Particles / GravityStars subtle canvas for dark hero/auth sections
  function initAmbientParticles() {
    const hosts = document.querySelectorAll('.final#auth, #showcase');
    hosts.forEach((host) => {
      if (host.querySelector('.vynk-ambient-canvas')) return;
      if (getComputedStyle(host).position === 'static') {
        host.style.position = 'relative';
      }
      const canvas = document.createElement('canvas');
      canvas.className = 'vynk-ambient-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:0.55;';
      host.prepend(canvas);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let w = 0;
      let h = 0;
      const dots = Array.from({ length: 28 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.9 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.00035,
        vy: (Math.random() - 0.5) * 0.00035,
        a: 0.25 + Math.random() * 0.55,
      }));

      function resize() {
        const rect = host.getBoundingClientRect();
        w = Math.max(1, Math.floor(rect.width));
        h = Math.max(1, Math.floor(rect.height));
        canvas.width = w;
        canvas.height = h;
      }
      resize();
      window.addEventListener('resize', resize, { passive: true });

      let visible = true;
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => {
          visible = !!e?.isIntersecting;
        }).observe(host);
      }

      function tick() {
        if (visible && w && h) {
          ctx.clearRect(0, 0, w, h);
          for (const d of dots) {
            d.x = (d.x + d.vx + 1) % 1;
            d.y = (d.y + d.vy + 1) % 1;
            ctx.beginPath();
            ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${d.a})`;
            ctx.fill();
          }
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function boot() {
    initWaveReveal();
    initTiltCards();
    initMagneticButtons();
    initHyperText();
    initPointerSpotlight();
    initAmbientParticles();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
