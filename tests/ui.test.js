'use strict';
// Loads the page scripts without a browser (a vm context, no DOM), then renders the menu and every
// scene for every combination of its controls, in both languages, before and after the run, for
// every selected request and several animation phases. Catches missing translations, "undefined",
// "NaN" and exceptions before they reach the projector.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'assets');
const ctx = { console, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, isFinite, Intl };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
['world.js', 'engine.js', 'scenes.js', 'i18n.js', 'render.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
});
const { SCENES, I18N, RENDER } = ctx;

function combos(sc) {
  let out = [{}];
  sc.controls.forEach(c => {
    const next = [];
    out.forEach(s => c.values.forEach(v => next.push(Object.assign({}, s, { [c.id]: v }))));
    out = next;
  });
  return out;
}

const bad = /undefined|NaN|\[object Object\]|Infinity|\{\w+\}/;

test('the menu and the header render in both languages, expert on and off', () => {
  ['en', 'fr'].forEach(lang => [false, true].forEach(expert => {
    I18N.L.lang = lang;
    const app = { page: 0, expert };
    const html = RENDER.header(app, false) + RENDER.menu(app) + RENDER.footer();
    assert.ok(!bad.test(html), `${lang} ${expert}: ${(html.match(bad) || [])[0]}`);
    assert.equal((html.match(/data-page="\d+"/g) || []).length, expert ? 11 : 6);
  }));
  I18N.L.lang = 'en';
});

test('every scene renders every combination, both languages, every request, before and after the run', () => {
  let renders = 0;
  ['en', 'fr'].forEach(lang => {
    I18N.L.lang = lang;
    SCENES.SCENES.forEach((sc, i) => combos(sc).forEach(st => {
      const res = SCENES.run(sc, st);
      res.results.forEach(r => {
        const all = {};
        res.results.forEach(x => { all[x.id] = true; });
        const states = [
          { ran: false, revealed: {}, phase: Infinity },
          { ran: 'running', revealed: {}, phase: 1 },
          { ran: true, revealed: all, phase: Infinity },
        ];
        states.forEach(s => {
          const app = Object.assign({ page: i + 1, expert: true, sel: r.id }, s);
          const html = RENDER.scenePage(app, sc, res.state, res, s.phase);
          assert.ok(!bad.test(html), `${sc.id} ${JSON.stringify(st)} ${r.id} ${lang} ${s.ran}: ${(html.match(bad) || [])[0]}`);
          renders++;
        });
      });
    }));
  });
  I18N.L.lang = 'en';
  assert.ok(renders > 300, String(renders));
});

test('after the run, the selected request shows its stamp, its trace and the real error', () => {
  const sc = SCENES.byId('slide');
  const res = SCENES.run(sc, {});
  const all = {};
  res.results.forEach(x => { all[x.id] = true; });
  const html = RENDER.scenePage({ page: 1, expert: false, sel: 'x-put', ran: true, revealed: all }, sc, res.state, res, Infinity);
  assert.ok(html.indexOf('stamp s-explicit') !== -1);
  assert.ok(html.indexOf('with an explicit deny in a resource-based policy') !== -1);
  assert.ok(html.indexOf('st st-deny') !== -1, 'the Deny statement is highlighted');
  assert.ok(html.indexOf('aws s3api put-object --bucket bucket-x --key report.csv --body report.csv --profile jane') !== -1);
  const before = RENDER.scenePage({ page: 1, expert: false, sel: 'x-put', ran: false, revealed: {} }, sc, res.state, res, Infinity);
  assert.ok(before.indexOf('k-explicit') === -1 && before.indexOf('An error occurred') === -1 && before.indexOf('st-deny') === -1, 'nothing is given away before the run');
  assert.ok(before.indexOf('stamp s-wait') !== -1);
});
