/* Every piece of HTML the page shows, built as strings from the scene results. No DOM, so the tests
   can render every scene in Node. Works in the browser (window.RENDER) and in Node (module.exports).
   app.js owns the state, the events and the animation; it calls these functions. */
(function (global) {
  'use strict';

  const I = global.I18N || require('./i18n.js');
  const S = global.SCENES || require('./scenes.js');
  const W = global.WORLD || require('./world.js');
  const { tr, esc, md } = I;

  // Scenes where where-from and the credentials matter: show them under each request.
  const SHOW_CONTEXT = { compose: true, mfa: true, sourceIp: true };
  const lowerFirst = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

  // --- Small pieces -------------------------------------------------------------------------------

  const whoName = id => tr(I.WHO[id]);
  const gateName = t => tr(I.GATES[t].name);
  const sidOf = (world, scan) => (scan ? scan.sid || world.policies[scan.pid].name : '');

  function reqLabel(r) {
    const q = r.req;
    return `${q.who.icon} <strong>${esc(whoName(q.who.id))}</strong> · <code>${esc(q.action)}</code> · ${esc(q.bucket)}`;
  }

  function ctxLine(r) {
    const q = r.req;
    const place = W.PLACES[q.place];
    const where = place.ip ? `${place.icon} ${esc(tr(I.PLACES[q.place]))} <code>${esc(place.ip)}</code>` : `${place.icon} ${esc(tr(I.PLACES[q.place]))} <code>${esc(place.vpce)}</code>`;
    const c = I.CREDS[q.creds];
    const creds = c ? `${c.icon} ${md(tr(c.label, { key: '`' + W.ACCESS_KEY + '`' }))}` : '';
    return `${where} · ${creds}`;
  }

  function kindBadge(r) {
    const K = I.KINDS[r.decision];
    return `<span class="kind k-${r.decision}">${K.icon} ${esc(tr(K.label))}</span>`;
  }

  function byText(world, r) {
    const B = I.BY;
    if (r.decision === 'explicit') {
      return md(tr(B.explicit, { icon: I.GATES[r.by].icon, gate: tr(I.GATES[r.by].short), sid: sidOf(world, r.denyHit) }));
    }
    if (r.decision === 'implicit') {
      if (r.cross && (r.by === 'identity' || r.by === 'resource')) {
        const acct = r.by === 'identity' ? r.req.who.account : r.req.resourceAccount;
        return md(tr(B.crossImplicit, { icon: I.GATES[r.by].icon, acct }));
      }
      return md(tr(B.implicit, { icon: I.GATES[r.by].icon, gate: tr(I.GATES[r.by].short) }));
    }
    if (r.cross) return md(tr(B.crossBoth));
    return md(tr(B[r.grant] || B.both));
  }

  // --- Header, footer, menu -----------------------------------------------------------------------

  function visibleScenes(app) {
    return S.SCENES.map((s, i) => ({ s, n: i + 1 })).filter(x => app.expert || !x.s.expert);
  }

  function header(app, dark) {
    const pills = visibleScenes(app).map(({ s, n }) => `<button type="button" class="pill ${s.expert ? 'x' : ''}" data-page="${n}" aria-current="${app.page === n}" title="${esc(tr(I.SCENES[s.id].title).replace(/`/g, ''))}">${n}${s.star ? '<span class="star">⭐</span>' : ''}</button>`).join('');
    return `<header class="top">
      <div class="brand"><span class="logo" aria-hidden="true">🛂</span>
        <div><div class="brand-title">${esc(tr(I.UI.title))}</div><div class="brand-sub">${esc(tr(I.UI.subtitle))}</div></div></div>
      <nav class="pills" aria-label="scenes"><button type="button" class="pill menu" data-page="0" aria-current="${app.page === 0}">☰ ${esc(tr(I.UI.menu))}</button>${pills}</nav>
      <div class="tools">
        <button type="button" class="seg-btn" data-expert aria-pressed="${!!app.expert}" title="${esc(tr(app.expert ? I.UI.expertOn : I.UI.expertOff))}">🎓 ${esc(tr(I.UI.expert))}</button>
        <div class="seg" role="group" aria-label="${esc(tr(I.UI.language))}">
          <button type="button" data-lang="en" aria-pressed="${I.L.lang === 'en'}">EN</button>
          <button type="button" data-lang="fr" aria-pressed="${I.L.lang === 'fr'}">FR</button>
        </div>
        <button type="button" class="icon-btn" data-theme-toggle title="${esc(tr(dark ? I.UI.themeToLight : I.UI.themeToDark))}" aria-label="${esc(tr(dark ? I.UI.themeToLight : I.UI.themeToDark))}">${dark ? '☀️' : '🌙'}</button>
      </div>
    </header>`;
  }

  const footer = () => `<footer class="foot"><span>${esc(tr(I.UI.disclaimer))}</span><span class="keys">${esc(tr(I.UI.keys))}</span></footer>`;

  function ruleCard(highlight) {
    return `<ol class="ladder">${I.UI.rules.map((x, k) => `<li class="${highlight === k ? 'on r' + k : ''}">${md(tr(x))}</li>`).join('')}</ol>`;
  }

  function menu(app) {
    const M = I.MENU;
    const row = ({ s, n }) => `<tr data-page-row="${n}" tabindex="0">
      <td class="c">${n}</td><td><strong>${md(tr(I.SCENES[s.id].title))}</strong> ${s.star ? '⭐' : ''}</td>
      <td class="c">${s.min}</td><td>${md(tr(I.SCENES[s.id].point))}</td></tr>`;
    const all = S.SCENES.map((s, i) => ({ s, n: i + 1 }));
    const head = `<thead><tr><th class="c">${M.cols.n}</th><th>${esc(tr(M.cols.scene))}</th><th class="c">${M.cols.min}</th><th>${esc(tr(M.cols.point))}</th></tr></thead>`;
    const expert = app.expert
      ? `<section class="card"><h2>🎓 ${esc(tr(M.expertTitle))}</h2><table class="menu-t">${head}<tbody>${all.filter(x => x.s.expert).map(row).join('')}</tbody></table></section>`
      : `<section class="card expert-off"><h2>🎓 ${esc(tr(M.expertTitle))}</h2><p>${md(tr(M.expertHidden))}</p><button type="button" class="btn" data-expert>${esc(tr(M.showExpert))}</button></section>`;
    return `<main class="page menu">
      <h1>${esc(tr(M.title))}</h1>
      <p class="lead">${md(tr(M.lead))}</p>
      <div class="menu-grid">
        <div class="menu-main">
          <section class="card"><h2>${esc(tr(M.core))}</h2><table class="menu-t">${head}<tbody>${all.filter(x => !x.s.expert).map(row).join('')}</tbody></table></section>
          ${expert}
        </div>
        <div class="menu-side">
          <section class="card"><h2>${esc(tr(I.UI.rule))}</h2>${ruleCard(-1)}</section>
          <section class="card"><h2>${esc(tr(M.paths))}</h2><ul class="paths">${M.pathList.map(p => `<li>${md(tr(p))}</li>`).join('')}</ul></section>
          <section class="card"><h2>${esc(tr(M.cast))}</h2><ul class="paths">${M.castList.map(p => `<li>${md(tr(p))}</li>`).join('')}</ul></section>
        </div>
      </div>
    </main>`;
  }

  // --- Controls and results -----------------------------------------------------------------------

  function controlsCard(sc, st) {
    const T = I.SCENES[sc.id];
    const ctls = sc.controls.map(c => {
      const C = T.controls[c.id];
      const opts = c.values.map(v => `<button type="button" class="opt" data-ctl="${c.id}" data-val="${esc(v)}" aria-pressed="${String(st[c.id]) === String(v)}">${md(tr(C.options[v].label))}</button>`).join('');
      return `<div class="ctl"><div class="ctl-lbl">${md(tr(C.label))}</div><div class="opts">${opts}</div>
        <div class="how">${md(tr(C.options[st[c.id]].how))}</div></div>`;
    }).join('');
    return `<section class="card ctls"><h2>${esc(tr(I.UI.controls))}</h2>${ctls}
      <div class="actions"><button type="button" class="btn primary" data-run>${esc(tr(I.UI.run))}</button>
      <button type="button" class="btn ghost" data-reset>${esc(tr(I.UI.reset))}</button></div></section>`;
  }

  function resultRow(sc, res, r, app) {
    const shown = !!app.revealed[r.id];
    return `<tr data-req="${esc(r.id)}" class="${app.sel === r.id ? 'sel' : ''} ${shown ? 'shown k-' + r.decision : ''}" tabindex="0">
      <td><div class="rname">${reqLabel(r)}</div>${SHOW_CONTEXT[sc.id] ? `<div class="rctx">${ctxLine(r)}</div>` : ''}</td>
      <td>${shown ? kindBadge(r) : '<span class="q">?</span>'}</td><td class="by">${shown ? byText(res.world, r) : ''}</td></tr>`;
  }

  function banner(res, app) {
    if (app.ran !== true) return `<div class="banner b-info">🤔 ${md(tr(I.UI.guess))}</div>`;
    const c = res.counts;
    const cls = c.explicit ? 'b-bad' : c.implicit ? 'b-warn' : 'b-ok';
    return `<div class="banner ${cls}">${md(tr(I.UI.counts, c))} · ${esc(tr(I.UI.yourGuess))}</div>`;
  }

  function resultsCard(sc, res, app) {
    const C = I.UI.cols;
    return `<section class="card results"><h2>${esc(tr(I.UI.results))}</h2>
      <table class="req-t"><thead><tr><th>${esc(tr(C.request))}</th><th>${esc(tr(C.result))}</th><th>${esc(tr(C.by))}</th></tr></thead>
      <tbody>${res.results.map(r => resultRow(sc, res, r, app)).join('')}</tbody></table>
      <div class="banner-slot">${banner(res, app)}</div></section>`;
  }

  // --- The gates ----------------------------------------------------------------------------------

  // phase: how many gates are lit (0 = none, Infinity = all and the verdict).
  function gateTile(sc, res, r, t, k, phase) {
    const g = r.gates[t];
    const G = I.GATES[t];
    const lit = k < phase;
    const state = !lit ? 'wait' : g.state;
    const names = g.policies.map(id => res.world.policies[id].name).join(', ');
    const sub = g.state === 'na' ? esc(tr(G.na)) : `<code>${esc(names)}</code>`;
    let label = '';
    if (state === 'deny') label = `⛔ ${esc(tr(I.GATE_STATE.deny))} · <code>${esc(sidOf(res.world, g.deny[0]))}</code>`;
    else if (state === 'allow') label = `✔ ${esc(tr(I.GATE_STATE.allow))} · <code>${esc(sidOf(res.world, g.allow[0]))}</code>`;
    else if (state === 'none') label = `○ ${esc(tr(I.GATE_STATE.none))}`;
    else if (state === 'na') label = '–';
    else label = '?';
    let acct = '';
    if (r.cross && (t === 'identity' || t === 'resource')) acct = `<div class="g-acct">${esc(tr(I.UI.inAccount, { acct: t === 'identity' ? r.req.who.account : r.req.resourceAccount }))}</div>`;
    return `<div class="gate g-${state}" data-gate="${t}">
      <div class="g-head"><span class="g-icon" aria-hidden="true">${G.icon}</span> ${esc(tr(G.short))}</div>
      <div class="g-sub">${sub}</div>${acct}
      <div class="g-state">${label}</div></div>`;
  }

  // Lets long ARNs break after ':' and '/' rather than mid-word.
  function wbr(s) { return esc(s).replace(/([:/])/g, '$1<wbr>'); }

  function pipeline(sc, res, r, app, phase) {
    if (!r) return `<section class="card pipecard"><h2>${esc(tr(I.UI.path, { req: '' }))}</h2><p class="note">${esc(tr(I.UI.pathHint))}</p></section>`;
    const shown = !!app.revealed[r.id] || app.ran === 'running';
    const ph = shown ? phase : 0;
    const done = shown && ph === Infinity;
    const q = r.req;
    const ticket = `<div class="ticket">
        <div class="t-who"><span class="t-icon" aria-hidden="true">${q.who.icon}</span><div><strong>${esc(whoName(q.who.id))}</strong> <span class="muted">${esc(tr(I.WHO_KIND[q.who.type]))}</span>
          <div class="t-arn"><code>${wbr(q.who.arn)}</code></div></div></div>
        <div class="t-row"><code class="big">${esc(q.action)}</code></div>
        <div class="t-row"><code>${wbr(q.resource)}</code></div>
        <div class="t-row small">${ctxLine(r)}</div>
      </div>`;
    const gates = sc.gates.map((t, k) => gateTile(sc, res, r, t, k, ph)).join('<span class="g-arrow" aria-hidden="true">›</span>');
    const hl = done ? { explicit: 0, allow: 1, implicit: 2 }[r.decision] : -1;
    const stamp = done ? `<div class="stamp s-${r.decision}">${esc(tr(I.UI.stamp[r.decision]))}</div>` : '<div class="stamp s-wait">?</div>';
    return `<section class="card pipecard"><h2>${md(tr(I.UI.path, { req: '' }))}${reqLabel(r)}</h2>
      <div class="pipe${sc.gates.length >= 4 ? ' stacked' : ''}">${ticket}<span class="g-arrow big" aria-hidden="true">➜</span><div class="gates">${gates}</div></div>
      <div class="verdict"><div><div class="v-title">${esc(tr(I.UI.rule))}</div>${ruleCard(hl)}</div>${stamp}</div></section>`;
  }

  // --- Trace --------------------------------------------------------------------------------------

  function condLines(sc, res, r) {
    const out = [];
    sc.gates.forEach(t => r.gates[t].scans.forEach(s => {
      if (!s.cond.parts.length || !s.action || !s.resource || !s.principal) return;
      s.cond.parts.forEach((p, k) => {
        const last = k === s.cond.parts.length - 1;
        const C = I.CODES;
        const tail = !last ? '' : tr(s.effect === 'Deny' ? (s.cond.ok ? C.condDeny : C.condNoDeny) : (s.cond.ok ? C.condAllow : C.condNoAllow));
        out.push({
          ok: s.effect === 'Deny' ? !s.cond.ok : s.cond.ok,
          html: md(tr(C.cond, {
            sid: sidOf(res.world, s), op: p.op, key: p.key,
            value: p.present ? tr(C.condPresent, { v: p.value }) : tr(C.condAbsent),
            result: tr(p.result ? C.true : C.false), tail,
          })),
          icon: '🔎',
        });
      });
    }));
    return out;
  }

  function stepLine(sc, res, r, step) {
    const g = r.gates;
    const C = I.CODES;
    let code = step.code;
    if (code === 'res-none' && g.resource.state === 'na') code = 'res-nopolicy';
    const firstAllow = t => (g[t].allow && g[t].allow[0]) || null;
    const n = sc.gates.reduce((a, t) => a + g[t].policies.length, 0);
    const p = {
      n,
      gate: step.type ? lowerFirst(gateName(step.type)) : '',
      sid: code === 'deny-found' ? sidOf(res.world, r.denyHit)
        : code === 'res-direct' || code === 'res-role' || code === 'x-res-allow' ? sidOf(res.world, firstAllow('resource'))
          : sidOf(res.world, firstAllow('identity')),
      kind: step.kind ? tr(I.PRINCIPAL_KIND[step.kind]) : '',
      acct: code.indexOf('x-res') === 0 ? r.req.resourceAccount : r.req.who.account,
    };
    return { ok: step.ok, html: md(tr(C[code], p)), icon: step.type ? I.GATES[step.type].icon : '⛔' };
  }

  function traceCard(sc, res, r, app) {
    if (!r || app.revealed[r.id] !== true) {
      return `<section class="card trace"><h2>${md(tr(I.UI.trace, { req: '' }))}${r ? reqLabel(r) : ''}</h2><p class="note">${esc(tr(app.ran === true ? I.UI.traceHint : I.UI.guess))}</p></section>`;
    }
    const steps = r.steps.filter(s => !s.type || s.type === 'identity' || s.type === 'resource' || sc.gates.indexOf(s.type) !== -1 || s.code === 'deny-found');
    const lines = condLines(sc, res, r).concat(steps.map(s => stepLine(sc, res, r, s)));
    const last = r.steps[r.steps.length - 1];
    if (r.decision === 'allow' && ['id-allow', 'id-skip', 'pb-allow', 'sp-allow'].indexOf(last.code) !== -1) {
      lines.push({ ok: true, html: md(tr(I.CODES['final-allow'])), icon: '✅' });
    }
    const items = lines.map(l => `<li class="${l.ok ? 'ok' : 'ko'}"><span class="t-icon" aria-hidden="true">${l.icon}</span><span class="t-text">${l.html}</span><span class="t-mark">${l.ok ? '✔' : '✖'}</span></li>`).join('');
    return `<section class="card trace"><h2>${md(tr(I.UI.trace, { req: '' }))}${reqLabel(r)}</h2><ol class="steps">${items}</ol>
      </section>`;
  }

  // --- Policies as JSON, with the matching statements highlighted ---------------------------------

  function jsonValue(v, depth) {
    const pad = '  '.repeat(depth + 1);
    const end = '  '.repeat(depth);
    if (Array.isArray(v)) {
      if (v.length === 1 && typeof v[0] !== 'object') return '[' + jsonValue(v[0], depth) + ']';
      return '[\n' + v.map(x => pad + jsonValue(x, depth + 1)).join(',\n') + '\n' + end + ']';
    }
    if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      return '{\n' + keys.map(k => `${pad}<span class="j-key">"${esc(k)}"</span>: ${jsonValue(v[k], depth + 1)}`).join(',\n') + '\n' + end + '}';
    }
    return typeof v === 'string' ? `<span class="j-str">"${esc(v)}"</span>` : `<span class="j-lit">${esc(String(v))}</span>`;
  }

  function policyJson(p, scans, show) {
    const sts = p.doc.Statement;
    const blocks = sts.map((st, i) => {
      const s = scans ? scans[i] : null;
      let cls = '';
      if (show && s) {
        if (s.applies) cls = s.effect === 'Deny' ? 'st-deny' : 'st-allow';
        else if (s.action && s.resource && s.principal) cls = 'st-cond';
      }
      return `<span class="st ${cls}">    ${jsonValue(st, 2)}${i < sts.length - 1 ? ',' : ''}</span>`;
    }).join('');
    return `<pre class="json"><span class="ln">{</span><span class="ln">  <span class="j-key">"Version"</span>: <span class="j-str">"${esc(p.doc.Version)}"</span>,</span><span class="ln">  <span class="j-key">"Statement"</span>: [</span>${blocks}<span class="ln">  ]</span><span class="ln">}</span></pre>`;
  }

  function policiesCard(sc, res, r, app) {
    const show = !!(r && app.revealed[r.id] === true);
    const sel = r || res.results[0];
    const items = S.policiesFor(sc, res, sel).map(({ id, type, p }) => {
      const scans = sel.gates[type].scans.filter(s => s.pid === id);
      let where = '';
      if (type === 'resource') where = tr(I.UI.onBucket, { bucket: p.on });
      else if (type === 'scp' || type === 'rcp') where = tr(I.UI.inAccount, { acct: W.MAIN });
      else where = tr(I.UI.attachedTo, { who: whoName(p.on) }) + (p.account ? ' · ' + tr(I.UI.inAccount, { acct: p.account }) : '');
      return `<div class="pol"><h3>${I.GATES[type].icon} ${esc(tr(I.GATES[type].short))} <code>${esc(p.name)}</code> <span class="muted">${esc(where)}</span></h3>
        ${p.arn ? `<div class="pol-arn"><code>${esc(p.arn)}</code></div>` : ''}${policyJson(p, scans, show)}</div>`;
    }).join('');
    return `<section class="card pols"><h2>${esc(tr(I.UI.policies))}</h2>${show ? `<p class="note">${esc(tr(I.UI.policiesHint))}</p>` : ''}${items || `<p class="note">${esc(tr(I.UI.noPolicy))}</p>`}</section>`;
  }

  // --- The real call ------------------------------------------------------------------------------

  const OUTPUT = {
    GetObject: '{\n    "ContentLength": 2048,\n    "ContentType": "text/csv",\n    "ETag": "\\"6805f2cfc46c0f04559748bb039d69ae\\""\n}',
    PutObject: '{\n    "ETag": "\\"6805f2cfc46c0f04559748bb039d69ae\\""\n}',
    DeleteObject: '# (no output: the object is deleted)',
    ListObjectsV2: '{\n    "Contents": [\n        { "Key": "report.csv", "Size": 2048 }\n    ]\n}',
  };

  function cli(r) {
    const q = r.req;
    const lines = [];
    let profile = q.who.profile;
    if (q.creds === 'console-mfa') {
      lines.push('# Jane works in the console, signed in with MFA. CLI equivalent: an MFA session');
      lines.push(`aws sts get-session-token --serial-number arn:aws:iam::${q.who.account}:mfa/jane --token-code 123456 --profile jane`);
      profile = 'jane-mfa';
    } else if (q.who.type === 'role') {
      lines.push(`# Profile "${profile}": role_arn = ${q.who.roleArn}`);
    } else {
      lines.push(`# Profile "${profile}": long-term access key ${q.creds === 'key' ? W.ACCESS_KEY : ''}`.trim());
    }
    const place = W.PLACES[q.place];
    lines.push(place.ip ? `# Sent from ${place.ip}` : `# Sent from an EC2 instance, through the VPC endpoint ${place.vpce}`);
    const base = `--bucket ${q.bucket}`;
    const cmd = {
      GetObject: `aws s3api get-object ${base} --key ${q.key} ${q.key}`,
      PutObject: `aws s3api put-object ${base} --key ${q.key} --body ${q.key}`,
      DeleteObject: `aws s3api delete-object ${base} --key ${q.key}`,
      ListObjectsV2: `aws s3api list-objects-v2 ${base}`,
    }[q.op];
    lines.push(`${cmd} --profile ${profile}`);
    return lines.join('\n');
  }

  function callCard(sc, res, r, app) {
    const sel = r || res.results[0];
    const shown = !!app.revealed[sel.id];
    const out = !shown ? '?' : sel.message || OUTPUT[sel.req.op];
    return `<section class="card"><h2>${esc(tr(I.UI.realCall))}</h2><p class="note">${esc(tr(I.UI.realCallHint))}</p>
      <pre class="code">${esc(cli(sel))}</pre><pre class="code out ${shown ? (sel.message ? 'err' : 'okc') : ''}">${esc(out)}</pre></section>`;
  }

  // --- The scene page -----------------------------------------------------------------------------

  function scenePage(app, sc, st, res, phase) {
    const T = I.SCENES[sc.id];
    const n = S.SCENES.indexOf(sc) + 1;
    const r = res.results.find(x => x.id === app.sel) || null;
    return `<main class="page scene">
      <div class="scene-num">${n} / ${S.SCENES.length} · ${sc.min} ${I.UI.min}${sc.star ? ' · ⭐' : ''}${sc.expert ? ` · <span class="badge x">🎓 ${esc(tr(I.UI.expertBadge))}</span>` : ''}</div>
      <h1>${md(tr(T.title))}</h1>
      <p class="lead">${md(tr(T.story))}</p>
      <div class="stage">
        <div class="main-col">${pipeline(sc, res, r, app, phase)}${resultsCard(sc, res, app)}</div>
        <div class="side">${controlsCard(sc, st)}</div>
      </div>
      <section class="point"><p>${md(tr(T.point))}</p></section>
      <div class="two">
        <div class="col">${traceCard(sc, res, r, app)}${callCard(sc, res, r, app)}
          <section class="card facts"><h2>${esc(tr(I.UI.facts))}</h2><ul>${T.facts.map(f => `<li>${md(tr(f))}</li>`).join('')}</ul></section></div>
        <div class="col">${policiesCard(sc, res, r, app)}</div>
      </div>
    </main>`;
  }

  const API = { header, footer, menu, scenePage, pipeline, resultRow, cli, policyJson, visibleScenes, byText, reqLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.RENDER = API;
})(typeof window !== 'undefined' ? window : globalThis);
