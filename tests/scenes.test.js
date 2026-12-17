// Each scene, in its default state and with its alternatives, gives the result the README promises.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../assets/scenes.js');

// "id:decision(by)" for every request of a scene.
const sig = (id, state) => S.run(S.byId(id), state).results.map(r => `${r.id}:${r.decision}${r.by ? '(' + r.by + ')' : ''}`).join(' ');

test('10 scenes, unique ids, 5 core then 5 expert, every control has a default and an alternative', () => {
  assert.equal(S.SCENES.length, 10);
  assert.equal(new Set(S.SCENES.map(s => s.id)).size, 10);
  assert.deepEqual(S.SCENES.map(s => s.expert), [false, false, false, false, false, true, true, true, true, true]);
  for (const sc of S.SCENES) {
    for (const c of sc.controls) assert.ok(c.values.length >= 2, `${sc.id}.${c.id}`);
    assert.ok(S.run(sc).results.some(r => r.id === sc.sel), sc.id);
    assert.ok(sc.gates.length >= 2, sc.id);
  }
  const core = S.SCENES.filter(s => !s.expert);
  for (const sc of core) assert.deepEqual(sc.gates, ['identity', 'resource'], 'core = identity policy + bucket policy');
});

test('1 slide 22: the six answers, then without the Deny', () => {
  assert.equal(sig('slide'), 'x-get:allow x-put:explicit(resource) x-list:allow y-get:allow y-put:implicit(identity) y-list:allow');
  assert.equal(S.run(S.byId('slide')).results.find(r => r.id === 'y-get').grant, 'resource');
  assert.equal(sig('slide', { xDeny: 'removed' }).split(' ')[1], 'x-put:allow');
});

test('2 nobody: denied by default, then one Allow on either side', () => {
  assert.equal(sig('nobody'), 'x-get:implicit(identity) x-list:implicit(identity) y-put:implicit(identity)');
  assert.equal(sig('nobody', { grant: 'bucket' }), 'x-get:allow x-list:allow y-put:implicit(identity)');
  assert.equal(sig('nobody', { grant: 'identity' }), 'x-get:allow x-list:allow y-put:implicit(identity)');
});

test('3 denyWins: AdministratorAccess loses to the Deny, wherever it lives', () => {
  assert.equal(sig('denyWins'), 'x-put:explicit(resource) x-del:allow y-put:allow');
  assert.equal(sig('denyWins', { jane: 'janeS3' }), 'x-put:explicit(resource) x-del:implicit(identity) y-put:implicit(identity)');
  assert.equal(sig('denyWins', { deny: 'identity' }), 'x-put:explicit(identity) x-del:explicit(identity) y-put:allow');
});

test('4 wildcards: bucket-x/* misses ListBucket; s3:Get* drops Put and Delete', () => {
  assert.equal(sig('wildcards'), 'x-get:allow x-put:allow x-del:allow x-list:implicit(identity) y-get:implicit(identity)');
  assert.equal(sig('wildcards', { resource: 'both' }).split(' ')[3], 'x-list:allow');
  assert.equal(sig('wildcards', { action: 'getStar' }), 'x-get:allow x-put:implicit(identity) x-del:implicit(identity) x-list:implicit(identity) y-get:implicit(identity)');
});

test('5 compose: the default is the Deny; where-from changes nothing', () => {
  assert.equal(sig('compose'), 'mine:explicit(resource)');
  assert.equal(sig('compose', { who: 'bob' }), 'mine:implicit(identity)');
  assert.equal(sig('compose', { who: 'app', action: 'get', bucket: 'bucket-y' }), 'mine:allow');
  for (const from of ['office', 'home', 'unknown']) assert.equal(sig('compose', { from }), 'mine:explicit(resource)');
});

test('6 mfa: Bool lets the access key through, BoolIfExists does not', () => {
  assert.equal(sig('mfa'), 'console:allow key:allow role:explicit(resource)');
  assert.equal(sig('mfa', { op: 'BoolIfExists' }), 'console:allow key:explicit(resource) role:explicit(resource)');
});

test('7 sourceIp: the VPC endpoint is denied until aws:SourceVpce is excepted', () => {
  assert.equal(sig('sourceIp'), 'office:allow unknown:explicit(resource) vpce:explicit(resource)');
  assert.equal(sig('sourceIp', { vpce: 'exception' }), 'office:allow unknown:explicit(resource) vpce:allow');
});

test('8 boundary: the role ARN stays under the ceiling, the session ARN does not', () => {
  assert.equal(sig('boundary'), 'x-get:allow x-put:implicit(boundary) y-put:implicit(boundary) x-list:allow');
  assert.equal(sig('boundary', { grantTo: 'session' }).split(' ')[2], 'y-put:allow');
  assert.equal(sig('boundary', { grantTo: 'none' }).split(' ')[2], 'y-put:implicit(boundary)');
  assert.equal(sig('boundary', { session: 'getOnly' }).split(' ')[3], 'x-list:implicit(session)');
  assert.equal(sig('boundary', { grantTo: 'session', session: 'getOnly' }).split(' ')[2], 'y-put:allow');
});

test('9 crossAccount: both sides must allow; same account, one side is enough', () => {
  assert.equal(sig('crossAccount'), 'p-get:allow p-list:implicit(resource) p-put:implicit(identity) j-get:allow');
  assert.equal(sig('crossAccount', { bucket: 'silent' }).split(' ')[0], 'p-get:implicit(resource)');
  assert.equal(sig('crossAccount', { identity: 'silent' }).split(' ')[0], 'p-get:implicit(identity)');
  const r = S.run(S.byId('crossAccount')).results.find(x => x.id === 'p-list');
  assert.ok(/: Access Denied$/.test(r.message));
});

test('10 org: the SCP stops Jane, not the partner; the RCP stops the partner', () => {
  assert.equal(sig('org'), 'j-del:explicit(scp) p-get:allow b-get:implicit(identity)');
  assert.equal(sig('org', { guard: 'rcp' }), 'j-del:explicit(scp) p-get:explicit(rcp) b-get:implicit(identity)');
  assert.equal(sig('org', { guard: 'none' }), 'j-del:allow p-get:allow b-get:implicit(identity)');
});
