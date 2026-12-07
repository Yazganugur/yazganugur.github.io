(function () {
  'use strict';
  const languages = ['tr', 'en'];
  const buttons = Array.from(document.querySelectorAll('[data-language]'));
  const navigation = document.getElementById('navigation');
  const menuButton = document.querySelector('.menu-toggle');
  const themeButton = document.getElementById('theme-toggle');
  const explorer = document.getElementById('research-explorer');
  const motionButton = document.getElementById('motion-toggle');
  const sceneButtons = Array.from(document.querySelectorAll('[data-show-scene]'));
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentLanguage = 'tr';

  function updateMotion() {
    if (!explorer || !motionButton) return;
    explorer.classList.toggle('paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.querySelector('[data-tr]').textContent = paused ? 'Oynat' : 'Duraklat';
    motionButton.querySelector('[data-en]').textContent = paused ? 'Play' : 'Pause';
    motionButton.querySelector('.motion-icon').textContent = paused ? '▶' : 'Ⅱ';
  }

  function applyTheme(dark, persist) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0e1c21' : '#f6f5ef');
    if (themeButton) {
      themeButton.setAttribute('aria-pressed', String(dark));
      const icon = themeButton.querySelector('.theme-icon');
      if (icon) icon.textContent = dark ? '☀' : '☾';
      themeButton.setAttribute('aria-label', currentLanguage === 'tr'
        ? (dark ? 'Açık temaya geç' : 'Koyu temaya geç')
        : (dark ? 'Switch to light theme' : 'Switch to dark theme'));
    }
    if (persist) {
      try { localStorage.setItem('yu-theme', dark ? 'dark' : 'light'); } catch (_) { /* ignore */ }
    }
  }

  function setLanguage(language) {
    if (!languages.includes(language)) return;
    currentLanguage = language;
    document.documentElement.lang = language;
    for (const el of document.querySelectorAll('[data-tr], [data-en]')) {
      el.hidden = !el.hasAttribute('data-' + language);
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.language === language));
    document.title = (language === 'tr' ? document.body.dataset.titleTr : document.body.dataset.titleEn) || document.title;
    try { localStorage.setItem('yu-language', language); } catch (_) { /* private browsing or file preview */ }
    menuButton?.setAttribute('aria-label', language === 'tr' ? 'Menüyü aç veya kapat' : 'Toggle menu');
    applyTheme(document.documentElement.dataset.theme === 'dark', false);
  }

  function closeMenu() {
    navigation?.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
  }

  let language = 'tr';
  try { language = new URLSearchParams(window.location.search).get('lang') || localStorage.getItem('yu-language') || 'tr'; } catch (_) { /* default language */ }
  setLanguage(languages.includes(language) ? language : 'tr');

  for (const button of buttons) button.addEventListener('click', () => setLanguage(button.dataset.language));
  themeButton?.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme !== 'dark', true);
  });

  menuButton?.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  for (const link of navigation?.querySelectorAll('a') || []) link.addEventListener('click', closeMenu);
  window.addEventListener('resize', () => { if (window.innerWidth > 900) closeMenu(); });
  document.getElementById('print-cv')?.addEventListener('click', () => window.print());
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  for (const button of sceneButtons) button.addEventListener('click', () => {
    for (const scene of explorer.querySelectorAll('[data-scene]')) scene.hidden = scene.dataset.scene !== button.dataset.showScene;
    for (const option of sceneButtons) option.setAttribute('aria-pressed', String(option === button));
  });
  motionButton?.addEventListener('click', () => { paused = !paused; updateMotion(); });
  updateMotion();

  // Lightweight native <dialog> lightbox for gallery and timeline images.
  const dialog = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCaption = document.getElementById('lightbox-caption');
  const lbCounter = document.getElementById('lightbox-counter');
  const lbPrev = document.getElementById('lightbox-prev');
  const lbNext = document.getElementById('lightbox-next');
  const lbClose = document.getElementById('lightbox-close');
  const triggers = Array.from(document.querySelectorAll('a[data-lightbox]'));
  let activeGroup = [];
  let activeIndex = 0;

  function renderLightbox() {
    const item = activeGroup[activeIndex];
    if (!item || !lbImg || !lbCaption || !lbCounter) return;
    lbImg.src = item.href;
    const caption = currentLanguage === 'tr'
      ? (item.dataset.captionTr || item.dataset.captionEn || '')
      : (item.dataset.captionEn || item.dataset.captionTr || '');
    lbImg.alt = caption;
    lbCaption.textContent = caption;
    lbCounter.textContent = activeGroup.length > 1 ? `${activeIndex + 1} / ${activeGroup.length}` : '';
    if (lbPrev) lbPrev.hidden = activeGroup.length <= 1;
    if (lbNext) lbNext.hidden = activeGroup.length <= 1;
  }

  function stepLightbox(delta) {
    if (activeGroup.length <= 1) return;
    activeIndex = (activeIndex + delta + activeGroup.length) % activeGroup.length;
    renderLightbox();
  }

  if (dialog && typeof dialog.showModal === 'function' && triggers.length) {
    for (const trigger of triggers) {
      trigger.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const groupName = trigger.dataset.lightbox;
        activeGroup = triggers.filter((el) => el.dataset.lightbox === groupName);
        activeIndex = Math.max(0, activeGroup.indexOf(trigger));
        renderLightbox();
        dialog.showModal();
      });
    }
    lbClose?.addEventListener('click', () => dialog.close());
    lbPrev?.addEventListener('click', () => stepLightbox(-1));
    lbNext?.addEventListener('click', () => stepLightbox(1));
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') stepLightbox(-1);
      else if (event.key === 'ArrowRight') stepLightbox(1);
    });
  }

  // Legacy links from the former one-page website remain usable.
  if (document.body.dataset.page === 'home') {
    const routes = { research: 'research/', projects: 'projects/', publications: 'publications/', cv: 'cv/', notes: 'blog/', contact: 'contact/' };
    const target = routes[location.hash.slice(1)];
    if (target) location.replace(new URL(target, document.baseURI).href);
  }
})();
