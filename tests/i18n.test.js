// Every text exists in both languages, and every id or code the engine produces has a text.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const I = require('../assets/i18n.js');
const S = require('../assets/scenes.js');

function walk(x, path, out) {
  if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (x && typeof x === 'object') {
    if ('en' in x || 'fr' in x) out.push([path, x]);
    Object.keys(x).forEach(k => { if (k !== 'en' && k !== 'fr') walk(x[k], `${path}.${k}`, out); });
  }
}

test('every translated text has en and fr, same placeholders, balanced backticks', () => {
  const out = [];
  ['UI', 'WHO', 'WHO_KIND', 'PLACES', 'CREDS', 'KINDS', 'GATES', 'GATE_STATE', 'PRINCIPAL_KIND', 'CODES', 'BY', 'MENU', 'SCENES'].forEach(k => walk(I[k], k, out));
  assert.ok(out.length > 200, String(out.length));
  for (const [path, x] of out) {
    assert.ok(typeof x.en === 'string' && x.en.trim(), `${path}.en`);
    assert.ok(typeof x.fr === 'string' && x.fr.trim(), `${path}.fr`);
    const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
    assert.equal(ph(x.en), ph(x.fr), `${path}: placeholders`);
    for (const s of [x.en, x.fr]) assert.equal((s.match(/`/g) || []).length % 2, 0, `${path}: backticks`);
  }
});

test('every scene, control and option has its texts', () => {
  for (const sc of S.SCENES) {
    const T = I.SCENES[sc.id];
    assert.ok(T && T.title && T.story && T.point && T.facts.length >= 3, sc.id);
    for (const c of sc.controls) {
      assert.ok(T.controls[c.id], `${sc.id}.${c.id}`);
      for (const v of c.values) assert.ok(T.controls[c.id].options[v] && T.controls[c.id].options[v].how, `${sc.id}.${c.id}.${v}`);
    }
  }
});

test('every step code, gate and principal kind the engine produces has a text', () => {
  for (const sc of S.SCENES) {
    const states = [{}].concat(...sc.controls.map(c => c.values.slice(1).map(v => ({ [c.id]: v }))));
    for (const st of states) {
      for (const r of S.run(sc, st).results) {
        assert.ok(I.KINDS[r.decision], r.decision);
        for (const s of r.steps) {
          assert.ok(I.CODES[s.code], s.code);
          if (s.type) assert.ok(I.GATES[s.type], s.type);
          if (s.kind) assert.ok(I.PRINCIPAL_KIND[s.kind], s.kind);
        }
        assert.ok(I.WHO[r.req.who.id] && I.PLACES[r.req.place] && I.CREDS[r.req.creds], `${sc.id} ${r.id}`);
      }
    }
  }
});

test('French typography: a non-breaking space before ? and :', () => {
  I.L.lang = 'fr';
  assert.ok(I.tr(I.UI.title).indexOf('\u00a0?') !== -1);
  assert.ok(I.tr({ en: 'a: b', fr: 'a : b' }).indexOf('a\u00a0: b') === 0);
  I.L.lang = 'en';
});
