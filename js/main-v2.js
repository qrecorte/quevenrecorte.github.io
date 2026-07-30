/* =======================================================
   QUEVENRECORTE.GITHUB.IO — v2.0 Main JavaScript
   Hardware Meets AI — Interactive Layer
   ======================================================= */

'use strict';

/* ── 1. CURSOR GLOW ──────────────────────────────────── */
(function initCursorGlow() {
  const glow = document.getElementById('cursor-glow');
  if (!glow || window.matchMedia('(pointer: coarse)').matches) {
    if (glow) glow.style.display = 'none';
    return;
  }
  let mx = -500, my = -500;
  let cx = -500, cy = -500;
  let raf;

  document.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
  });

  function lerp(a, b, t) { return a + (b - a) * t; }

  function update() {
    cx = lerp(cx, mx, 0.08);
    cy = lerp(cy, my, 0.08);
    glow.style.left = cx + 'px';
    glow.style.top  = cy + 'px';
    raf = requestAnimationFrame(update);
  }
  update();
})();

/* ── 2. HERO CANVAS — PCB CIRCUIT ANIMATION ──────────── */
(function initHeroCanvas() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W, H, nodes, edges, particles;
  const NODE_COUNT = window.innerWidth < 768 ? 28 : 52;
  const EDGE_PROB  = 0.08;
  const PARTICLE_COUNT = 18;

  function resize() {
    W = canvas.width  = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
    build();
  }

  function randRange(min, max) { return Math.random() * (max - min) + min; }

  function build() {
    // Generate nodes on a loose grid with jitter
    nodes = [];
    const cols = Math.round(Math.sqrt(NODE_COUNT * (W / H)));
    const rows = Math.round(NODE_COUNT / cols);
    const cw = W / cols;
    const ch = H / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        nodes.push({
          x: c * cw + randRange(cw * 0.1, cw * 0.9),
          y: r * ch + randRange(ch * 0.1, ch * 0.9),
          r: randRange(1.5, 3.5),
          pulse: randRange(0, Math.PI * 2),
          pulseSpeed: randRange(0.02, 0.06),
          type: Math.random() < 0.15 ? 'hub' : 'node',
        });
      }
    }

    // Build edges using proximity threshold
    edges = [];
    const threshold = Math.min(W, H) * 0.28;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < threshold && Math.random() < EDGE_PROB + (threshold - dist) / threshold * 0.12) {
          // Make edges only horizontal/vertical (PCB style) 50% of the time
          const style = Math.random() < 0.5 ? 'ortho' : 'direct';
          edges.push({
            a: i, b: j, dist,
            style,
            progress: 0,
            speed: randRange(0.003, 0.008),
            active: Math.random() < 0.3,
            activeTimer: randRange(0, 200),
          });
        }
      }
    }

    // Travelling particles along edges
    particles = [];
    for (let k = 0; k < PARTICLE_COUNT; k++) {
      spawnParticle(particles, edges);
    }
  }

  function spawnParticle(particles, edges) {
    if (!edges.length) return;
    const edge = edges[Math.floor(Math.random() * edges.length)];
    particles.push({
      edge: edge,
      t: 0,
      speed: randRange(0.006, 0.018),
      dir: Math.random() < 0.5 ? 1 : -1,
      color: Math.random() < 0.7 ? '#00d4ff' : '#f59e0b',
      size: randRange(1.5, 3),
    });
  }

  function lerpPoint(ax, ay, bx, by, t) {
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
  }

  function getEdgePoint(edge, t) {
    const a = nodes[edge.a];
    const b = nodes[edge.b];
    if (edge.style === 'ortho') {
      // L-shaped: go horizontal then vertical at midpoint
      if (t < 0.5) {
        const tt = t * 2;
        return { x: a.x + (b.x - a.x) * tt, y: a.y };
      } else {
        const tt = (t - 0.5) * 2;
        return { x: b.x, y: a.y + (b.y - a.y) * tt };
      }
    }
    return lerpPoint(a.x, a.y, b.x, b.y, t);
  }

  function drawEdge(edge, alpha) {
    const a = nodes[edge.a];
    const b = nodes[edge.b];
    ctx.beginPath();
    ctx.strokeStyle = `rgba(0, 180, 220, ${alpha})`;
    ctx.lineWidth = 0.8;

    if (edge.style === 'ortho') {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  let frame = 0;

  function draw() {
    ctx.clearRect(0, 0, W, H);
    frame++;

    // Draw edges
    for (const edge of edges) {
      drawEdge(edge, 0.12 + (edge.active ? 0.08 : 0));

      // Active pulse on some edges
      if (edge.active) {
        edge.activeTimer--;
        if (edge.activeTimer <= 0) {
          edge.active = false;
          edge.activeTimer = randRange(120, 400);
        }
      } else {
        edge.activeTimer--;
        if (edge.activeTimer <= 0) {
          edge.active = true;
          edge.activeTimer = randRange(40, 120);
        }
      }
    }

    // Draw nodes
    for (const node of nodes) {
      node.pulse += node.pulseSpeed;
      const pulseFactor = 0.5 + 0.5 * Math.sin(node.pulse);
      const r = node.r;

      // Glow
      if (node.type === 'hub') {
        const grad = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 6);
        grad.addColorStop(0, `rgba(0,212,255,${0.15 * pulseFactor})`);
        grad.addColorStop(1, 'rgba(0,212,255,0)');
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 6, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Core
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fillStyle = node.type === 'hub'
        ? `rgba(0,212,255,${0.7 + 0.3 * pulseFactor})`
        : `rgba(0,160,200,${0.3 + 0.2 * pulseFactor})`;
      ctx.fill();

      // Ring
      if (node.type === 'hub') {
        ctx.beginPath();
        ctx.arc(node.x, node.y, r + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0,212,255,${0.2 * pulseFactor})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Draw particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += p.speed * p.dir;

      if (p.t > 1 || p.t < 0) {
        particles.splice(i, 1);
        spawnParticle(particles, edges);
        continue;
      }

      const pos = getEdgePoint(p.edge, p.t);

      // Particle trail
      const trailLen = 5;
      for (let t = 0; t < trailLen; t++) {
        const tp = Math.max(0, Math.min(1, p.t - p.speed * p.dir * t * 2));
        const trailPos = getEdgePoint(p.edge, tp);
        const alpha = (1 - t / trailLen) * 0.7;
        ctx.beginPath();
        ctx.arc(trailPos.x, trailPos.y, p.size * (1 - t / trailLen * 0.7), 0, Math.PI * 2);
        ctx.fillStyle = p.color === '#00d4ff'
          ? `rgba(0,212,255,${alpha})`
          : `rgba(245,158,11,${alpha})`;
        ctx.fill();
      }

      // Particle head
      const grad = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, p.size * 3);
      grad.addColorStop(0, p.color === '#00d4ff' ? 'rgba(0,212,255,0.9)' : 'rgba(245,158,11,0.9)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size * 3, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => {
    clearTimeout(window._canvasResizeTimer);
    window._canvasResizeTimer = setTimeout(resize, 200);
  });

  resize();
  draw();
})();

/* ── 3. TYPED TEXT ANIMATION ─────────────────────────── */
(function initTyped() {
  const el = document.getElementById('typed-text');
  if (!el) return;

  const phrases = [
    'PCB Designer',
    'Hardware Engineer',
    'Vibe Coder',
    'RF Circuit Specialist',
    'IoT Developer',
    'qCode Systems Founder',
    'System Builder',
  ];

  let phraseIdx = 0;
  let charIdx = 0;
  let isDeleting = false;
  let paused = false;

  function type() {
    const current = phrases[phraseIdx];
    if (isDeleting) {
      charIdx--;
    } else {
      charIdx++;
    }

    el.textContent = current.substring(0, charIdx);

    let delay = isDeleting ? 60 : 110;

    if (!isDeleting && charIdx === current.length) {
      delay = 2000;
      isDeleting = true;
    } else if (isDeleting && charIdx === 0) {
      isDeleting = false;
      phraseIdx = (phraseIdx + 1) % phrases.length;
      delay = 400;
    }

    setTimeout(type, delay);
  }

  setTimeout(type, 1000);
})();

/* ── 4. NAVIGATION ───────────────────────────────────── */
(function initNav() {
  const nav       = document.getElementById('nav');
  const toggle    = document.getElementById('nav-toggle');
  const drawer    = document.getElementById('nav-drawer');
  const drawerLinks = drawer ? drawer.querySelectorAll('.nav-link') : [];

  // Scrolled state
  function updateNav() {
    if (!nav) return;
    if (window.scrollY > 20) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }
  window.addEventListener('scroll', updateNav, { passive: true });
  updateNav();

  // Mobile toggle
  if (toggle && drawer) {
    toggle.addEventListener('click', () => {
      const open = toggle.classList.toggle('open');
      drawer.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open);
    });

    drawerLinks.forEach(link => {
      link.addEventListener('click', () => {
        toggle.classList.remove('open');
        drawer.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Active link on scroll
  const sections = document.querySelectorAll('section[id], header[id]');
  const navLinks = document.querySelectorAll('#nav .nav-link[href^="#"], #nav-drawer .nav-link[href^="#"]');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
        });
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  sections.forEach(s => observer.observe(s));
})();

/* ── 5. SCROLL REVEAL ────────────────────────────────── */
(function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -60px 0px' });

  els.forEach(el => observer.observe(el));
})();

/* ── 6. PORTFOLIO FILTER ─────────────────────────────── */
(function initPortfolioFilter() {
  const filterBtns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.portfolio-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.dataset.filter;

      cards.forEach(card => {
        const cats = card.dataset.category || '';
        if (filter === 'all' || cats.includes(filter)) {
          card.classList.remove('hidden');
          // Stagger re-appearance
          card.style.animationDelay = '';
        } else {
          card.classList.add('hidden');
        }
      });
    });
  });
})();

/* ── 7. PORTFOLIO MODALS ─────────────────────────────── */
(function initModals() {
  const overlay = document.getElementById('modal-overlay');
  const panel   = document.getElementById('modal-panel');
  if (!overlay || !panel) return;

  const imgEl     = panel.querySelector('#modal-img');
  const catEl     = panel.querySelector('#modal-cat');
  const titleEl   = panel.querySelector('#modal-title');
  const descEl    = panel.querySelector('#modal-desc');
  const dateEl    = panel.querySelector('#modal-date');
  const serviceEl = panel.querySelector('#modal-service');
  const catMetaEl = panel.querySelector('#modal-cat-meta');

  function openModal(data) {
    imgEl.src         = data.img;
    imgEl.alt         = data.title;
    catEl.textContent = data.category;
    titleEl.textContent = data.title;
    descEl.textContent  = data.desc;
    dateEl.textContent  = data.date;
    serviceEl.textContent = data.service;
    catMetaEl.textContent = data.category;

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  // Open on card click
  document.querySelectorAll('.portfolio-card').forEach(card => {
    card.addEventListener('click', () => {
      openModal({
        img:      card.dataset.img,
        title:    card.dataset.title,
        category: card.dataset.category,
        desc:     card.dataset.desc,
        date:     card.dataset.date,
        service:  card.dataset.service,
      });
    });
  });

  // Close
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
})();

/* ── 8. SKILL BAR ANIMATION ──────────────────────────── */
(function initSkillBars() {
  const bars = document.querySelectorAll('.skill-fill[data-pct]');
  if (!bars.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const pct = bar.dataset.pct;
        setTimeout(() => { bar.style.width = pct + '%'; }, 150);
        observer.unobserve(bar);
      }
    });
  }, { rootMargin: '0px 0px -80px 0px' });

  bars.forEach(bar => observer.observe(bar));
})();

/* ── 9. SMOOTH SCROLL ────────────────────────────────── */
(function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
})();

/* ── 10. CONTACT FORM ────────────────────────────────── */
(function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  // FormSubmit handles submission; just add visual feedback
  form.addEventListener('submit', () => {
    const btn = form.querySelector('.btn-submit');
    if (btn) {
      btn.textContent = 'Sending…';
      btn.disabled = true;
    }
  });
})();
