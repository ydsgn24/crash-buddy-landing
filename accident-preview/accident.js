// Accident Help (thecrashbuddy.com). Shared behaviour (menu, buttons, FAQ, reveal, dialogs, CB.wire)
// comes from /script.js; this file adds the accident-type tabs, the Get Help form and the phone bar.

// Accident type: tabs. The white pill slides to the chosen tab; the case fades out, the next one fades in
// (its photo is loaded in advance, so nothing blinks). Arrow keys move between tabs, as in any tab list.
(() => {
  const row = document.querySelector('.ah-tabs');
  const tabs = row ? [...row.querySelectorAll('.ah-tab')] : [];
  if (!tabs.length) return;
  const pill = row.querySelector('.ah-tabs__pill');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));
  const current = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
  const place = (tab, instant) => {
    if (!pill) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = `${tab.offsetWidth}px`;
    pill.style.transform = `translateX(${tab.offsetLeft}px)`;
    if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
  };
  if (pill) { row.classList.add('has-pill'); place(current(), true); }
  window.addEventListener('resize', () => place(current(), true));
  if (document.fonts) document.fonts.ready.then(() => place(current(), true));

  // load every case photo once the block is near, so switching never waits for an image
  const preload = () => tabs.forEach((t) => panelOf(t)?.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; img.decode?.().catch(() => {}); }));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { preload(); io.disconnect(); } }, { rootMargin: '600px 0px' });
    io.observe(row);
  } else preload();

  let busy = 0;
  const select = (tab, focus) => {
    const was = current();
    if (focus) tab.focus({ preventScroll: true });
    if (tab === was) return;
    tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    place(tab);
    // keep the chosen tab visible in the row (sideways only — never jump the page)
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    const from = panelOf(was);
    const to = panelOf(tab);
    const swap = () => {
      tabs.forEach((t) => { const p = panelOf(t); if (p && p !== to) { p.hidden = true; p.classList.remove('is-in', 'is-out'); } });
      to.hidden = false;
      to.classList.remove('is-in');
      void to.offsetWidth;
      to.classList.add('is-in');
      // the switch is stuck under the header (phones): show the new case from its top
      const under = row.getBoundingClientRect().bottom + 12;
      if (to.getBoundingClientRect().top < under) window.scrollBy({ top: to.getBoundingClientRect().top - under, behavior: reduce ? 'auto' : 'smooth' });
    };
    clearTimeout(busy);
    if (reduce || !from || from.hidden) { swap(); return; }
    from.classList.add('is-out');
    busy = setTimeout(swap, 160);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    });
  });
})();

// Swipe rows on phones (six steps, stories): arrows + a bar that shows how far you are
(() => {
  document.querySelectorAll('.ah-swipe').forEach((ui) => {
    const list = ui.previousElementSibling;
    if (!list) return;
    const bar = ui.querySelector('.ah-swipe__track i');
    const [prev, next] = ui.querySelectorAll('.ah-swipe__btn');
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = list.scrollWidth - list.clientWidth;
      if (max <= 0) return;
      const share = list.clientWidth / list.scrollWidth;
      const p = Math.min(1, Math.max(0, list.scrollLeft / max));
      bar.style.width = `${share * 100}%`;
      bar.style.transform = `translateX(${p * (1 / share - 1) * 100}%)`;
      prev.disabled = p < 0.01;
      next.disabled = p > 0.99;
    };
    list.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    const step = () => (list.firstElementChild ? list.firstElementChild.getBoundingClientRect().width + 12 : list.clientWidth * 0.8);
    [prev, next].forEach((b) => b.addEventListener('click', () => list.scrollBy({ left: step() * Number(b.dataset.dir), behavior: 'smooth' })));
    update();
  });
})();

// Scroll reveal for this site's own blocks (the same effect as the shared .reveal)
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const els = [...document.querySelectorAll('.ah-flow__item, .ah-tabs, .ah-case:not([hidden]), .ah-why li, .ah-story, .ah-contact > *, .ah-center, .ah-live')];
  els.forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).map((e) => e.target)
      .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
      .forEach((el, i) => { el.style.setProperty('--rd', `${Math.min(i, 6) * 0.08}s`); el.classList.add('is-revealed'); io.unobserve(el); });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  els.forEach((el) => io.observe(el));
})();

// Get Help Now: every link to #get-help opens the form; sent → thank-you with Call / Text buttons
(() => {
  const dlg = document.getElementById('get-help');
  if (!dlg || typeof dlg.showModal !== 'function' || !window.CB) return;
  const form = dlg.querySelector('form');
  CB.sheet(dlg);
  const open = (e) => {
    if (e) e.preventDefault();
    if (document.body.classList.contains('menu-open')) document.querySelector('.mnav__close')?.click();
    dlg.open_();
    setTimeout(() => dlg.querySelector('#gh-name')?.focus({ preventScroll: true }), 60);
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#get-help"]');
    if (a) open(e);
  });
  if (location.hash === '#get-help') open();
  CB.wire(form, 'accident', () => {
    form.reset();
    dlg.close_();
    setTimeout(() => CB.thanks(dlg.querySelector('[data-done="accident"]')), 350);
  });
})();

// Phones: the Call / Get Help bar shows once the hero buttons have scrolled away,
// and hides again over the contact block and the footer (they have the same buttons)
(() => {
  const bar = document.querySelector('.ah-bar');
  const hero = document.querySelector('.ah-hero__actions');
  if (!bar || !hero || !('IntersectionObserver' in window)) return;
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    const pastHero = hero.getBoundingClientRect().bottom < 0;
    bar.classList.toggle('is-on', pastHero && !seen.size);
  });
  [hero, document.querySelector('.ah-contact'), document.querySelector('.footer')].filter(Boolean).forEach((el) => io.observe(el));
  window.addEventListener('scroll', () => {
    const pastHero = hero.getBoundingClientRect().bottom < 0;
    bar.classList.toggle('is-on', pastHero && !seen.size);
  }, { passive: true });
})();
