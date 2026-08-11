/* ==========================================================================
   ACCESSIFIX - INTERACTIVE INTERFACE ENGINE & DEMO STATE MACHINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initAnnouncementClose();
  initInteractiveDemo();
  initAudienceTabs();
  initFaqAccordions();
  initSmoothScroll();
  initCounterAnimations();
  initCard3DTilt();
  initGeminiScrollBehavior();
  initCursorSpotlight();
  initCardMouseSpotlight();
  initHeroLiveSimulation();
});

/* --------------------------------------------------------------------------
   0. DeepMind Gemini Scroll-Morphing & Progress Beam Handler
   -------------------------------------------------------------------------- */
function initGeminiScrollBehavior() {
  const navbar = document.getElementById('navbar');
  const scrollBeam = document.getElementById('scroll-progress-beam');
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = Array.from(document.querySelectorAll('section[id]'));

  function updateActiveNavOnScroll() {
    const scrollY = window.scrollY;

    /* Morph navbar into floating capsule when scrolled past 40px */
    if (scrollY > 40) {
      if (navbar) navbar.classList.add('scrolled');
    } else if (scrollY < 10) {
      if (navbar) navbar.classList.remove('scrolled');
    }

    /* Scroll progress beam calculation */
    const winScroll = document.documentElement.scrollTop || document.body.scrollTop;
    const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const scrolled = (winScroll / height) * 100;
    if (scrollBeam) {
      scrollBeam.style.width = scrolled + '%';
    }

    /* Sequential scroll highlighting based on viewport scroll position */
    let currentSectionId = '';
    const scrollPosition = scrollY + 160;

    sections.forEach(section => {
      const sectionTop = section.offsetTop;
      const sectionHeight = section.offsetHeight;
      if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
        currentSectionId = section.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (href === `#${currentSectionId}`) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  window.addEventListener('scroll', updateActiveNavOnScroll);
  updateActiveNavOnScroll();
}

/* --------------------------------------------------------------------------
   0. 3D Card Balancing Tilt Handler
   -------------------------------------------------------------------------- */
function initCard3DTilt() {
  const card = document.querySelector('.hero-dashboard-preview');
  if (!card) return;

  const baseRotateY = -12;
  const baseRotateX = 6;
  const baseRotateZ = 1.5;

  // Immediately apply default 3D tilt depth state on load
  card.style.transform = `perspective(1200px) rotateY(${baseRotateY}deg) rotateX(${baseRotateX}deg) rotateZ(${baseRotateZ}deg)`;

  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const deltaX = ((y - centerY) / centerY) * -4;
    const deltaY = ((x - centerX) / centerX) * 4;

    card.style.transform = `perspective(1200px) rotateY(${(baseRotateY + deltaY).toFixed(2)}deg) rotateX(${(baseRotateX + deltaX).toFixed(2)}deg) rotateZ(${baseRotateZ}deg)`;
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = `perspective(1200px) rotateY(${baseRotateY}deg) rotateX(${baseRotateX}deg) rotateZ(${baseRotateZ}deg)`;
  });
}

/* --------------------------------------------------------------------------
   0. Announcement Bar Close Handler
   -------------------------------------------------------------------------- */
function initAnnouncementClose() {
  const closeBtn = document.getElementById('close-announcement-btn');
  const bar = document.getElementById('announcement-bar');
  if (closeBtn && bar) {
    closeBtn.addEventListener('click', () => {
      bar.style.opacity = '0';
      setTimeout(() => {
        bar.style.display = 'none';
      }, 300);
    });
  }
}

/* --------------------------------------------------------------------------
   1. Interactive Live Demo State Machine (Hackathon Winning Feature)
   -------------------------------------------------------------------------- */
function initInteractiveDemo() {
  const steps = [
    { num: 1, element: document.getElementById('demo-step-1') },
    { num: 2, element: document.getElementById('demo-step-2') },
    { num: 3, element: document.getElementById('demo-step-3') },
    { num: 4, element: document.getElementById('demo-step-4') },
    { num: 5, element: document.getElementById('demo-step-5') },
    { num: 6, element: document.getElementById('demo-step-6') }
  ];

  const stepperItems = document.querySelectorAll('.step-item');
  const demoUrlInput = document.getElementById('demo-url-input');
  const startAuditBtn = document.getElementById('start-audit-btn');
  const scanProgressBar = document.getElementById('scan-progress-bar');
  const scanStatusText = document.getElementById('scan-status-text');

  let currentStep = 1;

  function showStep(stepNumber) {
    currentStep = stepNumber;
    
    // Update stepper UI and ARIA attributes
    stepperItems.forEach((item, index) => {
      const stepIdx = index + 1;
      item.classList.remove('active', 'completed');
      if (stepIdx < stepNumber) {
        item.classList.add('completed');
        item.setAttribute('aria-selected', 'false');
      } else if (stepIdx === stepNumber) {
        item.classList.add('active');
        item.setAttribute('aria-selected', 'true');
      } else {
        item.setAttribute('aria-selected', 'false');
      }
    });

    // Update views
    steps.forEach(step => {
      if (step.element) {
        if (step.num === stepNumber) {
          step.element.classList.add('active');
        } else {
          step.element.classList.remove('active');
        }
      }
    });
  }

  // Allow clicking and keyboard navigation on stepper steps
  stepperItems.forEach((item, index) => {
    item.addEventListener('click', () => {
      showStep(index + 1);
    });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showStep(index + 1);
      }
    });
  });

  // Redirect handler to Audit Workbench page
  function redirectToAuditWorkbench(url) {
    const heroInput = document.getElementById('hero-url-input');
    const demoInput = document.getElementById('demo-url-input');

    let target = url && typeof url === 'string' && url.trim() ? url.trim() : '';

    if (!target && heroInput && heroInput.value && heroInput.value.trim()) {
      target = heroInput.value.trim();
    }
    if (!target && demoInput && demoInput.value && demoInput.value.trim()) {
      target = demoInput.value.trim();
    }

    if (!target) {
      if (heroInput) heroInput.focus();
      return;
    }

    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      target = 'https://' + target;
    }

    try {
      sessionStorage.setItem('accessifix_target_url', target);
    } catch (e) {}

    window.location.href = `audit.html?url=${encodeURIComponent(target)}`;
  }

  const heroFormElement = document.getElementById('hero-url-form-element');
  const demoFormElement = document.getElementById('demo-url-form-element');
  const heroAuditCta = document.getElementById('hero-audit-cta');
  const heroUrlInput = document.getElementById('hero-url-input');

  if (heroFormElement) {
    heroFormElement.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = heroUrlInput ? heroUrlInput.value : '';
      redirectToAuditWorkbench(val);
    });
  }

  if (heroAuditCta) {
    heroAuditCta.addEventListener('click', (e) => {
      e.preventDefault();
      const val = heroUrlInput ? heroUrlInput.value : '';
      redirectToAuditWorkbench(val);
    });
  }

  if (demoFormElement) {
    demoFormElement.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = demoUrlInput ? demoUrlInput.value : '';
      redirectToAuditWorkbench(val);
    });
  }

  if (startAuditBtn) {
    startAuditBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const val = demoUrlInput ? demoUrlInput.value : '';
      redirectToAuditWorkbench(val);
    });
  }

  function updateLiveUrlDisplay(val) {
    const demoUrlDisplay = document.getElementById('demo-url-display');
    if (demoUrlDisplay) {
      demoUrlDisplay.textContent = val.trim() ? val.trim() : 'https://your-domain.com';
    }
  }

  if (demoUrlInput) {
    demoUrlInput.addEventListener('input', (e) => {
      updateLiveUrlDisplay(e.target.value);
    });
  }

  if (heroUrlInput) {
    heroUrlInput.addEventListener('input', (e) => {
      updateLiveUrlDisplay(e.target.value);
      if (demoUrlInput) demoUrlInput.value = e.target.value;
    });
  }

  const sampleButtons = document.querySelectorAll('.sample-url-btn');
  sampleButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const url = e.target.getAttribute('data-url');
      if (demoUrlInput) demoUrlInput.value = url;
      updateLiveUrlDisplay(url);
      redirectToAuditWorkbench(url);
    });
  });

  function runScanSimulation() {
    const enteredUrl = (demoUrlInput && demoUrlInput.value.trim()) ? demoUrlInput.value.trim() : 'https://your-domain.com';
    updateLiveUrlDisplay(enteredUrl);

    showStep(2);
    let progress = 0;
    
    const statusMessages = [
      "Connecting Playwright Chromium headless engine...",
      "Executing axe-core WCAG 2.2 accessibility rule set...",
      "Capturing DOM tree snapshot and interactive states...",
      "Clustering 41 violations into shared component nodes...",
      "Root cause identified: src/components/Button.tsx"
    ];

    const interval = setInterval(() => {
      progress += 20;
      if (scanProgressBar) scanProgressBar.style.width = progress + '%';
      
      const msgIndex = Math.min(Math.floor(progress / 25), statusMessages.length - 1);
      if (scanStatusText) scanStatusText.textContent = statusMessages[msgIndex];

      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          showStep(3); // Show Audit Results
        }, 500);
      }
    }, 400);
  }

  // Step 3 Actions: View Root Cause
  const viewRootCauseBtn = document.getElementById('view-root-cause-btn');
  if (viewRootCauseBtn) {
    viewRootCauseBtn.addEventListener('click', () => showStep(4));
  }

  // Step 4 Actions: Generate AI Patch
  const generatePatchBtn = document.getElementById('generate-patch-btn');
  if (generatePatchBtn) {
    generatePatchBtn.addEventListener('click', () => showStep(5));
  }

  // Step 5 Actions: Approve & Apply
  const approvePatchBtn = document.getElementById('approve-patch-btn');
  if (approvePatchBtn) {
    approvePatchBtn.addEventListener('click', () => {
      const applyBtnText = document.getElementById('apply-btn-text');
      if (applyBtnText) applyBtnText.textContent = "Applying Diff & Rescanning...";
      setTimeout(() => {
        showStep(6); // Final rescan result (98/100 score)
      }, 1000);
    });
  }

  // Step 6 Reset
  const resetDemoBtn = document.getElementById('reset-demo-btn');
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', () => showStep(1));
  }
}

/* --------------------------------------------------------------------------
   2. Audience Tab Switcher (Developer, Agency, Enterprise)
   -------------------------------------------------------------------------- */
function initAudienceTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  function switchTab(btn) {
    const targetTab = btn.getAttribute('data-tab');

    tabBtns.forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });

    tabContents.forEach(c => {
      c.classList.remove('active');
    });

    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    const activeContent = document.getElementById(`tab-${targetTab}`);
    if (activeContent) {
      activeContent.classList.add('active');
    }
  }

  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => switchTab(btn));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchTab(btn);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextBtn = tabBtns[(idx + 1) % tabBtns.length];
        nextBtn.focus();
        switchTab(nextBtn);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevBtn = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
        prevBtn.focus();
        switchTab(prevBtn);
      }
    });
  });
}

/* --------------------------------------------------------------------------
   3. FAQ Accordion Engine
   -------------------------------------------------------------------------- */
function initFaqAccordions() {
  const faqQuestions = document.querySelectorAll('.faq-question');

  faqQuestions.forEach(btn => {
    btn.setAttribute('aria-expanded', 'false');

    function toggleFaq() {
      const item = btn.parentElement;
      const isActive = item.classList.contains('active');

      // Close all accordions
      document.querySelectorAll('.faq-question').forEach(q => {
        q.setAttribute('aria-expanded', 'false');
        if (q.parentElement) q.parentElement.classList.remove('active');
      });

      // Open clicked item if it was closed
      if (!isActive) {
        item.classList.add('active');
        btn.setAttribute('aria-expanded', 'true');
      }
    }

    btn.addEventListener('click', toggleFaq);
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFaq();
      }
    });
  });
}

/* --------------------------------------------------------------------------
   4. Smooth Scrolling
   -------------------------------------------------------------------------- */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const href = this.getAttribute('href');
      if (href !== '#') {
        e.preventDefault();
        const target = document.querySelector(href);
        if (target) {
          target.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }
      }
    });
  });
}

/* --------------------------------------------------------------------------
   5. Number Counter Animation on Scroll
   -------------------------------------------------------------------------- */
function initCounterAnimations() {
  const counterElements = document.querySelectorAll('.counter-val');
  let animated = false;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !animated) {
        animated = true;
        counterElements.forEach(counter => {
          const target = parseInt(counter.getAttribute('data-target'), 10);
          let current = 0;
          const step = Math.ceil(target / 40);
          const timer = setInterval(() => {
            current += step;
            if (current >= target) {
              counter.textContent = target;
              clearInterval(timer);
            } else {
              counter.textContent = current;
            }
          }, 30);
        });
      }
    });
  }, { threshold: 0.5 });

  const counterSection = document.querySelector('.comparison-section');
  if (counterSection) observer.observe(counterSection);
}

/* --------------------------------------------------------------------------
   6. Interactive Cursor Spotlight & Dynamic Card Mouse Tracking (Respects Reduced Motion)
   -------------------------------------------------------------------------- */
function initCursorSpotlight() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const spotlight = document.createElement('div');
  spotlight.className = 'cursor-spotlight';
  document.body.appendChild(spotlight);

  window.addEventListener('mousemove', (e) => {
    spotlight.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
  }, { passive: true });
}

function initCardMouseSpotlight() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cards = document.querySelectorAll('.bento-card, .problem-card, .linear-card, .btn-neon, .btn-secondary');
  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);
    }, { passive: true });
  });
}

/* --------------------------------------------------------------------------
   7. Guildly-Style Animated Live Hero Preview Simulation Loop
   -------------------------------------------------------------------------- */
function initHeroLiveSimulation() {
  const statusText = document.getElementById('hero-status-text');
  const progressBar = document.getElementById('hero-live-progress');
  const stepBadge = document.getElementById('hero-step-badge');
  const stepDetail = document.getElementById('hero-step-detail');
  const termStatus = document.getElementById('hero-term-status');
  const termBody = document.getElementById('hero-terminal-body');

  if (!statusText || !progressBar) return;

  const diffHtml = `
    <div class="term-line remove">- &lt;button class="btn-primary" onClick={handleClick}&gt;</div>
    <div class="term-line add">+ &lt;button class="btn-primary" aria-label="Submit Form" onClick={handleClick}&gt;</div>
  `;

  const states = [
    {
      status: "AI Agent: Crawling DOM nodes...",
      progress: "25%",
      badge: '<i class="fa-solid fa-spider" aria-hidden="true"></i> Playwright Headless Crawler',
      detail: '<code>https://your-domain.com</code> &rarr; <span style="color: var(--accent-blue);">Auditing 38 pages...</span>',
      termStatus: '<i class="fa-solid fa-rotate fa-spin" aria-hidden="true"></i> Auditing...',
      termBody: '<div style="color: var(--text-muted); padding: 6px 0;"><i class="fa-solid fa-circle-notch fa-spin"></i> Scanning DOM tree & interactive button elements...</div>'
    },
    {
      status: "AI Agent: Analyzing 421 violations...",
      progress: "50%",
      badge: '<i class="fa-solid fa-wheelchair" aria-hidden="true"></i> axe-core WCAG 2.2 Engine',
      detail: '<code>421 DOM errors</code> &rarr; <span style="color: #f87171;">Button component missing ARIA</span>',
      termStatus: '<i class="fa-solid fa-rotate fa-spin" aria-hidden="true"></i> Clustering...',
      termBody: '<div style="color: #f87171; padding: 6px 0;"><i class="fa-solid fa-triangle-exclamation"></i> 421 DOM violations detected across 38 pages</div>'
    },
    {
      status: "AI Agent: Root Cause Identified!",
      progress: "75%",
      badge: '<i class="fa-solid fa-brain" aria-hidden="true"></i> Component Root Cause Isolation',
      detail: '<code>src/components/Button.tsx</code> &rarr; <span style="color: var(--accent-teal);">41 errors traced to 1 file</span>',
      termStatus: '<i class="fa-solid fa-code" aria-hidden="true"></i> Isolated',
      termBody: '<div style="color: var(--accent-blue); padding: 6px 0;"><i class="fa-solid fa-diagram-project"></i> Traced 421 DOM errors &rarr; src/components/Button.tsx</div>'
    },
    {
      status: "AI Agent: Generating Code Patch...",
      progress: "90%",
      badge: '<i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> DeepMind Gemini AI Engine',
      detail: '<code>src/components/Button.tsx</code> &rarr; <span style="color: var(--accent-cyan);">Generating safe diff...</span>',
      termStatus: '<i class="fa-solid fa-rotate fa-spin" aria-hidden="true"></i> Generating...',
      termBody: diffHtml
    },
    {
      status: "✓ Patch Ready — 98/100 Verified Score",
      progress: "100%",
      badge: '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Automated Rescan Proof Passed',
      detail: '<code>src/components/Button.tsx</code> &rarr; <span style="color: var(--accent-green); font-weight: 700;">41 violations resolved with 1 patch</span>',
      termStatus: '<i class="fa-solid fa-check" aria-hidden="true"></i> Verified & PR Ready',
      termBody: diffHtml
    }
  ];

  let currentIndex = 0;

  function renderState(idx) {
    const currentState = states[idx];
    if (statusText) statusText.textContent = currentState.status;
    if (progressBar) progressBar.style.width = currentState.progress;
    if (stepBadge) stepBadge.innerHTML = currentState.badge;
    if (stepDetail) stepDetail.innerHTML = currentState.detail;
    if (termStatus) termStatus.innerHTML = currentState.termStatus;
    if (termBody) termBody.innerHTML = currentState.termBody;
  }

  // Render Step 0 immediately on load
  renderState(0);

  setInterval(() => {
    currentIndex = (currentIndex + 1) % states.length;
    renderState(currentIndex);
  }, 2500);
}

/* --------------------------------------------------------------------------
   8. Automated Hero Background Image Rotator (Cycles all assets images every 3s)
   -------------------------------------------------------------------------- */
function initHeroBackgroundRotator() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const bg1 = document.getElementById('hero-bg-1');
  const bg2 = document.getElementById('hero-bg-2');
  if (!bg1 || !bg2) return;

  const images = [
    './assets/6ewY89ZebvlbNMNTUKAGLMXPyE.png',
    './assets/bioluminescence-1920x1080-25836.jpg',
    './assets/glossy-black-background-3d-art-1920x1080-7631.jpg',
    './assets/iridescent-spheres-1920x1080-26346.jpg',
    './assets/microsoft-surface-1920x1080-26735.jpg',
    './assets/oneplus-8-pro-stock-qhd-2020-1920x1080-504.jpg'
  ];

  let currentIndex = 0;
  let activeLayer = bg1;
  let hiddenLayer = bg2;

  setInterval(() => {
    currentIndex = (currentIndex + 1) % images.length;
    const nextImage = images[currentIndex];

    hiddenLayer.style.backgroundImage = `url('${nextImage}')`;
    hiddenLayer.classList.add('hero-bg-active');
    activeLayer.classList.remove('hero-bg-active');

    // Swap active layer reference
    const temp = activeLayer;
    activeLayer = hiddenLayer;
    hiddenLayer = temp;
  }, 3000);
}
