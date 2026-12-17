/* The 10 scenes: their controls, how each control changes the policies, and the requests they send.
   No DOM. Works in the browser (window.SCENES) and in Node (module.exports).
   Scenes 1 to 5 are the core (identity policy, bucket policy, explicit Deny); 6 to 10 the expert
   level (conditions, boundaries, session policies, cross-account, organization guardrails).
   The default value of each control is the interesting case: press Run first. */
(function (global) {
  'use strict';

  const W = global.WORLD || require('./world.js');
  const E = global.ENGINE || require('./engine.js');
  const { MAIN, MGMT, ORG_ID, OFFICE, VPCE, X, Y, doc, principal, userArn, put } = W;

  const req = (id, who, action, bucket, extra) => Object.assign({ id, who, action, bucket }, extra || {});
  const ACTION_OF = { get: 's3:GetObject', put: 's3:PutObject', list: 's3:ListBucket', del: 's3:DeleteObject' };
  const SHORT = { 's3:GetObject': 'get', 's3:PutObject': 'put', 's3:ListBucket': 'list', 's3:DeleteObject': 'del' };

  // A bucket-x policy with one Deny statement and no Allow.
  const guardX = (sid, condition) => ({
    type: 'resource', name: 'bucket-x', on: 'bucket-x',
    doc: doc([{ Sid: sid, Effect: 'Deny', Principal: '*', Action: ['s3:DeleteObject', 's3:DeleteBucket'], Resource: [X, `${X}/*`], Condition: condition }]),
  });

  const SCENES = [
    // ---------------------------------------------------------------------------------------- core
    {
      id: 'slide', min: 3, star: true, expert: false,
      gates: ['identity', 'resource'],
      controls: [{ id: 'xDeny', values: ['present', 'removed'] }],
      world(w, s) {
        if (s.xDeny === 'removed') {
          put(w, 'bucketX', Object.assign({}, W.POLICIES.bucketX, { doc: doc([W.POLICIES.bucketX.doc.Statement[0]]) }));
        }
      },
      requests: () => ['bucket-x', 'bucket-y'].flatMap(b => ['get', 'put', 'list'].map(a => req(`${b.slice(-1)}-${a}`, 'jane', ACTION_OF[a], b))),
      sel: 'x-put',
    },
    {
      id: 'nobody', min: 2, star: false, expert: false,
      gates: ['identity', 'resource'],
      controls: [{ id: 'grant', values: ['nothing', 'bucket', 'identity'] }],
      world(w, s) {
        if (s.grant === 'bucket') {
          const st = W.POLICIES.bucketX.doc.Statement;
          put(w, 'bucketX', Object.assign({}, W.POLICIES.bucketX, {
            doc: doc(st.concat([{ Sid: 'BobRead', Effect: 'Allow', Principal: principal(userArn('bob')), Action: ['s3:GetObject', 's3:ListBucket'], Resource: [X, `${X}/*`] }])),
          }));
        }
        if (s.grant === 'identity') w.identity.bob = ['bobReadX'];
      },
      requests: () => [req('x-get', 'bob', 's3:GetObject', 'bucket-x'), req('x-list', 'bob', 's3:ListBucket', 'bucket-x'), req('y-put', 'bob', 's3:PutObject', 'bucket-y')],
      sel: 'x-get',
    },
    {
      id: 'denyWins', min: 2, star: true, expert: false,
      gates: ['identity', 'resource'],
      controls: [{ id: 'jane', values: ['admin', 'janeS3'] }, { id: 'deny', values: ['bucket', 'identity'] }],
      world(w, s) {
        const base = s.jane === 'admin' ? ['admin'] : ['janeS3'];
        if (s.deny === 'identity') {
          put(w, 'bucketX', Object.assign({}, W.POLICIES.bucketX, { doc: doc([W.POLICIES.bucketX.doc.Statement[0]]) }));
          w.identity.jane = base.concat(['janeNoWrites']);
        } else {
          w.identity.jane = base;
        }
      },
      requests: () => [req('x-put', 'jane', 's3:PutObject', 'bucket-x'), req('x-del', 'jane', 's3:DeleteObject', 'bucket-x'), req('y-put', 'jane', 's3:PutObject', 'bucket-y')],
      sel: 'x-put',
    },
    {
      id: 'wildcards', min: 3, star: false, expert: false,
      gates: ['identity', 'resource'],
      controls: [{ id: 'resource', values: ['objects', 'both'] }, { id: 'action', values: ['starObject', 'getStar'] }],
      world(w, s) {
        w.resource = {};
        w.identity.app = ['appWild'];
        put(w, 'appWild', {
          type: 'identity', name: 'AppBucketX', on: 'app', inline: true,
          doc: doc([{ Sid: 'BucketX', Effect: 'Allow', Action: [s.action === 'getStar' ? 's3:Get*' : 's3:*Object', 's3:ListBucket'], Resource: s.resource === 'both' ? [X, `${X}/*`] : `${X}/*` }]),
        });
      },
      requests: () => [req('x-get', 'app', 's3:GetObject', 'bucket-x'), req('x-put', 'app', 's3:PutObject', 'bucket-x'), req('x-del', 'app', 's3:DeleteObject', 'bucket-x'),
        req('x-list', 'app', 's3:ListBucket', 'bucket-x'), req('y-get', 'app', 's3:GetObject', 'bucket-y')],
      sel: 'x-list',
    },
    {
      id: 'compose', min: 3, star: false, expert: false,
      gates: ['identity', 'resource'],
      controls: [
        { id: 'who', values: ['jane', 'bob', 'app'] },
        { id: 'action', values: ['put', 'get', 'list', 'del'] },
        { id: 'bucket', values: ['bucket-x', 'bucket-y'] },
        { id: 'from', values: ['office', 'home', 'unknown'] },
      ],
      world() {},
      requests: s => [req('mine', s.who, ACTION_OF[s.action], s.bucket, { from: s.from })],
      sel: 'mine',
    },
    // -------------------------------------------------------------------------------------- expert
    {
      id: 'mfa', min: 4, star: true, expert: true,
      gates: ['identity', 'resource'],
      controls: [{ id: 'op', values: ['Bool', 'BoolIfExists'] }],
      world(w, s) {
        w.identity.jane = ['janeOps'];
        w.identity.app = ['appOps'];
        put(w, 'bucketX', guardX('DenyDeleteWithoutMfa', { [s.op]: { 'aws:MultiFactorAuthPresent': 'false' } }));
      },
      requests: () => [
        req('console', 'jane', 's3:DeleteObject', 'bucket-x', { creds: 'console-mfa', from: 'office' }),
        req('key', 'jane', 's3:DeleteObject', 'bucket-x', { creds: 'key', from: 'unknown' }),
        req('role', 'app', 's3:DeleteObject', 'bucket-x', { creds: 'session', from: 'office' }),
      ],
      sel: 'key',
    },
    {
      id: 'sourceIp', min: 3, star: false, expert: true,
      gates: ['identity', 'resource'],
      controls: [{ id: 'vpce', values: ['none', 'exception'] }],
      world(w, s) {
        w.identity.jane = ['janeOps'];
        w.identity.app = ['appOps'];
        const cond = { NotIpAddress: { 'aws:SourceIp': OFFICE } };
        if (s.vpce === 'exception') cond.StringNotEquals = { 'aws:SourceVpce': VPCE };
        put(w, 'bucketX', guardX('DeleteOnlyFromTheOffice', cond));
      },
      requests: () => [
        req('office', 'jane', 's3:DeleteObject', 'bucket-x', { from: 'office' }),
        req('unknown', 'jane', 's3:DeleteObject', 'bucket-x', { from: 'unknown' }),
        req('vpce', 'app', 's3:DeleteObject', 'bucket-x', { from: 'vpce' }),
      ],
      sel: 'vpce',
    },
    {
      id: 'boundary', min: 4, star: true, expert: true,
      gates: ['identity', 'resource', 'boundary', 'session'],
      controls: [{ id: 'grantTo', values: ['role', 'session', 'none'] }, { id: 'session', values: ['none', 'getOnly'] }],
      world(w, s) {
        w.identity.app = ['appS3'];
        w.boundary.app = 'appBoundary';
        put(w, 'appBoundary', {
          type: 'boundary', name: 'AppBoundary', arn: `arn:aws:iam::${MAIN}:policy/AppBoundary`, on: 'app',
          doc: doc([{ Sid: 'ReadOnlyCeiling', Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: '*' }]),
        });
        w.resource = {};
        if (s.grantTo !== 'none') {
          const who = s.grantTo === 'role' ? W.PRINCIPALS.app.roleArn : W.PRINCIPALS.app.arn;
          w.resource['bucket-y'] = 'bucketYApp';
          put(w, 'bucketYApp', {
            type: 'resource', name: 'bucket-y', on: 'bucket-y',
            doc: doc([{ Sid: 'AppWritesReports', Effect: 'Allow', Principal: principal(who), Action: 's3:PutObject', Resource: `${Y}/*` }]),
          });
        }
        if (s.session === 'getOnly') {
          w.session.app = 'appSession';
          put(w, 'appSession', {
            type: 'session', name: 'session policy', on: 'app', inline: true,
            doc: doc([{ Sid: 'ThisJobOnlyReads', Effect: 'Allow', Action: 's3:GetObject', Resource: `${X}/*` }]),
          });
        }
      },
      requests: () => [
        req('x-get', 'app', 's3:GetObject', 'bucket-x'), req('x-put', 'app', 's3:PutObject', 'bucket-x'),
        req('y-put', 'app', 's3:PutObject', 'bucket-y'), req('x-list', 'app', 's3:ListBucket', 'bucket-x'),
      ],
      sel: 'y-put',
    },
    {
      id: 'crossAccount', min: 3, star: false, expert: true,
      gates: ['identity', 'resource'],
      controls: [{ id: 'bucket', values: ['grants', 'silent'] }, { id: 'identity', values: ['allows', 'silent'] }],
      world(w, s) {
        const st = [W.POLICIES.bucketX.doc.Statement[0]];
        if (s.bucket === 'grants') st.push({ Sid: 'PartnerReadsReports', Effect: 'Allow', Principal: principal(W.PRINCIPALS.partner.roleArn), Action: 's3:GetObject', Resource: `${X}/*` });
        put(w, 'bucketX', { type: 'resource', name: 'bucket-x', on: 'bucket-x', doc: doc(st) });
        if (s.identity === 'silent') w.identity.partner = [];
      },
      requests: () => [
        req('p-get', 'partner', 's3:GetObject', 'bucket-x'), req('p-list', 'partner', 's3:ListBucket', 'bucket-x'),
        req('p-put', 'partner', 's3:PutObject', 'bucket-x'), req('j-get', 'jane', 's3:GetObject', 'bucket-y'),
      ],
      sel: 'p-list',
    },
    {
      id: 'org', min: 4, star: false, expert: true,
      gates: ['scp', 'rcp', 'identity', 'resource'],
      controls: [{ id: 'guard', values: ['scp', 'rcp', 'none'] }],
      world(w, s) {
        w.org = { id: ORG_ID, management: MGMT, members: [MAIN] };
        w.identity.jane = ['janeOps'];
        w.scp[MAIN] = ['fullAccess'];
        w.rcp[MAIN] = ['rcpFullAccess'];
        put(w, 'fullAccess', {
          type: 'scp', name: 'FullAWSAccess',
          doc: doc([{ Effect: 'Allow', Action: '*', Resource: '*' }]),
        });
        put(w, 'rcpFullAccess', {
          type: 'rcp', name: 'RCPFullAWSAccess',
          doc: doc([{ Effect: 'Allow', Principal: '*', Action: '*', Resource: '*' }]),
        });
        put(w, 'bucketX', {
          type: 'resource', name: 'bucket-x', on: 'bucket-x',
          doc: doc([{ Sid: 'PartnerReadsReports', Effect: 'Allow', Principal: principal(W.PRINCIPALS.partner.roleArn), Action: 's3:GetObject', Resource: `${X}/*` }]),
        });
        if (s.guard !== 'none') {
          w.scp[MAIN] = ['fullAccess', 'noDeletes'];
          put(w, 'noDeletes', {
            type: 'scp', name: 'NoS3Deletes', arn: `arn:aws:organizations::${MGMT}:policy/${ORG_ID}/service_control_policy/p-examplescp01`,
            doc: doc([{ Sid: 'NoS3Deletes', Effect: 'Deny', Action: ['s3:DeleteObject', 's3:DeleteBucket'], Resource: '*' }]),
          });
        }
        if (s.guard === 'rcp') {
          w.rcp[MAIN] = ['rcpFullAccess', 'perimeter'];
          put(w, 'perimeter', {
            type: 'rcp', name: 'OnlyOurOrganization', arn: `arn:aws:organizations::${MGMT}:policy/${ORG_ID}/resource_control_policy/p-examplercp01`,
            doc: doc([{
              Sid: 'OnlyOurOrganization', Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: '*',
              Condition: { StringNotEqualsIfExists: { 'aws:PrincipalOrgID': ORG_ID }, BoolIfExists: { 'aws:PrincipalIsAWSService': 'false' } },
            }]),
          });
        }
      },
      requests: () => [req('j-del', 'jane', 's3:DeleteObject', 'bucket-x'), req('p-get', 'partner', 's3:GetObject', 'bucket-x'), req('b-get', 'bob', 's3:GetObject', 'bucket-x')],
      sel: 'p-get',
    },
  ];

  const byId = id => SCENES.find(s => s.id === id);

  function defaults(scene) {
    const s = {};
    scene.controls.forEach(c => { s[c.id] = c.values[0]; });
    return s;
  }

  function worldFor(scene, state) {
    const w = W.baseWorld();
    scene.world(w, Object.assign(defaults(scene), state || {}));
    return w;
  }

  /* kind: allow, explicit (an explicit Deny), implicit (nothing said yes). */
  function run(scene, state) {
    const st = Object.assign(defaults(scene), state || {});
    const world = worldFor(scene, st);
    const results = scene.requests(st).map(r => Object.assign({ id: r.id }, E.evaluate(world, r)));
    const count = k => results.filter(r => r.decision === k).length;
    return { world, state: st, results, counts: { allow: count('allow'), explicit: count('explicit'), implicit: count('implicit') } };
  }

  // The policies a scene shows, in gate order, for the selected request (only those that exist).
  function policiesFor(scene, res, r) {
    const out = [];
    scene.gates.forEach(t => {
      const g = r.gates[t];
      g.policies.forEach(id => out.push({ id, type: t, p: res.world.policies[id] }));
    });
    return out;
  }

  const API = { SCENES, byId, defaults, worldFor, run, policiesFor, ACTION_OF, SHORT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.SCENES = API;
})(typeof window !== 'undefined' ? window : globalThis);
