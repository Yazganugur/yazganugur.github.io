(function () {
  'use strict';
  const languages = ['tr', 'en'];
  const buttons = Array.from(document.querySelectorAll('[data-language]'));
  const navigation = document.getElementById('navigation');
  const menuButton = document.querySelector('.menu-toggle');
  const explorer = document.getElementById('research-explorer');
  const motionButton = document.getElementById('motion-toggle');
  const sceneButtons = Array.from(document.querySelectorAll('[data-show-scene]'));
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function updateMotion() {
    if (!explorer || !motionButton) return;
    explorer.classList.toggle('paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.querySelector('[data-tr]').textContent = paused ? 'Oynat' : 'Duraklat';
    motionButton.querySelector('[data-en]').textContent = paused ? 'Play' : 'Pause';
    motionButton.querySelector('.motion-icon').textContent = paused ? '▶' : 'Ⅱ';
  }
  function setLanguage(language) {
    if (!languages.includes(language)) return;
    document.documentElement.lang = language;
    for (const el of document.querySelectorAll('[data-tr], [data-en]')) {
      el.hidden = !el.hasAttribute('data-' + language);
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.language === language));
    document.title = (language === 'tr' ? document.body.dataset.titleTr : document.body.dataset.titleEn) || document.title;
    try { localStorage.setItem('yu-language', language); } catch (_) { /* private browsing or file preview */ }
    menuButton.setAttribute('aria-label', language === 'tr' ? 'Menüyü aç veya kapat' : 'Toggle menu');
  }
  function closeMenu() {
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  }
  let language = 'tr';
  try { language = new URLSearchParams(window.location.search).get('lang') || localStorage.getItem('yu-language') || 'tr'; } catch (_) { /* default language */ }
  setLanguage(languages.includes(language) ? language : 'tr');
  for (const button of buttons) button.addEventListener('click', () => setLanguage(button.dataset.language));
  menuButton.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  for (const link of navigation.querySelectorAll('a')) link.addEventListener('click', closeMenu);
  window.addEventListener('resize', () => { if (window.innerWidth > 760) closeMenu(); });
  document.getElementById('print-cv')?.addEventListener('click', () => window.print());
  document.getElementById('year').textContent = String(new Date().getFullYear());
  for (const button of sceneButtons) button.addEventListener('click', () => {
    for (const scene of explorer.querySelectorAll('[data-scene]')) scene.hidden = scene.dataset.scene !== button.dataset.showScene;
    for (const option of sceneButtons) option.setAttribute('aria-pressed', String(option === button));
  });
  motionButton?.addEventListener('click', () => { paused = !paused; updateMotion(); });
  updateMotion();
  // Legacy links from the former one-page website remain usable.
  if (document.body.dataset.page === 'home') {
    const routes = {research:'research/', projects:'projects/', publications:'publications/', cv:'cv/', notes:'blog/', contact:'contact/'};
    const target = routes[location.hash.slice(1)];
    if (target) location.replace(new URL(target, document.baseURI).href);
  }
})();
