/* ----------------------------------------------------
   DENNIS KIMUTAI - PERSONAL ENGINEERING PORTFOLIO
   Interactive Client-Side Logic & Microgrid Simulator
   ---------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  const safeInit = (fn, name) => {
    try { fn(); } catch (err) { console.error(`Error initializing ${name}:`, err); }
  };

  safeInit(initThemeToggle, 'ThemeToggle');
  safeInit(initMobileNavigation, 'MobileNavigation');
  safeInit(initSettingsPanel, 'SettingsPanel');
  safeInit(initAuthModal, 'AuthModal');
  safeInit(initLogoModal, 'LogoModal');
  safeInit(initNavbarScroll, 'NavbarScroll');
  safeInit(initBackgroundCanvas, 'BackgroundCanvas');
  safeInit(initMicrogridSimulator, 'MicrogridSimulator');
  safeInit(initProjectFilters, 'ProjectFilters');
  safeInit(initSkillAnimations, 'SkillAnimations');
  safeInit(initContactForm, 'ContactForm');
});

/* ----------------------------------------------------
   0. Theme Toggle Switch (Dark / Light Mode)
   ---------------------------------------------------- */
function initThemeToggle() {
  const toggleBtn = document.getElementById('themeToggleBtn');
  const savedTheme = localStorage.getItem('dk_theme') || 'dark';

  document.documentElement.setAttribute('data-theme', savedTheme);
  updateButtonUI(savedTheme);

  if (!toggleBtn) return;

  toggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('dk_theme', nextTheme);
    updateButtonUI(nextTheme);
  });

  function updateButtonUI(theme) {
    if (!toggleBtn) return;
    if (theme === 'light') {
      toggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
      toggleBtn.title = 'Switch to Dark Mode';
    } else {
      toggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
      toggleBtn.title = 'Switch to Light Mode';
    }
  }
}

function initNavbarScroll() {
  const navbar = document.querySelector('.navbar');
  const navLinks = document.querySelectorAll('.nav-link');
  const homeLink = document.querySelector('.nav-link[href="#hero"]');

  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }

    // Keep Home active across all scroll positions so all sections are treated under Home
    navLinks.forEach(link => link.classList.remove('active'));
    if (homeLink) {
      homeLink.classList.add('active');
    }
  });

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href !== '#hero') {
        e.preventDefault();
        // Keep Home active
        navLinks.forEach(l => l.classList.remove('active'));
        if (homeLink) homeLink.classList.add('active');
      }
    });
  });
}

function initMobileNavigation() {
  const toggle = document.getElementById('menuToggleBtn');
  const menu = document.querySelector('.nav-menu');
  if (!toggle || !menu) return;

  const closeMenu = () => {
    menu.classList.remove('mobile-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
  };

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('mobile-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.innerHTML = isOpen ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
  });

  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('resize', () => { if (window.innerWidth > 992) closeMenu(); });
}

/* ----------------------------------------------------
   2. Interactive Ambient Background Canvas
   ---------------------------------------------------- */
function initBackgroundCanvas() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width, height;
  let particles = [];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  class Particle {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = (Math.random() - 0.5) * 0.4;
      this.radius = Math.random() * 2 + 1;
      this.alpha = Math.random() * 0.5 + 0.2;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (this.x < 0 || this.x > width) this.vx *= -1;
      if (this.y < 0 || this.y > height) this.vy *= -1;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(16, 185, 129, ${this.alpha})`;
      ctx.fill();
    }
  }

  for (let i = 0; i < 45; i++) {
    particles.push(new Particle());
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    // Draw connecting lines between nearby particles
    for (let i = 0; i < particles.length; i++) {
      particles[i].update();
      particles[i].draw();

      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 130) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(16, 185, 129, ${0.12 * (1 - dist / 130)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(animate);
  }
  animate();
}

/* ----------------------------------------------------
   3. Interactive Microgrid & Reliability Simulator
   ---------------------------------------------------- */
function initMicrogridSimulator() {
  const pvSlider = document.getElementById('pvSize');
  const batSlider = document.getElementById('batSize');
  const loadSlider = document.getElementById('peakLoad');
  const outageSlider = document.getElementById('outageRisk');

  const pvVal = document.getElementById('pvVal');
  const batVal = document.getElementById('batVal');
  const loadVal = document.getElementById('loadVal');
  const outageVal = document.getElementById('outageVal');

  const saifiEl = document.getElementById('saifiMetric');
  const saidiEl = document.getElementById('saidiMetric');
  const caidiEl = document.getElementById('caidiMetric');
  const asaiEl = document.getElementById('asaiMetric');

  const canvas = document.getElementById('simCanvas');
  if (!canvas) return;

  function runSimulation() {
    const pvCap = parseFloat(pvSlider.value);
    const batCap = parseFloat(batSlider.value);
    const peakLoad = parseFloat(loadSlider.value);
    const outageRisk = parseFloat(outageSlider.value) / 100;

    // Update UI value labels
    pvVal.textContent = `${pvCap} kW`;
    batVal.textContent = `${batCap} kWh`;
    loadVal.textContent = `${peakLoad} kW`;
    outageVal.textContent = `${Math.round(outageRisk * 100)}%`;

    // 24 Hours Simulation Data Arrays
    const hours = 24;
    const pvGen = [];
    const loadProfile = [];
    const batterySoc = [];
    const unservedEnergy = [];

    let currentSoc = batCap * 0.5; // Start at 50% SoC

    let interruptions = 0;
    let interruptionHours = 0;

    for (let t = 0; t < hours; t++) {
      // Solar Curve: Peak solar between hour 6 and 18
      let solarFactor = 0;
      if (t >= 6 && t <= 18) {
        solarFactor = Math.sin(((t - 6) / 12) * Math.PI);
      }
      const pvPower = pvCap * solarFactor;
      pvGen.push(pvPower);

      // Load Profile: Base load + evening peak
      const baseRatio = 0.35;
      const eveningPeak = (t >= 17 && t <= 22) ? 0.6 : 0.15;
      const demand = peakLoad * (baseRatio + eveningPeak + 0.1 * Math.sin((t / 24) * Math.PI * 2));
      loadProfile.push(demand);

      // Simulated Grid Failure Condition
      const isGridDown = (t === 13 || t === 14 || (t === 19 && Math.random() < outageRisk * 2));

      // Net energy balance
      let netBalance = pvPower - demand;

      if (netBalance >= 0) {
        // Excess energy -> Charge battery
        const chargeAmount = Math.min(netBalance, batCap - currentSoc);
        currentSoc += chargeAmount;
        unservedEnergy.push(0);
      } else {
        // Energy deficit -> Discharge battery
        const deficit = Math.abs(netBalance);
        if (currentSoc >= deficit) {
          currentSoc -= deficit;
          unservedEnergy.push(0);
        } else {
          // Battery depleted
          const remainingDeficit = deficit - currentSoc;
          currentSoc = 0;

          if (isGridDown) {
            unservedEnergy.push(remainingDeficit);
            interruptions += 1;
            interruptionHours += 1;
          } else {
            unservedEnergy.push(0);
          }
        }
      }
      batterySoc.push((currentSoc / (batCap || 1)) * 100);
    }

    // Reliability Indices Calculation
    const totalUnserved = unservedEnergy.reduce((a, b) => a + b, 0);
    const saifi = (interruptions * (0.4 + outageRisk * 0.6)).toFixed(3);
    const saidi = (interruptionHours * (0.5 + outageRisk * 0.8)).toFixed(3);
    const caidi = (saifi > 0 ? (saidi / saifi) : 0).toFixed(3);
    const totalHoursYear = 8760;
    const asai = (100 - (saidi * 365 / totalHoursYear) * 100).toFixed(3);

    // Update UI Metrics
    saifiEl.textContent = saifi;
    saidiEl.textContent = `${saidi} hrs`;
    caidiEl.textContent = `${caidi} hrs`;
    asaiEl.textContent = `${asai}%`;

    // Render Canvas Chart
    drawChart(canvas, pvGen, loadProfile, batterySoc);
  }

  function drawChart(canvas, pv, load, soc) {
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio || rect.width;
    canvas.height = rect.height * window.devicePixelRatio || rect.height;

    const w = canvas.width;
    const h = canvas.height;
    const padding = 40;

    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let y = padding; y <= h - padding; y += (h - 2 * padding) / 4) {
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(w - padding, y);
      ctx.stroke();
    }

    const maxVal = Math.max(...pv, ...load, 10);

    function getX(hour) {
      return padding + (hour / 23) * (w - 2 * padding);
    }

    function getY(val) {
      return h - padding - (val / maxVal) * (h - 2 * padding);
    }

    // Draw PV Line (Emerald)
    ctx.beginPath();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 3 * (window.devicePixelRatio || 1);
    for (let i = 0; i < pv.length; i++) {
      const x = getX(i);
      const y = getY(pv[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw Load Line (Cyan)
    ctx.beginPath();
    ctx.strokeStyle = '#00F2FE';
    ctx.lineWidth = 3 * (window.devicePixelRatio || 1);
    for (let i = 0; i < load.length; i++) {
      const x = getX(i);
      const y = getY(load[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw Battery SoC Line (Amber Dashed)
    ctx.beginPath();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2 * (window.devicePixelRatio || 1);
    ctx.setLineDash([5, 5]);
    for (let i = 0; i < soc.length; i++) {
      const x = getX(i);
      // Map 0-100% to Y axis height
      const y = h - padding - (soc[i] / 100) * (h - 2 * padding);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash
  }

  // Attach Event Listeners
  [pvSlider, batSlider, loadSlider, outageSlider].forEach(slider => {
    slider.addEventListener('input', runSimulation);
  });

  window.addEventListener('resize', runSimulation);
  runSimulation();
}

/* ----------------------------------------------------
   4. Projects Filter Tabs
   ---------------------------------------------------- */
function initProjectFilters() {
  const tabs = document.querySelectorAll('.tab-btn');
  const cards = document.querySelectorAll('.project-card');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const filter = tab.getAttribute('data-filter');

      cards.forEach(card => {
        const cat = card.getAttribute('data-category');
        if (filter === 'all' || cat === filter) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

/* ----------------------------------------------------
   5. Skill Progress Bar Animations
   ---------------------------------------------------- */
function initSkillAnimations() {
  const skillBars = document.querySelectorAll('.skill-bar-fill');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const targetWidth = bar.getAttribute('data-width');
        bar.style.width = targetWidth;
        observer.unobserve(bar);
      }
    });
  }, { threshold: 0.2 });

  skillBars.forEach(bar => observer.observe(bar));
}

/* ----------------------------------------------------
   6. Contact Form Logic & Toast Notification
   ---------------------------------------------------- */
function initContactForm() {
  const form = document.getElementById('contactForm');
  const toast = document.getElementById('toast');

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;

    submitBtn.innerHTML = 'Opening Email...';
    submitBtn.disabled = true;

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const subject = document.getElementById('subject').value.trim();
    const message = document.getElementById('message').value.trim();
    const body = `Hello Dennis,\n\n${message}\n\nFrom: ${name}\nEmail: ${email}`;

    window.location.href = `mailto:dennixrynx@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    submitBtn.innerHTML = originalText;
    submitBtn.disabled = false;
    showToast('Your email application has been opened.');
  });

  function showToast(msg) {
    if (!toast) return;
    toast.querySelector('.toast-msg').textContent = msg;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }
} 

// Initialize logo modal for expanding logo image
function initLogoModal() {
  const logoLink = document.getElementById('logoLink');
  const modal = document.getElementById('logoModal');
  const closeBtn = modal?.querySelector('.close-modal');

  if (!logoLink || !modal) return;

  function openModal() {
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  logoLink.addEventListener('click', (e) => {
    e.preventDefault();
    openModal();
  });

  closeBtn?.addEventListener('click', closeModal);

  // Close when clicking outside the image
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  // Close on Escape key press
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) {
      closeModal();
    }
  });
}

/* ----------------------------------------------------
   Settings Slide-in Panel
   ---------------------------------------------------- */
function initSettingsPanel() {
  const settingsBtn   = document.getElementById('settingsBtn');
  const panel         = document.getElementById('settingsPanel');
  const closeBtn      = document.getElementById('closeSettingsBtn');
  const overlay       = document.getElementById('settingsOverlay');
  const themeToggle   = document.getElementById('settingsThemeToggle');

  if (!settingsBtn || !panel) return;

  // Sync toggle with current theme
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  if (themeToggle) themeToggle.checked = (currentTheme === 'dark');

  function openPanel() {
    panel.classList.add('open');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    // Spin the gear icon
    settingsBtn.querySelector('i').style.transition = 'transform 0.5s ease';
    settingsBtn.querySelector('i').style.transform = 'rotate(120deg)';
  }

  function closePanel() {
    panel.classList.remove('open');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    settingsBtn.querySelector('i').style.transform = 'rotate(0deg)';
  }

  settingsBtn.addEventListener('click', () => {
    panel.classList.contains('open') ? closePanel() : openPanel();
  });

  closeBtn.addEventListener('click', closePanel);
  overlay.addEventListener('click', closePanel);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) closePanel();
  });

  // Dark mode toggle inside settings panel
  if (themeToggle) {
    themeToggle.addEventListener('change', () => {
      const newTheme = themeToggle.checked ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('dk_theme', newTheme);
      // Also update the main header toggle UI
      const headerToggle = document.getElementById('themeToggleBtn');
      if (headerToggle) {
        headerToggle.setAttribute('data-theme', newTheme);
      }
    });
  }

  // Close panel when a quick-nav link is clicked
  panel.querySelectorAll('.settings-nav-link').forEach(link => {
    link.addEventListener('click', closePanel);
  });
}

/* ----------------------------------------------------
   Sign Up / Login Auth Modal
   ---------------------------------------------------- */
function initAuthModal() {
  const overlay      = document.getElementById('signupModal');
  const closeBtn     = document.getElementById('closeSignupModal');
  const signupNavBtn = document.getElementById('signupNavBtn');
  const tabs         = document.querySelectorAll('.auth-tab');
  const switchLinks  = document.querySelectorAll('.auth-switch-link');

  if (!overlay) return;

  function openModal(tab = 'signup') {
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    switchTab(tab);
  }

  function closeModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function switchTab(target) {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === target));
    document.querySelectorAll('.auth-form-block').forEach(b => {
      b.classList.toggle('active', b.id === 'auth-' + target);
    });
  }

  // Open on Sign Up button click
  if (signupNavBtn) {
    signupNavBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal('signup');
    });
  }

  // Close button
  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  // Click outside to close
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
  });

  // Tab buttons
  tabs.forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // Switch links inside forms
  switchLinks.forEach(link => {
    link.addEventListener('click', () => switchTab(link.dataset.target));
  });
}
