/* State, navigation, the gate animation, language, theme and keyboard. HTML in render.js, rules in
   engine.js, the policies in world.js and scenes.js, texts in i18n.js. */
(function () {
  'use strict';

  const I = window.I18N;
  const S = window.SCENES;
  const R = window.RENDER;

  const store = {
    get(k, d) { try { const v = localStorage.getItem('iam-eval.' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('iam-eval.' + k, v); } catch (e) { /* private mode, file:// */ } },
  };

  const PAGES = ['menu'].concat(S.SCENES.map(s => s.id));
  const app = { page: 0, state: {}, ran: false, revealed: {}, sel: null, phase: Infinity, expert: false, timers: [], token: 0, autoStep: 0 };
  const root = document.getElementById('app');
  const reduced = (() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  const scene = () => S.SCENES[app.page - 1];
  const stateOf = sc => (app.state[sc.id] = app.state[sc.id] || S.defaults(sc));
  const result = () => S.run(scene(), stateOf(scene()));
  const visible = () => [0].concat(R.visibleScenes(app).map(x => x.n));

  // --- Render -------------------------------------------------------------------------------------

  function render() {
    const dark = document.documentElement.dataset.theme === 'dark';
    let body;
    if (app.page === 0) body = R.menu(app);
    else {
      const sc = scene();
      const res = result();
      if (!app.sel || !res.results.some(r => r.id === app.sel)) app.sel = sc.sel;
      body = R.scenePage(app, sc, stateOf(sc), res, app.phase);
    }
    root.innerHTML = R.header(app, dark) + body + R.footer();
  }
  function renderKeepingFocus(selector) {
    render();
    const el = selector && root.querySelector(selector);
    if (el) el.focus();
  }

  function stop() {
    app.token += 1;
    app.timers.forEach(clearTimeout);
    app.timers = [];
  }
  const later = (fn, ms) => { const t = app.token; app.timers.push(setTimeout(() => { if (t === app.token) fn(); }, ms)); };

  // --- The animation: the selected request crosses the gates, then every row is revealed ----------
  // Timers only (no requestAnimationFrame): it also finishes in a hidden tab or a headless browser.

  const GATE_MS = 420;
  const ROW_MS = 260;

  function run(done) {
    if (app.page === 0) return;
    stop();
    const sc = scene();
    const res = result();
    if (!app.sel || !res.results.some(r => r.id === app.sel)) app.sel = sc.sel;
    const finish = () => {
      res.results.forEach(r => { app.revealed[r.id] = true; });
      app.ran = true;
      app.phase = Infinity;
      render();
      if (done) later(done, 4000);
    };
    if (reduced) { finish(); return; }
    app.ran = 'running';
    app.revealed = {};
    app.phase = 0;
    render();
    const g = sc.gates.length;
    for (let k = 1; k <= g; k++) later(() => { app.phase = k; render(); }, k * GATE_MS);
    later(() => { app.phase = Infinity; app.revealed[app.sel] = true; render(); }, (g + 1) * GATE_MS);
    const others = res.results.filter(r => r.id !== app.sel);
    others.forEach((r, k) => later(() => { app.revealed[r.id] = true; render(); }, (g + 1) * GATE_MS + (k + 1) * ROW_MS));
    later(finish, (g + 1) * GATE_MS + (others.length + 1) * ROW_MS);
  }

  // After a run: clicking a request replays its crossing of the gates.
  function replay(id) {
    stop();
    app.sel = id;
    if (reduced || app.ran !== true) { render(); return; }
    const g = scene().gates.length;
    app.phase = 0;
    render();
    for (let k = 1; k <= g; k++) later(() => { app.phase = k; render(); }, k * 300);
    later(() => { app.phase = Infinity; render(); }, (g + 1) * 300);
  }

  // --- Navigation and state -----------------------------------------------------------------------

  function go(i) {
    stop();
    const vis = visible();
    if (vis.indexOf(i) === -1) {
      if (i > 0 && i <= S.SCENES.length && S.SCENES[i - 1].expert) setExpert(true);
      else i = 0;
    }
    app.page = i;
    app.ran = false;
    app.revealed = {};
    app.sel = null;
    app.phase = Infinity;
    store.set('page', PAGES[app.page]);
    if (history.replaceState) history.replaceState(null, '', location.search + '#' + PAGES[app.page]);
    render();
    window.scrollTo(0, 0);
  }
  function step(delta) {
    const vis = visible();
    const k = vis.indexOf(app.page);
    go(vis[(k + delta + vis.length) % vis.length]);
  }

  function reset() {
    stop();
    if (app.page > 0) app.state[scene().id] = S.defaults(scene());
    app.ran = false;
    app.revealed = {};
    app.sel = null;
    app.phase = Infinity;
    render();
  }

  function setControl(id, value) {
    const sc = scene();
    const c = sc.controls.find(x => x.id === id);
    if (!c) return;
    stop();
    const v = c.values.find(x => String(x) === String(value));
    if (v === undefined) return;
    stateOf(sc)[id] = v;
    app.ran = false;
    app.revealed = {};
    app.phase = Infinity;
  }

  function setExpert(on) {
    app.expert = !!on;
    store.set('expert', app.expert ? '1' : '0');
    if (!app.expert && app.page > 0 && scene().expert) { app.page = 0; app.ran = false; }
  }

  function select(id) {
    if (app.ran === true) replay(id);
    else { app.sel = id; render(); }
  }

  // Waiting screen: every visible scene in its default state, then with its first control changed.
  function autoNext() {
    const scenes = visible().slice(1);
    const k = app.autoStep % (scenes.length * 2);
    app.autoStep += 1;
    const page = scenes[Math.floor(k / 2)];
    if (k % 2 === 0) { go(page); reset(); run(autoNext); return; }
    const c = scene().controls[0];
    if (!c) { autoNext(); return; }
    setControl(c.id, c.values[1]);
    run(autoNext);
  }

  // --- Events -------------------------------------------------------------------------------------

  root.addEventListener('click', e => {
    const t = e.target.closest('button, tr[data-req], tr[data-page-row]');
    if (!t) return;
    const d = t.dataset;
    if (d.req) select(d.req);
    else if (d.pageRow) go(Number(d.pageRow));
    else if (d.page !== undefined) go(Number(d.page));
    else if (d.lang) setLang(d.lang);
    else if (d.ctl) { setControl(d.ctl, d.val); renderKeepingFocus(`[data-ctl="${d.ctl}"][data-val="${d.val}"]`); }
    else if (t.hasAttribute('data-run')) run();
    else if (t.hasAttribute('data-reset')) reset();
    else if (t.hasAttribute('data-expert')) { setExpert(!app.expert); renderKeepingFocus('header [data-expert]'); }
    else if (t.hasAttribute('data-theme-toggle')) {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
      renderKeepingFocus('[data-theme-toggle]');
    }
  });

  function setLang(lang) {
    I.L.lang = lang === 'fr' ? 'fr' : 'en';
    document.documentElement.lang = I.L.lang;
    store.set('lang', I.L.lang);
    if (app.ran === 'running') { stop(); app.ran = false; app.revealed = {}; app.phase = Infinity; }
    render();
  }
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    store.set('theme', theme);
  }

  function digitOf(e) {
    if (/^[0-9]$/.test(e.key)) return Number(e.key);
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
    return m ? Number(m[1]) : null;
  }

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (['select', 'input', 'textarea'].indexOf(tag) !== -1) return;
    const d = digitOf(e);
    if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
    else if (e.key === 'Home') { go(0); e.preventDefault(); }
    else if (e.key === 'Enter' && tag === 'tr' && e.target.dataset.req) { select(e.target.dataset.req); e.preventDefault(); }
    else if (e.key === 'Enter' && tag === 'tr' && e.target.dataset.pageRow) { go(Number(e.target.dataset.pageRow)); e.preventDefault(); }
    else if (e.key === 'Enter' && tag !== 'button' && tag !== 'a') { run(); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') reset();
    else if (e.key === 'e' || e.key === 'E') { setExpert(!app.expert); render(); }
    else if (d !== null) go(d === 0 ? 10 : d);
  });

  // --- Boot ---------------------------------------------------------------------------------------

  let dark = false;
  try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* old browser */ }
  document.documentElement.dataset.theme = store.get('theme', dark ? 'dark' : 'light');
  let lang = store.get('lang', '');
  if (!lang) lang = (navigator.language || 'en').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
  I.L.lang = lang === 'fr' ? 'fr' : 'en';
  app.expert = store.get('expert', '0') === '1';

  // Addresses: #menu, #<scene>; ?lang=fr&theme=dark (not remembered); ?expert=1; ?run=1 (results
  // shown, for screenshots); ?set=<control>:<value>,...; ?sel=<request>; ?auto=1 (waiting screen).
  const params = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams(location.hash.split('?')[1] || '');
  const param = k => params.get(k) || hashParams.get(k);
  const hash = (location.hash || '').replace(/^#/, '').split('?')[0];
  if (param('expert')) app.expert = param('expert') === '1';
  const fromHash = PAGES.indexOf(hash);
  const fromStore = PAGES.indexOf(store.get('page', 'menu'));
  app.page = fromHash >= 0 ? fromHash : (fromStore >= 0 ? fromStore : 0);
  if (app.page > 0 && scene().expert && !app.expert) {
    if (fromHash >= 0) app.expert = true; else app.page = 0;
  }
  if (param('lang')) I.L.lang = param('lang') === 'fr' ? 'fr' : 'en';
  if (param('theme')) document.documentElement.dataset.theme = param('theme') === 'dark' ? 'dark' : 'light';
  document.documentElement.lang = I.L.lang;
  if (app.page > 0 && param('set')) {
    param('set').split(',').forEach(kv => {
      const [k, v] = kv.split(':');
      setControl(k, v);
    });
  }
  if (app.page > 0 && param('sel') && result().results.some(r => r.id === param('sel'))) app.sel = param('sel');
  if (app.page > 0 && param('run')) {
    result().results.forEach(r => { app.revealed[r.id] = true; });
    app.ran = true;
  }

  window.addEventListener('hashchange', () => {
    const i = PAGES.indexOf((location.hash || '').replace(/^#/, '').split('?')[0]);
    if (i >= 0 && i !== app.page) go(i);
  });

  render();
  if (param('auto')) { app.autoStep = 0; autoNext(); }
})();
