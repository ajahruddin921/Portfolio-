/* ==========================================================================
   AJAHRUDDIN PORTFOLIO — MAIN INTERACTION CONTROLLER
   GSAP/ScrollTrigger + fallback observer, Accordion, Spotlight cards,
   Magnetic CTAs, Case Notes Modal, Clipboard Toast, Mobile Navigation
   ========================================================================== */

(function () {
  'use strict';

  const EMAIL = 'ajjubhaibhonu@gmail.com';

  /* ------------------------------------------------------------------------
     Project Case Notes Data (Zero placeholder copy)
     ------------------------------------------------------------------------ */
  const PROJECT_DATA = {
    dimagrush: {
      eyebrow: '01 / LIVE PROGRESSIVE WEB APP',
      title: 'DimagRush',
      summary:
        'A dark glassmorphic study and quiz PWA built for daily consistency across PCM, PCB, Government exam, and Language tracks. Synced in real time with Firebase and powered by Gemini API for adaptive practice.',
      highlights: [
        'Multi-track curriculum covering PCM, PCB, Govt, and Language learners with structured daily sessions.',
        'Gamified retention engine featuring daily streaks, XP leveling, and instant accuracy feedback.',
        'Installable offline-ready Progressive Web App deployed on Cloudflare Workers with Firebase sync.',
      ],
      tags: ['PWA', 'Firebase', 'Gemini API', 'Cloudflare Workers', 'JavaScript'],
      liveUrl: 'https://dimagrushai.ajahruddinbhai3.workers.dev/',
    },
    finsight: {
      eyebrow: '02 / FINTECH & AI ANALYTICS',
      title: 'FinSight AI (AI Paisa Saathi)',
      summary:
        'A liquid-glass expense management and personal finance analytics dashboard engineered to make everyday budgeting effortless, backed by a lightweight Cloudflare Worker API.',
      highlights: [
        'Automated budget tracking with clean category breakdowns and trend visualization.',
        'AI Health Score scoring financial discipline and highlighting quick optimization opportunities.',
        'Next-month spending forecast powered by edge logic running on Cloudflare Workers.',
      ],
      tags: ['Cloudflare Workers', 'AI Analytics', 'Glassmorphism', 'HTML5 / CSS3', 'JavaScript'],
      liveUrl: null,
    },
    feelingworld: {
      eyebrow: '03 / WEB COMMERCE & PAYMENTS',
      title: 'Feeling World',
      summary:
        'A fast, mobile-first café ordering web experience designed for frictionless table ordering with integrated QR scanning and instant UPI payment flows.',
      highlights: [
        'Clean digital menu layout engineered for quick browsing and one-tap cart updates on mobile.',
        'Seamless QR & UPI payment workflow tailored for Indian cafés and small businesses.',
        'Zero-bloat static architecture hosted globally on Cloudflare Pages for rapid loading.',
      ],
      tags: ['Cloudflare Pages', 'QR Ordering', 'UPI Flow', 'Responsive UI/UX'],
      liveUrl: null,
    },
    swadeshi: {
      eyebrow: '04 / ARDUINO & IOT PROTOTYPE',
      title: 'Swadeshi: From Local to Global',
      summary:
        'A working hardware and IoT sorting prototype built from the ground up using an Arduino Uno microcontroller, optical sensing, motorized actuation, and live LCD telemetry.',
      highlights: [
        'Controlled by Arduino Uno coordinating IR and color sensors for real-time object detection.',
        'Actuation powered by DC geared motors and micro servos for smooth automated movement.',
        'Integrated 16x2 LCD readout displaying system status and live operational counts.',
      ],
      tags: ['Arduino Uno', 'IR Sensor', 'Color Sensor', 'DC Geared Motor', 'Micro Servo', '16x2 LCD'],
      liveUrl: null,
    },
  };

  /* ------------------------------------------------------------------------
     Header Scroll State, Progress Bar & Active Nav Spy
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const scrollProgress = document.getElementById('scrollProgress');
  const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  function updateScrollUI() {
    const y = window.scrollY || window.pageYOffset;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (y / docH) * 100));

    if (scrollProgress) scrollProgress.style.width = pct.toFixed(2) + '%';
    if (header) header.classList.toggle('is-scrolled', y > 36);

    // Active nav highlight
    let currentId = '';
    for (let i = 0; i < sections.length; i++) {
      const top = sections[i].getBoundingClientRect().top;
      if (top <= 180) currentId = sections[i].id;
    }
    navLinks.forEach((link) => {
      const target = link.getAttribute('href').slice(1);
      link.classList.toggle('is-active', target === currentId);
    });
  }

  window.addEventListener('scroll', updateScrollUI, { passive: true });
  updateScrollUI();

  /* ------------------------------------------------------------------------
     Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  const navToggle = document.getElementById('navToggle');
  const mobileMenu = document.getElementById('mobileMenu');
  const mobileLinks = Array.from(document.querySelectorAll('.mobile-nav-link'));

  function setMenuOpen(open) {
    if (!navToggle || !mobileMenu) return;
    navToggle.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.contains('is-open');
      setMenuOpen(!isOpen);
    });

    mobileLinks.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
  }

  /* ------------------------------------------------------------------------
     Staggered Kinetic Scroll Reveal Animations (GSAP + IO Fallback)
     ------------------------------------------------------------------------ */
  const revealEls = Array.from(document.querySelectorAll('.reveal-up'));
  const staggerGroups = [
    { selector: '.vision-metrics .metric-cell', stagger: 0.08 },
    { selector: '.projects-grid .project-card', stagger: 0.1 },
    { selector: '.accordion-list .accordion-item', stagger: 0.07 },
  ];
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function applyStaggerChildrenFallback() {
    staggerGroups.forEach(({ selector, stagger }) => {
      const items = Array.from(document.querySelectorAll(selector));
      items.forEach((item, idx) => {
        item.classList.add('stagger-item');
        item.style.setProperty('--stagger-delay', (idx * stagger).toFixed(2) + 's');
      });
    });
  }

  function revealFallback() {
    applyStaggerChildrenFallback();
    const allTargets = Array.from(document.querySelectorAll('.reveal-up, .stagger-item'));
    if (!('IntersectionObserver' in window)) {
      allTargets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -28px 0px' }
    );
    allTargets.forEach((el) => observer.observe(el));
  }

  if (prefersReduced) {
    revealEls.forEach((el) => el.classList.add('is-revealed'));
  } else if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);

    // Primary section & block reveals
    revealEls.forEach((el) => {
      // Skip cards handled by dedicated stagger batch below
      if (el.classList.contains('project-card')) return;
      window.gsap.fromTo(
        el,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          onStart: () => el.classList.add('is-revealed'),
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        }
      );
    });

    // Staggered kinetic reveals for stats, project cards & service accordion rows
    staggerGroups.forEach(({ selector, stagger }) => {
      const items = Array.from(document.querySelectorAll(selector));
      if (!items.length) return;
      window.gsap.fromTo(
        items,
        { opacity: 0, y: 28, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.68,
          stagger,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          onStart: () => items.forEach((el) => el.classList.add('is-revealed')),
          scrollTrigger: {
            trigger: items[0].parentElement || items[0],
            start: 'top 86%',
            once: true,
          },
        }
      );
    });
  } else {
    revealFallback();
  }

  /* ------------------------------------------------------------------------
     Interactive Services Accordion (01 - 05)
     ------------------------------------------------------------------------ */
  const accordionItems = Array.from(document.querySelectorAll('.accordion-item'));

  accordionItems.forEach((item) => {
    const trigger = item.querySelector('.accordion-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');

      accordionItems.forEach((other) => {
        other.classList.remove('is-open');
        const otherBtn = other.querySelector('.accordion-trigger');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });

      if (willOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ------------------------------------------------------------------------
     Spotlight Radial Glow on Glassmorphic Project Cards
     ------------------------------------------------------------------------ */
  const spotlightCards = Array.from(document.querySelectorAll('.spotlight-card'));
  spotlightCards.forEach((card) => {
    card.addEventListener(
      'mousemove',
      (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', x.toFixed(1) + '%');
        card.style.setProperty('--my', y.toFixed(1) + '%');
      },
      { passive: true }
    );
  });

  /* ------------------------------------------------------------------------
     Magnetic Buttons (Desktop fine pointer only)
     ------------------------------------------------------------------------ */
  if (
    !prefersReduced &&
    window.matchMedia &&
    window.matchMedia('(pointer: fine)').matches
  ) {
    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     Project Case Notes Modal
     ------------------------------------------------------------------------ */
  const modal = document.getElementById('projectModal');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalEyebrow = document.getElementById('modalEyebrow');
  const modalTitle = document.getElementById('modalTitle');
  const modalSummary = document.getElementById('modalSummary');
  const modalHighlights = document.getElementById('modalHighlights');
  const modalTags = document.getElementById('modalTags');
  const modalActions = document.getElementById('modalActions');

  function openProjectModal(key) {
    const data = PROJECT_DATA[key];
    if (!data || !modal) return;

    modalEyebrow.textContent = data.eyebrow;
    modalTitle.textContent = data.title;
    modalSummary.textContent = data.summary;

    modalHighlights.innerHTML = '';
    data.highlights.forEach((h) => {
      const div = document.createElement('div');
      div.className = 'modal-highlight-item';
      div.textContent = h;
      modalHighlights.appendChild(div);
    });

    modalTags.innerHTML = '';
    data.tags.forEach((t) => {
      const span = document.createElement('span');
      span.textContent = t;
      modalTags.appendChild(span);
    });

    modalActions.innerHTML = '';
    if (data.liveUrl) {
      const a = document.createElement('a');
      a.href = data.liveUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'btn btn-primary btn-sm';
      a.textContent = 'Open Live Demo ↗';
      modalActions.appendChild(a);
    }
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost btn-sm';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', closeProjectModal);
    modalActions.appendChild(closeBtn);

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.open-modal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openProjectModal(btn.dataset.project);
    });
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeProjectModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeProjectModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProjectModal();
      setMenuOpen(false);
    }
  });

  /* ------------------------------------------------------------------------
     One-Click Copy Email + Sleek Toast Notification
     ------------------------------------------------------------------------ */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');
  let toastTimer = null;

  function showToast(msg) {
    if (!toast || !toastMessage) return;
    toastMessage.textContent = msg;
    toast.classList.add('is-visible');
    toast.setAttribute('aria-hidden', 'false');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.setAttribute('aria-hidden', 'true');
    }, 2400);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', async () => {
      try {
        await copyText(EMAIL);
        showToast('Email Copied!');
        const label = copyEmailBtn.querySelector('span');
        if (label) {
          const prev = label.textContent;
          label.textContent = 'Copied!';
          window.setTimeout(() => {
            label.textContent = prev;
          }, 1800);
        }
      } catch (err) {
        showToast(EMAIL);
      }
    });
  }
})();
