/**
 * ===================================================================
 * PRAKRUTA WEDS INDER — MASTER CLIENT SCRIPT (BRIDE SIDE)
 * Order: order-22 | Brand: Eternal Tiess
 * Default Language: Gujarati ('gu') | Instant Switcher: Gujarati / English
 * ===================================================================
 */

(function () {
  'use strict';

  const cfg = window.__WEDDING_CONFIG__ || {};
  const rmq = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Language State (Gujarati default as requested)
  let currentLang = cfg.defaultLang || 'gu';

  function getDict(lang = currentLang) {
    return (cfg.i18n && cfg.i18n[lang]) || (cfg.i18n && cfg.i18n.gu) || {};
  }

  // DOM Elements
  const introEl = document.getElementById('intro');
  const ropeButton = document.getElementById('ropeButton');
  const ropeImg = document.getElementById('ropeImg');
  const lotusButton = document.getElementById('lotusButton');
  const lotusIconImg = document.getElementById('lotusIconImg');
  const lotusOpenImg = document.getElementById('lotusOpenImg');
  const skipBtn = document.getElementById('skipIntro');
  const floatingMenu = document.getElementById('floatingMenu');
  const menuToggle = document.getElementById('menuToggle');
  const musicToggle = document.getElementById('musicToggle');
  const bgMusic = document.getElementById('bgMusic');

  // State
  let introTriggered = false;
  let siteRevealed = false;
  let introAutoTimer = null;
  let lotusBloomTimer = null;
  let isMusicPlaying = false;
  const unrolledFarmans = new Set();
  const revealedTtk = new Set();

  /* ===================================================================
     1. Audio State Controller
     =================================================================== */
  const bellAudio = document.getElementById('bellAudio');
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  const Sound = {
    unlock() {
      getAudioCtx();
      if (bellAudio && bellAudio.paused && bellAudio.currentTime === 0) {
        try { bellAudio.load(); } catch (_) {}
      }
    },

    bell() {
      this.unlock();
      if (bellAudio) {
        try {
          bellAudio.currentTime = 0;
          bellAudio.volume = 0.95;
          const p = bellAudio.play();
          if (p && p.catch) p.catch(() => {});
        } catch (_) {}
      }
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        [440, 880, 1320].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.18 / (i + 1), now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 - i * 0.4);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 2.3);
        });
      } catch (_) {}
    }
  };

  /* ===================================================================
     2. Background Music Controller (Starts from 0:18s on Rope Pull)
     =================================================================== */
  function setBgMusicState(playing) {
    isMusicPlaying = playing;
    if (musicToggle) {
      musicToggle.classList.toggle('is-playing', playing);
      musicToggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
      musicToggle.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    }
  }

  function playBgMusic(forceStartTime = null) {
    if (!bgMusic) return Promise.resolve();
    bgMusic.muted = false;
    bgMusic.volume = 0.85;

    const startTime = (forceStartTime !== null)
      ? forceStartTime
      : ((cfg.music && typeof cfg.music.startTime === 'number') ? cfg.music.startTime : 0);

    try {
      if (bgMusic.currentTime < 1 || Math.abs(bgMusic.currentTime - startTime) > 300) {
        bgMusic.currentTime = startTime;
      }
    } catch (_) {}

    const promise = bgMusic.play();
    if (promise !== undefined) {
      return promise.then(() => {
        try {
          if (bgMusic.currentTime < startTime - 1) {
            bgMusic.currentTime = startTime;
          }
        } catch (_) {}
        setBgMusicState(true);
        removeAudioUnlockListeners();
      }).catch(() => {
        setBgMusicState(false);
      });
    }
    setBgMusicState(true);
    return Promise.resolve();
  }

  function pauseBgMusic() {
    if (!bgMusic) return;
    bgMusic.pause();
    setBgMusicState(false);
  }

  function onGlobalUserInteraction() {
    Sound.unlock();
  }

  function addAudioUnlockListeners() {
    ['pointerdown', 'touchstart', 'touchend', 'click'].forEach((evt) => {
      document.addEventListener(evt, onGlobalUserInteraction, { capture: true, passive: true });
    });
  }

  function removeAudioUnlockListeners() {
    ['pointerdown', 'touchstart', 'touchend', 'click'].forEach((evt) => {
      document.removeEventListener(evt, onGlobalUserInteraction, { capture: true });
    });
  }

  function initMusic() {
    if (!bgMusic) return;
    const songSrc = (cfg.music && cfg.music.src) || "assets/song/wedding_song.mp3";
    if (bgMusic.getAttribute('src') !== songSrc) {
      bgMusic.src = songSrc;
    }
    bgMusic.preload = "auto";
    try {
      bgMusic.load();
    } catch (_) {}

    const startTime = (cfg.music && typeof cfg.music.startTime === 'number') ? cfg.music.startTime : 0;
    bgMusic.addEventListener('loadedmetadata', () => {
      try {
        if (bgMusic.currentTime < startTime) {
          bgMusic.currentTime = startTime;
        }
      } catch (_) {}
    });

    addAudioUnlockListeners();

    if (musicToggle) {
      const handleToggle = (e) => {
        e.stopPropagation();
        if (bgMusic.paused) {
          playBgMusic();
        } else {
          pauseBgMusic();
        }
      };
      musicToggle.addEventListener('click', handleToggle);
      musicToggle.addEventListener('touchend', handleToggle, { passive: true });
    }
    bgMusic.addEventListener('play', () => setBgMusicState(true));
    bgMusic.addEventListener('pause', () => setBgMusicState(false));
    bgMusic.addEventListener('ended', () => setBgMusicState(false));
  }

  /* ===================================================================
     3. Toast Notifications & Language Switcher
     =================================================================== */
  function showToast(message, duration = 3000) {
    let toast = document.getElementById('toastNotice');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toastNotice';
      toast.className = 'toast-notice';
      toast.setAttribute('role', 'alert');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, duration);
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el && text !== undefined && text !== null) el.textContent = text;
  }

  function setHtml(id, html) {
    const el = document.getElementById(id);
    if (el && html !== undefined && html !== null) el.innerHTML = html;
  }

  function applyLanguage(lang, forceRerender = false) {
    if (!cfg.i18n || !cfg.i18n[lang]) return;
    if (!forceRerender && lang === currentLang) return;
    currentLang = lang;
    const d = getDict(lang);

    document.documentElement.lang = lang;
    document.body.classList.toggle('lang-gu', lang === 'gu');
    document.body.classList.toggle('lang-en', lang === 'en');
    if (d.pageTitle) document.title = d.pageTitle;

    // Language switcher pills state
    document.querySelectorAll('.lang-opt').forEach((btn) => {
      const active = btn.getAttribute('data-lang') === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    // Screen 01 & Screen 02
    if (ropeButton && d.ropeAria) ropeButton.setAttribute('aria-label', d.ropeAria);
    setText('pullLabel', d.pullLabel);
    setText('pullFeedback', d.pullFeedback);
    setText('skipIntro', d.skipIntro);

    // Page 1 Mantras (always Gujarati)
    setText('introMantra1', d.introMantra1);
    setText('introMantra2', d.introMantra2);

    setText('introBrideWord', d.introBride);
    setText('introWedsWord', d.introWeds);
    setText('introGroomWord', d.introGroom);
    setHtml('introDate', d.introDateHtml);
    setText('introVenue', d.introVenue);
    setText('lotusButtonText', d.lotusCta);
    if (lotusButton && d.lotusAria) lotusButton.setAttribute('aria-label', d.lotusAria);

    // Page 2 Main Invitation Arch (4 mantras stay Gujarati)
    setText('invMantraLine1', d.invMantrasLine1);
    setText('invMantraLine2', d.invMantrasLine2);
    setHtml('invBlessingTitle', d.invBlessingHtml);
    setText('inviteTitle', d.brideName);
    setHtml('invBrideLines', d.brideLinesHtml);
    setText('invGroomName', d.groomName);
    setHtml('invGroomLines', d.groomLinesHtml);
    setText('invOnLabel', d.invOnLabel);
    setHtml('invDate', d.invDateHtml);
    setHtml('invVenueBold', d.invVenueBold);
    setHtml('invVenueNormal', d.invVenueNormal);
    setText('invScrollText', d.scrollExplore);
    setText('invViewEventsBtn', d.viewEvents);

    // Events Header + Dynamic Events
    setText('evtEyebrow', d.evtEyebrow);
    setText('evtTitle', d.evtTitle);
    renderEvents(lang);

    // Gallery Header + Captions
    setText('galEyebrow', d.galEyebrow);
    setText('galleryTitle', d.galTitle);
    if (Array.isArray(d.galCaptions)) {
      d.galCaptions.forEach((cap, idx) => {
        setText(`galCap${idx}`, cap);
      });
    }
    syncGalleryLightboxData();

    // Things to Know
    setText('ttkEyebrow', d.ttkEyebrow);
    setText('ttkTitle', d.ttkTitle);
    setText('ttkSubline', d.ttkSubline);
    renderTTK(lang);

    // Countdown & Save the Date
    setText('rsvpEyebrow', d.rsvpEyebrow);
    setText('rsvpHeadline', d.rsvpHeadline);
    setText('rsvpBody', d.rsvpBody);
    setText('cdTitle', d.cdTitle);
    setText('cdDaysLabel', d.cdDays);
    setText('cdHoursLabel', d.cdHours);
    setText('cdMinsLabel', d.cdMins);
    setText('cdSecsLabel', d.cdSecs);
    setText('cdTarget', d.cdTarget);
    setText('saveDateHeading', d.saveDateHeading);
    setText('gcalBtnLabel', d.gcalBtn);
    setText('icalBtnLabel', d.icalBtn);

    // Closing & Footer
    setHtml('closingQuote', d.closingQuoteHtml);
    setText('closingWarmRegards', d.warmRegardsTitle);
    if (Array.isArray(d.closingMembers)) {
      d.closingMembers.forEach((m, idx) => {
        setHtml(`closingMember${idx}`, m);
      });
    }
    setHtml('closingDate', d.closingDateHtml);
    setText('copyHashtagLabel', d.copyLabel);
    setText('footerCreditPre', d.footerCreditPre);

    // Navigation Menu
    setText('menuHeader', d.menuHeader);
    if (d.menuLinks) {
      Object.entries(d.menuLinks).forEach(([id, label]) => setText(id, label));
    }
  }

  function initLanguageToggle() {
    const bar = document.getElementById('langControl');
    if (!bar) return;

    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    bar.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('.lang-opt');
      if (!btn) return;
      const targetLang = btn.getAttribute('data-lang');
      if (targetLang && targetLang !== currentLang) {
        applyLanguage(targetLang, true);
      }
    });
  }

  /* ===================================================================
     4. Intro Opening Experience
     =================================================================== */
  function triggerIntro() {
    if (introTriggered) return;
    introTriggered = true;

    Sound.bell();
    playBgMusic();

    if (introEl) introEl.classList.remove('is-waiting');
    if (ropeButton) {
      ropeButton.classList.remove('rope-idle', 'rope-ready');
      ropeButton.classList.add('is-pulling');
    }

    if (rmq) {
      if (introEl) introEl.classList.add('is-lit', 'show-names', 'show-date', 'show-venue', 'show-lotus');
      scheduleAutoReveal(2500);
      return;
    }

    if (ropeButton && ropeImg) {
      ropeButton.style.transition = 'transform 120ms cubic-bezier(.18, 0, .6, 1)';
      ropeButton.style.transform = 'translateX(-50%) translateY(48px) rotate(4deg)';
      ropeImg.style.transition = 'transform 120ms ease';
      ropeImg.style.transform = 'scaleY(1.5)';

      setTimeout(() => {
        ropeButton.style.transition = 'transform 600ms cubic-bezier(.2, .92, .22, 1)';
        ropeButton.style.transform = 'translateX(-50%) translateY(0) rotate(-1.5deg)';
        ropeImg.style.transition = 'transform 600ms cubic-bezier(.2, .92, .22, 1)';
        ropeImg.style.transform = 'scaleY(1.05)';
      }, 120);
    }

    setTimeout(() => {
      const flash = document.createElement('div');
      flash.style.cssText = [
        'position: absolute',
        'inset: 0',
        'z-index: 16',
        'pointer-events: none',
        'background: radial-gradient(ellipse 110% 80% at 50% 5%, rgba(255,218,100,.92) 0%, rgba(255,190,60,.44) 30%, rgba(255,160,40,.12) 58%, transparent 76%)',
        'animation: cinemaFlash 1300ms ease-out forwards'
      ].join(';');
      if (introEl) introEl.appendChild(flash);
      setTimeout(() => flash.remove(), 1400);
    }, 140);

    setTimeout(() => { if (introEl) introEl.classList.add('is-lit'); }, 200);
    setTimeout(() => { if (introEl) introEl.classList.add('show-names'); }, 1100);
    setTimeout(() => { if (introEl) introEl.classList.add('show-date'); }, 1800);
    setTimeout(() => { if (introEl) introEl.classList.add('show-venue'); }, 2200);
    setTimeout(() => { if (introEl) introEl.classList.add('show-lotus'); }, 2700);
  }

  function triggerLotusBloomAndEnter() {
    if (siteRevealed) return;

    if (bgMusic && bgMusic.paused) {
      bgMusic.play().catch(() => {});
    }

    if (lotusButton) {
      lotusButton.classList.add('lotus-phase-1');
      setTimeout(() => lotusButton.classList.add('lotus-phase-2'), 180);
      setTimeout(() => {
        lotusButton.classList.add('lotus-phase-3');
        if (lotusIconImg) lotusIconImg.style.opacity = '0';
        if (lotusOpenImg) lotusOpenImg.style.opacity = '1';
      }, 420);
      setTimeout(() => lotusButton.classList.add('is-open'), 650);
    }

    setTimeout(() => {
      revealSite();
    }, 750);
  }

  function scheduleAutoReveal(delayMs) {
    clearTimeout(introAutoTimer);
    clearTimeout(lotusBloomTimer);
    introAutoTimer = setTimeout(() => {
      triggerLotusBloomAndEnter();
    }, delayMs);
  }

  function revealSite() {
    if (siteRevealed) return;
    siteRevealed = true;

    clearTimeout(introAutoTimer);
    clearTimeout(lotusBloomTimer);

    if (bgMusic && bgMusic.paused) {
      bgMusic.play().catch(() => {});
    }

    if (introEl) introEl.classList.add('is-complete');
    document.body.classList.remove('intro-active');

    if (floatingMenu) floatingMenu.classList.add('is-visible');

    const inviteSec = document.getElementById('invite');
    if (inviteSec) {
      setTimeout(() => inviteSec.classList.add('invite-active'), 180);
    }

    if (typeof window._startPetalShower === 'function') {
      window._startPetalShower();
    }
  }

  function initIntro() {
    if (!introEl || !ropeButton) return;

    let isDragging = false;
    let dragStartY = 0;
    const PULL_THRESHOLD = 45;

    ropeButton.addEventListener('pointerdown', (e) => {
      if (introTriggered) return;
      isDragging = true;
      dragStartY = e.clientY;
      ropeButton.classList.add('rope-ready', 'is-pulling');
      ropeButton.classList.remove('rope-idle');
      ropeButton.style.transition = 'none';
      if (ropeImg) ropeImg.style.transition = 'none';
      try { ropeButton.setPointerCapture(e.pointerId); } catch (_) {}
    });

    ropeButton.addEventListener('pointermove', (e) => {
      if (!isDragging || introTriggered) return;
      const rawDelta = Math.max(0, e.clientY - dragStartY);
      const stretchY = Math.min(80, rawDelta * 0.7);
      const scaleY = 1 + (stretchY * 0.009);
      ropeButton.style.transform = `translateX(-50%) translateY(${stretchY}px) rotate(${stretchY * 0.06}deg)`;
      if (ropeImg) ropeImg.style.transform = `scaleY(${scaleY})`;

      if (rawDelta >= PULL_THRESHOLD) {
        isDragging = false;
        try { ropeButton.releasePointerCapture(e.pointerId); } catch (_) {}
        animateRopeReleaseAndTrigger();
      }
    });

    const onPointerEnd = (e) => {
      if (!isDragging) return;
      isDragging = false;
      try { if (e && e.pointerId) ropeButton.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!introTriggered) {
        ropeButton.style.transition = 'transform 450ms cubic-bezier(.17, .89, .32, 1.25)';
        ropeButton.style.transform = 'translateX(-50%) translateY(0) rotate(0deg)';
        if (ropeImg) {
          ropeImg.style.transition = 'transform 450ms ease';
          ropeImg.style.transform = 'scaleY(1)';
        }
        setTimeout(() => {
          if (!introTriggered) ropeButton.classList.add('rope-idle');
        }, 460);
      }
    };

    ropeButton.addEventListener('pointerup', onPointerEnd);
    ropeButton.addEventListener('pointercancel', onPointerEnd);

    function animateRopeReleaseAndTrigger() {
      if (introTriggered) return;
      ropeButton.style.transition = 'transform 120ms cubic-bezier(.18, 0, .6, 1)';
      ropeButton.style.transform = 'translateX(-50%) translateY(55px) rotate(4deg)';
      if (ropeImg) {
        ropeImg.style.transition = 'transform 120ms ease';
        ropeImg.style.transform = 'scaleY(1.55)';
      }
      setTimeout(() => {
        ropeButton.style.transition = 'transform 600ms cubic-bezier(.2, .92, .22, 1.2)';
        ropeButton.style.transform = 'translateX(-50%) translateY(0) rotate(-1.5deg)';
        if (ropeImg) {
          ropeImg.style.transition = 'transform 600ms cubic-bezier(.2, .92, .22, 1.2)';
          ropeImg.style.transform = 'scaleY(1)';
        }
      }, 120);
      triggerIntro();
    }

    ropeButton.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!introTriggered) animateRopeReleaseAndTrigger();
    });

    const lotusCtaGroup = document.getElementById('lotusCTAGroup');
    if (lotusButton) {
      const handleLotusTrigger = (e) => {
        e.stopPropagation();
        triggerLotusBloomAndEnter();
      };
      lotusButton.addEventListener('click', handleLotusTrigger);
      lotusButton.addEventListener('touchstart', handleLotusTrigger, { passive: true });
      if (lotusCtaGroup) {
        lotusCtaGroup.addEventListener('click', handleLotusTrigger);
      }
    }

    if (skipBtn) {
      skipBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        playBgMusic();
        revealSite();
      });
    }

    setTimeout(() => {
      if (!introTriggered && introEl) introEl.classList.add('is-waiting');
    }, 1100);
    setTimeout(() => {
      if (!introTriggered && ropeButton) ropeButton.classList.add('rope-ready', 'rope-idle');
    }, 1900);

    if (window.innerWidth >= 768) {
      const bgDark = document.getElementById('introBgDark');
      const bgLit = document.getElementById('introBgLit');
      if (bgDark) bgDark.src = 'assets/hero/pn-hro-bg-courtyard-dark-D-v03.webp';
      if (bgLit) bgLit.src = 'assets/hero/pn-hro-bg-courtyard-lit-d-v03.webp';
    }
    if (window.innerWidth >= 1024) {
      const archFrame = document.getElementById('invArchFrame');
      if (archFrame) archFrame.src = 'assets/invite/pn-inv-fr-card-d-v01.webp';
    }

    buildDust();
    buildPetals();
  }

  function buildDust() {
    const el = document.getElementById('introDust');
    if (!el) return;
    for (let t = 0; t < 28; t++) {
      const p = document.createElement('div');
      p.className = 'dust-particle';
      const size = 1 + Math.random() * 2.8;
      const left = 15 + Math.random() * 70;
      const bottom = 8 + Math.random() * 60;
      const dur = 7 + Math.random() * 9;
      const delay = Math.random() * 6;
      p.style.cssText = `width:${size}px;height:${size}px;left:${left}%;bottom:${bottom}%;animation-duration:${dur}s;animation-delay:${delay}s`;
      el.appendChild(p);
    }
  }

  function buildPetals() {
    const el = document.getElementById('introPetals');
    if (!el) return;
    for (let t = 0; t < 16; t++) {
      const p = document.createElement('div');
      p.className = 'petal';
      const left = 8 + Math.random() * 84;
      const bottom = Math.random() * 16;
      const dur = 10 + Math.random() * 12;
      const delay = Math.random() * 8;
      const w = 5 + Math.random() * 7;
      p.style.cssText = `left:${left}%;bottom:${bottom}%;width:${w}px;height:${w * 0.65}px;animation-duration:${dur}s;animation-delay:${delay}s`;
      el.appendChild(p);
    }
  }

  /* ===================================================================
     5. Rose Petal Shower on Invitation Section Canvas
     =================================================================== */
  (function initPetalShower() {
    const canvas = document.getElementById('invitePetals');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const petalImg = new Image();
    let imgLoaded = false;
    petalImg.onload = () => { imgLoaded = true; };
    petalImg.src = 'assets/invite/petal.webp';

    let width = 0, height = 0, dpr = 1;
    let particles = [];
    let isRunning = false;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createParticle() {
      return {
        x: Math.random() * width,
        y: -30 - Math.random() * 60,
        size: 16 + Math.random() * 20,
        speedY: 0.9 + Math.random() * 1.4,
        speedX: (Math.random() - 0.5) * 0.8,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        opacity: 0.6 + Math.random() * 0.35,
        swing: Math.random() * Math.PI * 2,
        swingSpeed: 0.02 + Math.random() * 0.02
      };
    }

    function animate() {
      if (!isRunning) return;
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.swing += p.swingSpeed;
        p.x += p.speedX + Math.sin(p.swing) * 0.6;
        p.y += p.speedY;
        p.rot += p.rotSpeed;

        if (p.y > height + 40) {
          p.y = -30;
          p.x = Math.random() * width;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.opacity;

        if (imgLoaded) {
          ctx.drawImage(petalImg, -p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size / 2, p.size / 3, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(216,130,140,0.7)';
          ctx.fill();
        }
        ctx.restore();
      });

      requestAnimationFrame(animate);
    }

    window._startPetalShower = function () {
      if (rmq) return;
      resize();
      particles = [];
      const count = window.innerWidth < 768 ? 14 : 24;
      for (let i = 0; i < count; i++) {
        const p = createParticle();
        p.y = Math.random() * height;
        particles.push(p);
      }
      isRunning = true;
      animate();
    };

    window.addEventListener('resize', resize, { passive: true });
  })();

  /* ===================================================================
     6. Events Section Rendering (4 Farman Royal Scrolls)
     =================================================================== */
  let farmanObserverInstance = null;

  function renderEvents(lang = currentLang) {
    const container = document.getElementById('evtStops');
    if (!container) return;
    if (farmanObserverInstance) {
      farmanObserverInstance.disconnect();
    }
    container.innerHTML = '';

    const d = getDict(lang);
    const eventsList = (d.events && d.events.length) ? d.events : [];
    const mapLabel = d.openInMaps || 'Open in Maps';

    const mapIconSvg = `<svg width="12" height="15" viewBox="0 0 11 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:inline-block;vertical-align:middle;margin-right:5px">
      <path d="M5.5 0C2.46 0 0 2.46 0 5.5c0 4.12 5.5 8.5 5.5 8.5S11 9.62 11 5.5C11 2.46 8.54 0 5.5 0Z" fill="currentColor" opacity=".82"/>
      <circle cx="5.5" cy="5.5" r="2" fill="#fff" opacity=".95"/>
    </svg>`;

    const farmanDividerSvg = `<svg width="88" height="18" viewBox="0 0 88 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="fgl" x1="0" y1="0" x2="32" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="rgba(216,169,87,0)"/>
          <stop offset="100%" stop-color="rgba(216,169,87,.48)"/>
        </linearGradient>
        <linearGradient id="fgr" x1="56" y1="0" x2="88" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="rgba(216,169,87,.48)"/>
          <stop offset="100%" stop-color="rgba(216,169,87,0)"/>
        </linearGradient>
      </defs>
      <line x1="0" y1="9" x2="32" y2="9" stroke="url(#fgl)" stroke-width="1"/>
      <circle cx="37" cy="9" r="1.8" fill="rgba(216,169,87,.38)"/>
      <circle cx="44" cy="9" r="3.2" fill="rgba(216,169,87,.58)"/>
      <circle cx="51" cy="9" r="1.8" fill="rgba(216,169,87,.38)"/>
      <line x1="56" y1="9" x2="88" y2="9" stroke="url(#fgr)" stroke-width="1"/>
    </svg>`;

    farmanObserverInstance = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const evId = el.getAttribute('data-event');
          if (evId) unrolledFarmans.add(evId);
          el.classList.add('is-entering');
          setTimeout(() => el.classList.add('is-unrolling'), 100);
          setTimeout(() => el.classList.add('is-open'), 1450);
          farmanObserverInstance.unobserve(el);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });

    eventsList.forEach((ev, idx) => {
      const isShaadi = ev.isMain || ev.id === 'shaadi';
      const sideClass = idx % 2 === 0 ? 'farman-left' : 'farman-right';
      const targetMapUrl = ev.mapUrl || (cfg.maps && cfg.maps.url);
      const mapBtn = ev.hasDirections && targetMapUrl
        ? `<a class="farman-map" href="${targetMapUrl}" target="_blank" rel="noopener noreferrer" aria-label="${mapLabel} - ${ev.name.replace(/<[^>]+>/g, ' ')}">
             ${mapIconSvg}${mapLabel}
           </a>`
        : '';

      const hostsHtml = (ev.hostLines && ev.hostLines.length)
        ? `<p class="farman-hosts">${ev.hostLines.join('<br>')}</p>`
        : '';

      const venueHtml = (ev.venueLines && ev.venueLines.length)
        ? `<p class="farman-venue">${ev.venueLines.join('<br>')}</p>`
        : '';

      const subtitleHtml = ev.subtitle
        ? `<p class="farman-subtitle">${ev.subtitle}</p>`
        : '';

      const datetimeHtml = (ev.dateLines && ev.dateLines.length)
        ? ev.dateLines.join('<br>')
        : '';

      // Flanking Pichwai motifs on first scroll (Rudu Mameru) matching original aesthetic
      let decorMotifsHtml = '';
      if (ev.id === 'mameru') {
        decorMotifsHtml = `
          <div class="farman-motif-decor farman-motif--peacock" aria-hidden="true">
            <img src="assets/shared/pn-shr-mot-peacock-main-x-v01.webp" alt="" draggable="false" decoding="async">
          </div>
          <div class="farman-motif-decor farman-motif--elephant" aria-hidden="true">
            <img src="assets/shared/pn-shr-mot-elephant-facing-right.webp" alt="" draggable="false" decoding="async">
          </div>
        `;
      }

      const alreadyOpen = unrolledFarmans.has(ev.id);
      const article = document.createElement('article');
      article.className = `farman-stop ${sideClass}${isShaadi ? ' farman-stop--main' : ''}${alreadyOpen ? ' is-entering is-unrolling is-open' : ''}`;
      article.setAttribute('role', 'listitem');
      article.setAttribute('data-event', ev.id);
      article.setAttribute('data-farman-index', idx);

      article.innerHTML = `
        <div class="farman-top-diya" aria-hidden="true">
          <img class="farman-diya-img" src="assets/shared/Diya.webp" alt="" draggable="false" decoding="async">
        </div>
        ${decorMotifsHtml}
        <div class="farman-rolled-wrap" aria-hidden="true">
          <img class="farman-rolled-img" src="assets/event/pn-evt-farman-rolled-x-v01.webp" alt="" draggable="false" decoding="async">
        </div>
        <div class="farman-open-wrap">
          <img class="farman-parchment-img" src="assets/event/pn-evt-farman-open-x-v01.webp" alt="" aria-hidden="true" draggable="false" decoding="async">
          <div class="farman-dust-layer" aria-hidden="true"></div>
          <div class="farman-content" aria-label="${ev.name.replace(/<[^>]+>/g, ' ')}">
            <img class="farman-motif" src="${ev.icon}" alt="" decoding="async">
            <h3 class="farman-name">${ev.name}</h3>
            <div class="farman-rule" aria-hidden="true"></div>
            <p class="farman-datetime">${datetimeHtml}</p>
            ${hostsHtml}
            ${venueHtml}
            ${subtitleHtml}
            ${mapBtn}
            ${mapBtn ? '<div class="farman-map-rule" aria-hidden="true"></div>' : ''}
          </div>
        </div>
      `;

      container.appendChild(article);
      if (!alreadyOpen) {
        farmanObserverInstance.observe(article);
      }

      if (idx < eventsList.length - 1) {
        const div = document.createElement('div');
        if (idx === 1) {
          div.className = 'farman-inter farman-inter--lotus';
          div.setAttribute('aria-hidden', 'true');
          div.innerHTML = `<img src="assets/invite/pn-inv-div-lotus-divider-x-v01.webp" alt="" decoding="async" loading="lazy">`;
        } else {
          div.className = 'farman-inter';
          div.setAttribute('aria-hidden', 'true');
          div.innerHTML = farmanDividerSvg;
        }
        container.appendChild(div);
      }
    });
  }

  /* Starfield Canvas on Events Section */
  function renderStars() {
    const canvas = document.getElementById('evtStars');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0;

    function resize() {
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const numStars = Math.floor((width * height) / 12000);
      for (let i = 0; i < numStars; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const r = 0.5 + Math.random() * 1.2;
        const alpha = 0.2 + Math.random() * 0.65;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(247, 238, 220, ${alpha})`;
        ctx.fill();
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
  }

  /* ===================================================================
     7. Things to Know Section Rendering
     =================================================================== */
  let ttkObserverInstance = null;

  function renderTTK(lang = currentLang) {
    const grid = document.getElementById('ttkGrid');
    if (!grid) return;
    if (ttkObserverInstance) ttkObserverInstance.disconnect();
    grid.innerHTML = '';

    const d = getDict(lang);
    const items = (d.thingsToKnow && d.thingsToKnow.length) ? d.thingsToKnow : [];

    ttkObserverInstance = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const itemId = entry.target.getAttribute('data-ttk-id');
          if (itemId) revealedTtk.add(itemId);
          entry.target.classList.add('in-view');
          ttkObserverInstance.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });

    items.forEach((item, idx) => {
      const card = document.createElement('article');
      const isAlreadyInView = revealedTtk.has(item.id);
      card.className = `ttk-card${item.isWide ? ' ttk-card--wide' : ''}${isAlreadyInView ? ' in-view' : ''}`;
      card.setAttribute('role', 'listitem');
      card.setAttribute('data-ttk-id', item.id);
      if (!rmq) card.style.transitionDelay = `${idx * 90}ms`;

      let linkHtml = '';
      if (item.linkAction === 'copyHashtag') {
        linkHtml = `<button type="button" class="ttk-card-link-btn" data-action="copy-hashtag">${item.linkLabel || 'Copy Hashtag'}</button>`;
      } else if (item.linkUrl && item.linkLabel) {
        linkHtml = `<a class="ttk-card-link" href="${item.linkUrl}" target="_blank" rel="noopener noreferrer">${item.linkLabel}</a>`;
      }

      card.innerHTML = `
        <div class="ttk-card-icon-wrap">
          <img class="ttk-card-icon" src="${item.icon}" alt="" decoding="async" loading="lazy" aria-hidden="true">
        </div>
        <div class="ttk-card-content">
          <h3 class="ttk-card-title">${item.title}</h3>
          <p class="ttk-card-body">${item.description}</p>
          ${linkHtml}
        </div>
      `;

      grid.appendChild(card);
      if (!isAlreadyInView) ttkObserverInstance.observe(card);
    });

    if (!grid._clickBound) {
      grid._clickBound = true;
      grid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="copy-hashtag"]');
        if (btn) {
          e.preventDefault();
          copyHashtagToClipboard();
        }
      });
    }
  }

  function copyHashtagToClipboard() {
    const tag = (cfg.couple && cfg.couple.hashtag) || '#PrakrutaWedsInder';
    const d = getDict();
    const msg = d.copiedToast || `Hashtag ${tag} copied to clipboard!`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tag).then(() => {
        showToast(msg);
      }).catch(() => fallbackCopy(tag, msg));
    } else {
      fallbackCopy(tag, msg);
    }
  }

  function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(msg);
    } catch (_) {
      showToast(`Hashtag: ${text}`);
    }
    ta.remove();
  }

  /* ===================================================================
     8. RSVP Fireworks Canvas & Calendar Actions
     =================================================================== */
  function initRSVPFireworks(canvas) {
    if (rmq) return;
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0;

    const resize = () => {
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const bursts = [];

    function addBurst() {
      if (bursts.length >= 7) return;
      const x = width * (0.12 + Math.random() * 0.76);
      const isLow = Math.random() < 0.5;
      const y = isLow
        ? height * (0.45 + Math.random() * 0.27)
        : height * (0.12 + Math.random() * 0.26);

      const raysCount = 22 + Math.floor(Math.random() * 8);
      const rays = [];

      for (let i = 0; i < raysCount; i++) {
        const angle = (Math.PI * 2 * i) / raysCount + (Math.random() - 0.5) * 0.12;
        const speed = 2.0 + Math.random() * 2.8;
        rays.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          trail: [],
          maxTrail: 7 + Math.floor(Math.random() * 3),
          life: 1.0,
          decay: 0.012 + Math.random() * 0.008
        });
      }

      bursts.push({ cx: x, cy: y, coreLife: 1.0, rays });
    }

    let scheduled = false;
    function startSchedule() {
      if (scheduled) return;
      scheduled = true;
      [300, 1000, 1800, 2700, 3600, 4500].forEach((delay) => {
        setTimeout(() => {
          if (canvas.isConnected) addBurst();
        }, delay);
      });
      setInterval(() => {
        if (canvas.isConnected && bursts.length < 7) addBurst();
      }, 1200);
    }

    let animId = 0;
    function loop() {
      ctx.clearRect(0, 0, width, height);

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];

        if (b.coreLife > 0.05) {
          const coreGrad = ctx.createRadialGradient(b.cx, b.cy, 0, b.cx, b.cy, 18 * b.coreLife);
          coreGrad.addColorStop(0, `rgba(255, 255, 230, ${(0.85 * b.coreLife).toFixed(2)})`);
          coreGrad.addColorStop(0.4, `rgba(255, 215, 100, ${(0.55 * b.coreLife).toFixed(2)})`);
          coreGrad.addColorStop(1, 'rgba(216, 169, 87, 0)');
          ctx.beginPath();
          ctx.arc(b.cx, b.cy, 18 * b.coreLife, 0, Math.PI * 2);
          ctx.fillStyle = coreGrad;
          ctx.fill();
          b.coreLife -= 0.045;
        }

        let hasAlive = false;
        for (const r of b.rays) {
          r.trail.unshift({ x: r.x, y: r.y });
          if (r.trail.length > r.maxTrail) r.trail.pop();
          r.x += r.vx;
          r.y += r.vy;
          r.vx *= 0.965;
          r.vy = r.vy * 0.965 + 0.024;
          r.life -= r.decay;
          if (r.life > 0) hasAlive = true;

          const baseAlpha = Math.max(0, r.life);
          for (let t = 0; t < r.trail.length; t++) {
            const pt = r.trail[t];
            const tRatio = 1 - (t / r.trail.length);
            const beadAlpha = (baseAlpha * tRatio * 0.92).toFixed(3);
            const radius = Math.max(0.8, (2.4 * tRatio * (0.6 + 0.4 * r.life)));

            ctx.beginPath();
            ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
            if (t === 0) {
              ctx.fillStyle = `rgba(255, 250, 220, ${beadAlpha})`;
            } else if (t < 3) {
              ctx.fillStyle = `rgba(247, 215, 110, ${beadAlpha})`;
            } else {
              ctx.fillStyle = `rgba(216, 165, 70, ${beadAlpha})`;
            }
            ctx.fill();
          }
        }
        if (!hasAlive) bursts.splice(i, 1);
      }
      animId = requestAnimationFrame(loop);
    }

    const triggerSec = canvas.closest('section') || document.getElementById('rsvp');
    if (triggerSec) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            startSchedule();
            if (!animId) loop();
          } else {
            cancelAnimationFrame(animId);
            animId = 0;
          }
        });
      }, { threshold: 0.05 });
      obs.observe(triggerSec);
    }
  }

  function initRSVP() {
    const rsvpSec = document.getElementById('rsvp');
    if (rsvpSec) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            rsvpSec.classList.add('rsvp-alive');
            obs.unobserve(rsvpSec);
          }
        });
      }, { threshold: 0.05 });
      obs.observe(rsvpSec);
    }

    const canvas = document.getElementById('rsvpFireworksCanvas');
    if (canvas) initRSVPFireworks(canvas);

    const closingCanvas = document.getElementById('closingFireworksCanvas');
    if (closingCanvas) initRSVPFireworks(closingCanvas);

    wireCalendarButtons();
  }

  function wireCalendarButtons() {
    const gcalBtn = document.getElementById('rsvpGcalBtn');
    const icalBtn = document.getElementById('rsvpIcalBtn');
    const calData = (cfg.calendar && cfg.calendar.mainEvent) || {
      title: "Prakruta & Inder's Wedding Ceremony",
      description: "Wedding Ceremony of Prakruta Dinesh Panchal & Inder Singh Rawat at Alive Restaurant & Party Plot, Palanpur, Gujarat.",
      location: "Alive Restaurant & Party Plot, Near Jodnapura, Deesa - Palanpur Hwy, Palanpur, Gujarat 385001",
      startUTC: "20270129T023000Z",
      endUTC: "20270129T113000Z"
    };

    if (gcalBtn) {
      const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: calData.title,
        dates: `${calData.startUTC}/${calData.endUTC}`,
        location: calData.location,
        details: calData.description
      });
      gcalBtn.href = `https://calendar.google.com/calendar/render?${params.toString()}`;
      gcalBtn.target = '_blank';
      gcalBtn.rel = 'noopener noreferrer';
    }

    if (icalBtn) {
      icalBtn.addEventListener('click', (e) => {
        e.preventDefault();
        generateAndDownloadICS();
      });
    }
  }

  function generateAndDownloadICS() {
    const d = getDict('en');
    const events = d.events || [];
    const curDict = getDict();

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Eternal Tiess//Prakruta Weds Inder//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];

    events.forEach((ev) => {
      const cleanTitle = (ev.name || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      icsContent.push(
        'BEGIN:VEVENT',
        `UID:prakruta-inder-${ev.id}-2027@eternaltiess.com`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
        `DTSTART:${ev.calStartUTC}`,
        `DTEND:${ev.calEndUTC}`,
        `SUMMARY:${cleanTitle} — Prakruta Weds Inder`,
        `DESCRIPTION:${cleanTitle} celebrations of Prakruta & Inder. ${ev.subtitle || ''}`.trim(),
        'LOCATION:Alive Restaurant & Party Plot, Near Jodnapur, Deesa - Palanpur Highway, Palanpur, Gujarat',
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    });

    icsContent.push('END:VCALENDAR');

    const blob = new Blob([icsContent.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'prakruta-inder-wedding.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(curDict.icsToast || 'Wedding calendar invite (.ics) downloaded!');
  }

  /* ===================================================================
     9. Floating Navigation Menu
     =================================================================== */
  function initNavigation() {
    if (!menuToggle || !floatingMenu) return;

    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = floatingMenu.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', (e) => {
      if (!floatingMenu.classList.contains('is-open')) return;
      if (!floatingMenu.contains(e.target)) {
        floatingMenu.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && floatingMenu.classList.contains('is-open')) {
        floatingMenu.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.querySelectorAll('.menu-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        floatingMenu.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');

        if (link.id === 'menuHome') {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }

        const href = link.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          const target = document.querySelector(href);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });

    const copyTagBtn = document.getElementById('copyHashtagBtn');
    if (copyTagBtn) {
      copyTagBtn.addEventListener('click', (e) => {
        e.preventDefault();
        copyHashtagToClipboard();
      });
    }

    const scrollGuide = document.getElementById('scrollGuide');
    if (scrollGuide) {
      scrollGuide.addEventListener('click', (e) => {
        e.preventDefault();
        const eventsSec = document.getElementById('events');
        if (eventsSec) {
          eventsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  /* ===================================================================
     10. Reveal on Scroll Observer
     =================================================================== */
  function initScrollReveals() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (document.body.classList.contains('intro-active') && entry.target.closest('.invite-section')) return;
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });

    document.querySelectorAll('.reveal-item').forEach((el) => observer.observe(el));
  }

  /* ===================================================================
     10b. Gallery Wall & Accessible Lightbox
     =================================================================== */
  const photosList = [];

  function syncGalleryLightboxData() {
    photosList.length = 0;
    document.querySelectorAll('.gal-frame-slot').forEach((slot) => {
      const img = slot.querySelector('.gal-photo');
      const cap = slot.querySelector('.gal-frame-caption');
      if (img) {
        photosList.push({
          src: img.currentSrc || img.src,
          alt: img.alt || '',
          caption: cap ? cap.textContent.trim() : (img.alt || 'Prakruta & Inder')
        });
      }
    });
  }

  function initGalleryWall() {
    const slots = document.querySelectorAll('.gal-frame-slot');
    if (!slots.length) return;

    function spawnGalDust(container) {
      if (!container) return;
      for (let i = 0; i < 10; i++) {
        const dot = document.createElement('div');
        dot.className = 'gal-dust-dot';
        const size = 1.5 + Math.random() * 3;
        dot.style.cssText = [
          `width:${size}px`,
          `height:${size}px`,
          `left:${20 + Math.random() * 60}%`,
          `bottom:${10 + Math.random() * 60}%`,
          `--dur:${3 + Math.random() * 3.5}s`,
          `--del:${Math.random() * 5}s`,
          `--dx:${(Math.random() - 0.5) * 20}px`
        ].join(';');
        container.appendChild(dot);
      }
    }

    const galObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        galObserver.unobserve(entry.target);
        entry.target.classList.add('in-view');
        const dust = entry.target.querySelector('.gal-frame-dust');
        if (dust) setTimeout(() => spawnGalDust(dust), 900);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -4% 0px' });

    slots.forEach((slot) => {
      galObserver.observe(slot);
      const dust = slot.querySelector('.gal-frame-dust');
      if (dust && !dust.hasChildNodes()) spawnGalDust(dust);
    });

    initGalleryLightbox();
  }

  function initGalleryLightbox() {
    const lightbox = document.getElementById('galLightbox');
    const lightboxImg = document.getElementById('galLbImg');
    const lightboxCap = document.getElementById('galLbCaption');
    const closeBtn = document.getElementById('galLbClose');
    const prevBtn = document.getElementById('galLbPrev');
    const nextBtn = document.getElementById('galLbNext');

    if (!lightbox || !lightboxImg) return;
    syncGalleryLightboxData();

    let activeLbIndex = 0;

    function showPhoto(idx) {
      if (!photosList.length) return;
      activeLbIndex = (idx + photosList.length) % photosList.length;
      const item = photosList[activeLbIndex];
      lightboxImg.style.opacity = '0';
      lightboxImg.style.transform = 'scale(0.94)';
      lightboxImg.src = item.src;
      lightboxImg.alt = item.alt;
      if (lightboxCap) lightboxCap.textContent = item.caption;
      lightboxImg.onload = () => {
        lightboxImg.style.transition = 'opacity 300ms ease, transform 400ms cubic-bezier(.16,1,.3,1)';
        lightboxImg.style.opacity = '1';
        lightboxImg.style.transform = 'scale(1)';
      };
    }

    function openLb(idx) {
      showPhoto(idx);
      lightbox.hidden = false;
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    function closeLb() {
      lightbox.hidden = true;
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      setTimeout(() => {
        if (lightbox.hidden && lightboxImg) lightboxImg.src = '';
      }, 350);
    }

    document.querySelectorAll('.gal-frame-slot').forEach((slot, i) => {
      const inner = slot.querySelector('.gal-frame-inner');
      if (inner) {
        inner.addEventListener('click', (e) => {
          e.preventDefault();
          openLb(i);
        });
        inner.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLb(i);
          }
        });
      }
    });

    if (closeBtn) closeBtn.addEventListener('click', closeLb);
    if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); showPhoto(activeLbIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); showPhoto(activeLbIndex + 1); });

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.classList.contains('gal-lightbox-backdrop')) {
        closeLb();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!lightbox || lightbox.hidden) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') showPhoto(activeLbIndex - 1);
      if (e.key === 'ArrowRight') showPhoto(activeLbIndex + 1);
    });
  }

  /* ===================================================================
     10c. Live Wedding Countdown Timer (Asia/Kolkata)
     =================================================================== */
  function initCountdownTimer() {
    const daysEl = document.getElementById('cdDays');
    const hoursEl = document.getElementById('cdHours');
    const minsEl = document.getElementById('cdMins');
    const secsEl = document.getElementById('cdSecs');

    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const targetISO = (cfg.countdown && cfg.countdown.targetISO) || '2027-01-29T08:00:00+05:30';
    const targetTime = new Date(targetISO).getTime();

    function update() {
      const now = Date.now();
      const diff = targetTime - now;

      if (diff <= 0) {
        daysEl.textContent = '00';
        hoursEl.textContent = '00';
        minsEl.textContent = '00';
        secsEl.textContent = '00';
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      daysEl.textContent = days < 10 ? '0' + days : String(days);
      hoursEl.textContent = hours < 10 ? '0' + hours : String(hours);
      minsEl.textContent = mins < 10 ? '0' + mins : String(mins);
      secsEl.textContent = secs < 10 ? '0' + secs : String(secs);
    }

    update();
    setInterval(update, 1000);
  }

  /* ===================================================================
     11. Initialize Site on DOM Ready
     =================================================================== */
  function init() {
    initLanguageToggle();
    applyLanguage(currentLang, true);
    initIntro();
    initMusic();
    renderStars();
    initRSVP();
    initGalleryWall();
    initCountdownTimer();
    initNavigation();
    initScrollReveals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
