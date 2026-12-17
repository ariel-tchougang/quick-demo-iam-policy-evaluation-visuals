// One test per documented behaviour the page claims. Each test names its source in the AWS docs
// (IAM User Guide = https://docs.aws.amazon.com/IAM/latest/UserGuide/, read 2026-12-17).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('../assets/engine.js');
const W = require('../assets/world.js');

const { MAIN, PARTNER, MGMT, ORG_ID, X, Y } = W;
const run = (world, spec) => E.evaluate(world, spec);
const decide = (world, spec) => run(world, spec).decision;
const world = mod => { const w = W.baseWorld(); if (mod) mod(w); return w; };
const pol = (type, statements, extra) => Object.assign({ type, name: type, doc: W.doc(statements) }, extra || {});
const allowAll = pol('identity', [{ Effect: 'Allow', Action: 's3:*', Resource: '*' }], { inline: true });
const jane = (action, bucket, extra) => Object.assign({ who: 'jane', action, bucket }, extra || {});

// --- Wildcards and matching ------------------------------------------------------------------------

// reference_policies_elements_action.html: "The prefix and the action name are case insensitive";
// "You can use multi-character match wildcards (*) and single-character match wildcards (?)".
test('actions: case insensitive, * and ? wildcards (slide 9: s3:*Object)', () => {
  assert.ok(E.actionMatches('IAM:listaccesskeys', 'iam:ListAccessKeys'));
  assert.ok(E.actionMatches('s3:*Object', 's3:GetObject'));
  assert.ok(E.actionMatches('s3:*Object', 's3:DeleteObject'));
  assert.ok(!E.actionMatches('s3:*Object', 's3:ListBucket'));
  assert.ok(E.actionMatches('s3:Get*', 's3:GetObject'));
  assert.ok(!E.actionMatches('s3:Get*', 's3:PutObject'));
  assert.ok(E.actionMatches('s3:?etObject', 's3:GetObject'));
  assert.ok(E.actionMatches('*', 's3:DeleteBucket'));
});

// reference_policies_elements_resource.html: "The asterisk (*) character can expand to replace
// everything within a segment, including characters like a forward slash (/)"; user names in
// resource ARNs are case sensitive. S3: object actions need the object ARN, ListBucket the bucket ARN.
test('resources: * crosses slashes, ARNs are case sensitive, a bucket is not its objects', () => {
  assert.ok(E.resourceMatches('arn:aws:s3:::amzn-s3-demo-bucket/*/test/*', 'arn:aws:s3:::amzn-s3-demo-bucket/1/2/test/3/object.jpg'));
  assert.ok(!E.resourceMatches('arn:aws:s3:::amzn-s3-demo-bucket/*/test/*', 'arn:aws:s3:::amzn-s3-demo-bucket/1/2/test.jpg'));
  assert.ok(!E.resourceMatches(`${X}/*`, X), 'bucket-x/* does not cover the bucket itself');
  assert.ok(E.resourceMatches(`${X}/*`, `${X}/report.csv`));
  assert.ok(!E.resourceMatches(`${X}/*`, 'arn:aws:s3:::Bucket-X/report.csv'));
  assert.ok(E.resourceMatches('arn:aws:s3:::bucket-*', Y));
  const w = world(x => { x.identity.app = ['p']; x.resource = {}; W.put(x, 'p', pol('identity', [{ Effect: 'Allow', Action: ['s3:*Object', 's3:ListBucket'], Resource: `${X}/*` }])); });
  assert.equal(decide(w, { who: 'app', action: 's3:GetObject', bucket: 'bucket-x' }), 'allow');
  assert.equal(decide(w, { who: 'app', action: 's3:ListBucket', bucket: 'bucket-x' }), 'implicit');
});

// reference_policies_elements_condition_operators.html: missing key -> false; negated operator with a
// missing key -> true; ...IfExists with a missing key -> true; Null tests presence.
test('conditions: missing keys, negated operators, ...IfExists, Null', () => {
  assert.equal(E.evalKey('StringEquals', 'k', 'a', {}).result, false);
  assert.equal(E.evalKey('StringNotEquals', 'k', 'a', {}).result, true);
  assert.equal(E.evalKey('StringEqualsIfExists', 'k', 'a', {}).result, true);
  assert.equal(E.evalKey('StringNotEqualsIfExists', 'k', 'a', {}).result, true);
  assert.equal(E.evalKey('StringNotEqualsIfExists', 'k', 'a', { k: 'a' }).result, false);
  assert.equal(E.evalKey('Null', 'k', 'true', {}).result, true);
  assert.equal(E.evalKey('Null', 'k', 'false', { k: 'x' }).result, true);
  assert.equal(E.evalKey('StringLike', 'k', 'home/*', { k: 'home/jane/' }).result, true);
});

// Same page: several values for one key match if any does; every key and operator must match.
test('conditions: values are ORed, keys and operators are ANDed', () => {
  assert.equal(E.evalKey('StringEquals', 'k', ['a', 'b'], { k: 'b' }).result, true);
  assert.equal(E.evalKey('StringNotEquals', 'k', ['a', 'b'], { k: 'b' }).result, false);
  const c = { StringEquals: { k1: 'a' }, Bool: { k2: 'true' } };
  assert.equal(E.evalCondition(c, { k1: 'a', k2: 'true' }).ok, true);
  assert.equal(E.evalCondition(c, { k1: 'a', k2: 'false' }).ok, false);
});

// Same page, IP address operators: CIDR ranges, "without the associated routing prefix, IAM uses /32".
test('conditions: IpAddress and NotIpAddress', () => {
  assert.ok(E.inCidr('198.51.100.24', '198.51.100.0/24'));
  assert.ok(!E.inCidr('203.0.113.77', '198.51.100.0/24'));
  assert.ok(E.inCidr('203.0.113.77', '203.0.113.77'));
  assert.ok(!E.inCidr('203.0.113.78', '203.0.113.77'));
  assert.equal(E.evalKey('NotIpAddress', 'aws:SourceIp', W.OFFICE, { 'aws:SourceIp': '203.0.113.77' }).result, true);
  assert.equal(E.evalKey('IpAddress', 'aws:SourceIp', W.OFFICE, {}).result, false);
});

// reference_policies_condition-keys.html, aws:MultiFactorAuthPresent: absent with long-term access
// keys, false for temporary credentials without MFA, true with MFA. Deny + Bool + false "does not
// deny access to requests that are made using long-term credentials"; BoolIfExists does.
test('MFA: Bool lets a long-term access key through, BoolIfExists does not', () => {
  const guard = op => world(x => {
    x.identity.jane = ['janeOps'];
    x.identity.app = ['appOps'];
    W.put(x, 'bucketX', pol('resource', [{ Sid: 'DenyDeleteWithoutMfa', Effect: 'Deny', Principal: '*', Action: 's3:DeleteObject', Resource: `${X}/*`, Condition: { [op]: { 'aws:MultiFactorAuthPresent': 'false' } } }]));
  });
  const del = (who, creds) => ({ who, action: 's3:DeleteObject', bucket: 'bucket-x', creds });
  assert.equal(E.buildRequest(guard('Bool'), del('jane', 'key')).context['aws:MultiFactorAuthPresent'], undefined);
  assert.equal(decide(guard('Bool'), del('jane', 'console-mfa')), 'allow');
  assert.equal(decide(guard('Bool'), del('jane', 'key')), 'allow', 'the bypass');
  assert.equal(decide(guard('Bool'), del('app', 'session')), 'explicit');
  assert.equal(decide(guard('BoolIfExists'), del('jane', 'console-mfa')), 'allow');
  assert.equal(decide(guard('BoolIfExists'), del('jane', 'key')), 'explicit');
  assert.equal(decide(guard('BoolIfExists'), del('app', 'session')), 'explicit');
});

// aws:SourceIp "is included in the request context, except when the requester uses a VPC endpoint";
// aws:SourceVpce only when it does. A negated operator on a missing key is true, so the Deny applies.
test('source IP: NotIpAddress denies the VPC endpoint too, unless aws:SourceVpce is excepted', () => {
  const guard = withVpce => world(x => {
    x.identity.jane = ['janeOps'];
    x.identity.app = ['appOps'];
    const cond = { NotIpAddress: { 'aws:SourceIp': W.OFFICE } };
    if (withVpce) cond.StringNotEquals = { 'aws:SourceVpce': W.VPCE };
    W.put(x, 'bucketX', pol('resource', [{ Effect: 'Deny', Principal: '*', Action: 's3:DeleteObject', Resource: `${X}/*`, Condition: cond }]));
  });
  const del = (who, from) => ({ who, action: 's3:DeleteObject', bucket: 'bucket-x', from });
  assert.equal(decide(guard(false), del('jane', 'office')), 'allow');
  assert.equal(decide(guard(false), del('jane', 'unknown')), 'explicit');
  assert.equal(decide(guard(false), del('app', 'vpce')), 'explicit');
  assert.equal(decide(guard(true), del('app', 'vpce')), 'allow');
  assert.equal(decide(guard(true), del('jane', 'unknown')), 'explicit');
  assert.equal(decide(guard(true), del('jane', 'office')), 'allow');
});

// reference_policies_elements_principal.html: "You cannot use a wildcard to match part of a principal
// name or ARN"; an account ID and arn:aws:iam::<id>:root both name the account.
test('principals: user, role, session, account, all', () => {
  const P = W.PRINCIPALS;
  assert.equal(E.principalKind({ AWS: P.jane.arn }, P.jane), 'user');
  assert.equal(E.principalKind({ AWS: P.jane.arn }, P.bob), null);
  assert.equal(E.principalKind({ AWS: P.app.roleArn }, P.app), 'role');
  assert.equal(E.principalKind({ AWS: P.app.arn }, P.app), 'session');
  assert.equal(E.principalKind({ AWS: MAIN }, P.jane), 'account');
  assert.equal(E.principalKind({ AWS: `arn:aws:iam::${MAIN}:root` }, P.app), 'account');
  assert.equal(E.principalKind('*', P.bob), 'all');
  assert.equal(E.principalKind({ AWS: `arn:aws:iam::${MAIN}:user/*` }, P.jane), null);
});

// --- The decision within one account ---------------------------------------------------------------

// policy-eval-denyallow.html: "By default, all requests are implicitly denied"; troubleshoot_access-denied
// and the S3 403 guide: "because no identity-based policy allows the <action> action".
test('implicit deny by default: nothing says yes', () => {
  const r = run(world(), { who: 'bob', action: 's3:GetObject', bucket: 'bucket-x' });
  assert.equal(r.decision, 'implicit');
  assert.equal(r.by, 'identity');
  assert.equal(r.message, 'An error occurred (AccessDenied) when calling the GetObject operation: User: arn:aws:iam::111122223333:user/bob is not authorized to perform: s3:GetObject on resource: "arn:aws:s3:::bucket-x/report.csv" because no identity-based policy allows the s3:GetObject action');
});

// Slide 22 of the course, and policy-eval-denyallow.html: "For most resources, you only need an
// explicit Allow for the principal in either an identity-based policy or a resource-based policy".
test('slide 22: Jane on bucket X and bucket Y', () => {
  const w = world();
  assert.equal(decide(w, jane('s3:GetObject', 'bucket-x')), 'allow');
  assert.equal(decide(w, jane('s3:PutObject', 'bucket-x')), 'explicit');
  assert.equal(decide(w, jane('s3:ListBucket', 'bucket-x')), 'allow');
  const yGet = run(w, jane('s3:GetObject', 'bucket-y'));
  assert.equal(yGet.decision, 'allow');
  assert.equal(yGet.grant, 'resource', 'the bucket policy alone');
  assert.equal(decide(w, jane('s3:PutObject', 'bucket-y')), 'implicit');
  assert.equal(run(w, jane('s3:ListBucket', 'bucket-y')).grant, 'both');
});

// Same page: an identity-based Allow is enough within the account when the bucket policy is silent.
test('identity-based Allow alone is enough within one account', () => {
  const r = run(world(x => { x.resource = {}; }), jane('s3:PutObject', 'bucket-x'));
  assert.equal(r.decision, 'allow');
  assert.equal(r.grant, 'identity');
});

// policy-eval-denyallow.html: "If the enforcement code finds even one explicit deny that applies, the
// enforcement code returns a final decision of Deny"; S3 message "with an explicit deny in a
// resource-based policy" (no policy ARN for a bucket policy).
test('explicit deny in the bucket policy beats the identity Allow, and AdministratorAccess', () => {
  const r = run(world(), jane('s3:PutObject', 'bucket-x'));
  assert.equal(r.by, 'resource');
  assert.equal(r.denyHit.sid, 'DenyJanePut');
  assert.equal(r.message, 'An error occurred (AccessDenied) when calling the PutObject operation: User: arn:aws:iam::111122223333:user/jane is not authorized to perform: s3:PutObject on resource: "arn:aws:s3:::bucket-x/report.csv" with an explicit deny in a resource-based policy');
  const admin = world(x => { x.identity.jane = ['admin']; });
  assert.equal(decide(admin, jane('s3:PutObject', 'bucket-x')), 'explicit');
  assert.equal(decide(admin, jane('s3:DeleteObject', 'bucket-x')), 'allow');
});

// Same rule from the other side; troubleshoot_access-denied.html: "No ARN is present when an inline
// policy triggers the denial"; a managed policy's ARN is given.
test('explicit deny in an identity-based policy beats the bucket policy Allow', () => {
  const w = world(x => { x.identity.jane = ['janeS3', 'janeNoWrites']; W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.jane.arn }, Action: 's3:*', Resource: [X, `${X}/*`] }])); });
  const r = run(w, jane('s3:PutObject', 'bucket-x'));
  assert.equal(r.decision, 'explicit');
  assert.equal(r.by, 'identity');
  assert.ok(/with an explicit deny in an identity-based policy$/.test(r.message), r.message);
  const managed = world(x => { x.resource = {}; x.identity.jane = ['janeS3', 'm']; W.put(x, 'm', pol('identity', [{ Effect: 'Deny', Action: 's3:PutObject', Resource: '*' }], { arn: `arn:aws:iam::${MAIN}:policy/NoPut` })); });
  assert.ok(/, with policy ARN: arn:aws:iam::111122223333:policy\/NoPut$/.test(run(managed, jane('s3:PutObject', 'bucket-x')).message));
});

// troubleshoot_access-denied.html: "If multiple policy types deny an authorization request, AWS
// includes only one of those policy types in the error message."
test('two denies, one policy type named', () => {
  const w = world(x => { x.identity.jane = ['janeS3', 'janeNoWrites']; });
  const r = run(w, jane('s3:PutObject', 'bucket-x'));
  assert.equal(r.decision, 'explicit');
  assert.equal(r.message.split('explicit deny in').length, 2);
});

// --- Permissions boundaries and session policies ---------------------------------------------------

// access_policies_boundaries.html: the boundary "limits the user's permissions but does not provide
// permissions on its own"; message "because no permissions boundary allows the <action> action".
test('a boundary limits identity-based permissions and grants nothing', () => {
  const w = world(x => {
    x.identity.app = ['appS3'];
    x.boundary.app = 'pb';
    x.resource = {};
    W.put(x, 'pb', pol('boundary', [{ Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: '*' }], { arn: `arn:aws:iam::${MAIN}:policy/AppBoundary` }));
  });
  assert.equal(decide(w, { who: 'app', action: 's3:GetObject', bucket: 'bucket-x' }), 'allow');
  const put = run(w, { who: 'app', action: 's3:PutObject', bucket: 'bucket-x' });
  assert.equal(put.by, 'boundary');
  assert.ok(/because no permissions boundary allows the s3:PutObject action$/.test(put.message));
  const nothing = world(x => { x.identity.app = []; x.boundary.app = 'pb'; x.resource = {}; W.put(x, 'pb', pol('boundary', [{ Effect: 'Allow', Action: 's3:*', Resource: '*' }])); });
  assert.equal(run(nothing, { who: 'app', action: 's3:GetObject', bucket: 'bucket-x' }).by, 'identity');
});

// policy-eval-denyallow.html: "resource-based policies that grant permissions to an IAM user ARN ...
// are not limited by an implicit deny in an identity-based policy or permissions boundary."
test('a bucket policy naming the IAM user ARN is not limited by her boundary', () => {
  const w = world(x => { x.boundary.jane = 'pb'; W.put(x, 'pb', pol('boundary', [{ Effect: 'Allow', Action: 's3:ListBucket', Resource: '*' }])); });
  assert.equal(decide(w, jane('s3:GetObject', 'bucket-y')), 'allow');
  assert.equal(run(w, jane('s3:GetObject', 'bucket-x')).decision, 'allow', 'bucket X also names Jane');
  const noGrant = world(x => { x.resource = {}; x.boundary.jane = 'pb'; W.put(x, 'pb', pol('boundary', [{ Effect: 'Allow', Action: 's3:ListBucket', Resource: '*' }])); });
  assert.equal(run(noGrant, jane('s3:GetObject', 'bucket-x')).by, 'boundary');
});

// Same page: "Resource-based policies that grant permissions to an IAM role ARN are limited by an
// implicit deny in a permissions boundary or session policy"; a grant to "an IAM role session ARN
// grant[s] permissions directly to the assumed role session ... not limited by an implicit deny in
// an identity-based policy, a permissions boundary, or session policy."
test('a bucket policy naming the role ARN is limited by the boundary; naming the session is not', () => {
  const grantTo = (arn, extra) => world(x => {
    x.identity.app = ['appS3'];
    x.boundary.app = 'pb';
    W.put(x, 'pb', pol('boundary', [{ Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: '*' }]));
    W.put(x, 'bucketY', pol('resource', [{ Effect: 'Allow', Principal: { AWS: arn }, Action: 's3:PutObject', Resource: `${Y}/*` }]));
    if (extra) extra(x);
  });
  const putY = { who: 'app', action: 's3:PutObject', bucket: 'bucket-y' };
  assert.equal(run(grantTo(W.PRINCIPALS.app.roleArn), putY).by, 'boundary');
  assert.equal(decide(grantTo(W.PRINCIPALS.app.arn), putY), 'allow');
  // The session grant ignores the session policy too, and an empty identity policy.
  const sp = x => { x.session.app = 'sp'; x.identity.app = []; W.put(x, 'sp', pol('session', [{ Effect: 'Allow', Action: 's3:GetObject', Resource: '*' }])); };
  assert.equal(decide(grantTo(W.PRINCIPALS.app.arn, sp), putY), 'allow');
  assert.equal(run(grantTo(W.PRINCIPALS.app.roleArn, sp), putY).decision, 'implicit');
});

// Same page: a role ARN grant does not need the identity-based policy (only boundaries and session
// policies limit it).
test('a bucket policy naming the role ARN needs no identity-based Allow', () => {
  const w = world(x => {
    x.identity.app = [];
    W.put(x, 'bucketY', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.app.roleArn }, Action: 's3:PutObject', Resource: `${Y}/*` }]));
  });
  const r = run(w, { who: 'app', action: 's3:PutObject', bucket: 'bucket-y' });
  assert.equal(r.decision, 'allow');
  assert.equal(r.grant, 'resource');
});

// troubleshoot_access-denied.html, session policies: "The resulting session's permissions are the
// intersection of the role's identity-based policies and the session policies"; message "because no
// session policy allows the <action> action".
test('a session policy narrows the role session', () => {
  const w = world(x => { x.identity.app = ['appS3']; x.resource = {}; x.session.app = 'sp'; W.put(x, 'sp', pol('session', [{ Effect: 'Allow', Action: 's3:GetObject', Resource: '*' }])); });
  assert.equal(decide(w, { who: 'app', action: 's3:GetObject', bucket: 'bucket-x' }), 'allow');
  const r = run(w, { who: 'app', action: 's3:ListBucket', bucket: 'bucket-x' });
  assert.equal(r.by, 'session');
  assert.ok(/because no session policy allows the s3:ListBucket action$/.test(r.message));
  // A session policy only exists for sessions: Jane (an IAM user) is unaffected.
  const u = world(x => { x.session.jane = 'sp'; W.put(x, 'sp', pol('session', [{ Effect: 'Allow', Action: 's3:GetObject', Resource: '*' }])); });
  assert.equal(decide(u, jane('s3:ListBucket', 'bucket-x')), 'allow');
});

// --- Organizations: SCPs and RCPs ------------------------------------------------------------------

const orgWorld = mod => world(x => {
  x.org = { id: ORG_ID, management: MGMT, members: [MAIN] };
  x.scp[MAIN] = ['full'];
  x.rcp[MAIN] = ['rcpFull'];
  W.put(x, 'full', pol('scp', [{ Effect: 'Allow', Action: '*', Resource: '*' }], { arn: `arn:aws:organizations::${MGMT}:policy/r-examplerootid111/service_control_policy/p-FullAWSAccess` }));
  W.put(x, 'rcpFull', pol('rcp', [{ Effect: 'Allow', Principal: '*', Action: '*', Resource: '*' }]));
  x.identity.jane = ['janeOps'];
  W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.partner.roleArn }, Action: 's3:GetObject', Resource: `${X}/*` }]));
  if (mod) mod(x);
});
const scpDeny = x => { x.scp[MAIN] = ['full', 'noDel']; W.put(x, 'noDel', pol('scp', [{ Effect: 'Deny', Action: 's3:DeleteObject', Resource: '*' }], { arn: `arn:aws:organizations::${MGMT}:policy/${ORG_ID}/service_control_policy/p-examplescp01` })); };

// orgs_manage_policies_scps.html: "SCPs do not grant permissions"; "A user without any IAM permission
// policies has no access, even if the applicable SCPs allow all services and all actions."
test('SCP never grants: FullAWSAccess and no identity policy is still a deny', () => {
  const r = run(orgWorld(), { who: 'bob', action: 's3:GetObject', bucket: 'bucket-x' });
  assert.equal(r.by, 'identity');
  assert.equal(decide(orgWorld(), jane('s3:DeleteObject', 'bucket-x')), 'allow');
});

// Same page: a permission blocked "either implicitly (by not being included in an Allow policy
// statement) or explicitly" by an SCP can't be used; messages from troubleshoot_access-denied.html.
test('SCP: an explicit deny, and a missing Allow', () => {
  const r = run(orgWorld(scpDeny), jane('s3:DeleteObject', 'bucket-x'));
  assert.equal(r.by, 'scp');
  assert.ok(/with an explicit deny in a service control policy, with policy ARN: arn:aws:organizations::777788889999:policy\/o-exampleorgid\/service_control_policy\/p-examplescp01$/.test(r.message), r.message);
  const only = orgWorld(x => { x.scp[MAIN] = ['ec2only']; W.put(x, 'ec2only', pol('scp', [{ Effect: 'Allow', Action: 'ec2:*', Resource: '*' }])); });
  const r2 = run(only, jane('s3:GetObject', 'bucket-x'));
  assert.equal(r2.decision, 'implicit');
  assert.ok(/because no service control policy allows the s3:GetObject action$/.test(r2.message));
});

// Same page: SCPs "don't affect users or roles from accounts outside the organization" (the bucket
// policy example) and "have no effect on users or roles in the management account".
test('SCP: no effect on outside principals, nor in the management account', () => {
  const partnerDel = orgWorld(x => { scpDeny(x); W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.partner.roleArn }, Action: ['s3:GetObject', 's3:DeleteObject'], Resource: `${X}/*` }])); x.policies.partnerRead = pol('identity', [{ Effect: 'Allow', Action: 's3:*', Resource: '*' }]); });
  assert.equal(decide(partnerDel, { who: 'partner', action: 's3:DeleteObject', bucket: 'bucket-x' }), 'allow');
  const mgmt = orgWorld(x => { scpDeny(x); x.org.members = []; x.org.management = MAIN; });
  assert.equal(decide(mgmt, jane('s3:DeleteObject', 'bucket-x')), 'allow');
});

// orgs_manage_policies_rcps.html: RCPs apply to resources of member accounts, to outside principals
// too ("even when accessed by users from Account B"), never grant; aws:PrincipalOrgID is only present
// for members of an organization (condition keys page).
test('RCP: denies outside principals on our bucket, never grants, skips the management account', () => {
  const rcpDeny = x => {
    x.rcp[MAIN] = ['rcpFull', 'perimeter'];
    W.put(x, 'perimeter', pol('rcp', [{ Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: '*', Condition: { StringNotEqualsIfExists: { 'aws:PrincipalOrgID': ORG_ID }, BoolIfExists: { 'aws:PrincipalIsAWSService': 'false' } } }], { arn: `arn:aws:organizations::${MGMT}:policy/${ORG_ID}/resource_control_policy/p-examplercp01` }));
  };
  const get = { who: 'partner', action: 's3:GetObject', bucket: 'bucket-x' };
  assert.equal(decide(orgWorld(), get), 'allow');
  const r = run(orgWorld(rcpDeny), get);
  assert.equal(r.decision, 'explicit');
  assert.equal(r.by, 'rcp');
  assert.equal(decide(orgWorld(rcpDeny), jane('s3:GetObject', 'bucket-x')), 'allow', 'insiders keep their access');
  assert.equal(run(orgWorld(rcpDeny), { who: 'bob', action: 's3:GetObject', bucket: 'bucket-x' }).by, 'identity');
  const mgmt = orgWorld(x => { rcpDeny(x); x.org.members = []; x.org.management = MAIN; });
  assert.equal(decide(mgmt, get), 'allow');
});

// --- Cross-account ---------------------------------------------------------------------------------

// reference_policies_evaluation-logic-cross-account.html: "The request is allowed only if both
// evaluations return a decision of Allow"; S3 403 guide: "Cross-account requests outside of the same
// organization return a generic Access Denied message."
test('cross-account: both sides must allow; the message is generic outside the organization', () => {
  const grant = x => W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.partner.roleArn }, Action: 's3:GetObject', Resource: `${X}/*` }]));
  const get = { who: 'partner', action: 's3:GetObject', bucket: 'bucket-x' };
  assert.equal(decide(world(grant), get), 'allow');
  const noId = run(world(x => { grant(x); x.identity.partner = []; }), get);
  assert.equal(noId.decision, 'implicit');
  assert.equal(noId.by, 'identity');
  const noRes = run(world(x => { x.resource = {}; }), get);
  assert.equal(noRes.by, 'resource');
  assert.equal(noRes.message, 'An error occurred (AccessDenied) when calling the GetObject operation: Access Denied');
  const list = run(world(grant), { who: 'partner', action: 's3:ListBucket', bucket: 'bucket-x' });
  assert.equal(list.by, 'resource', 'their side allows ListBucket, ours does not');
  // Naming the partner account delegates to its IAM policies (Principal element, account principals).
  const acct = world(x => W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: PARTNER }, Action: 's3:GetObject', Resource: `${X}/*` }])));
  assert.equal(decide(acct, get), 'allow');
  assert.equal(run(world(x => { W.put(x, 'bucketX', acct.policies.bucketX); x.identity.partner = []; }), get).by, 'identity');
});

// Cross-account: a role ARN named in the bucket policy is still limited by the caller's boundary.
test('cross-account: the caller side keeps its boundary and session policy', () => {
  const w = world(x => {
    W.put(x, 'bucketX', pol('resource', [{ Effect: 'Allow', Principal: { AWS: W.PRINCIPALS.partner.arn }, Action: 's3:GetObject', Resource: `${X}/*` }]));
    x.session.partner = 'sp';
    W.put(x, 'sp', pol('session', [{ Effect: 'Allow', Action: 's3:ListBucket', Resource: '*' }]));
  });
  assert.equal(run(w, { who: 'partner', action: 's3:GetObject', bucket: 'bucket-x' }).by, 'session');
});
