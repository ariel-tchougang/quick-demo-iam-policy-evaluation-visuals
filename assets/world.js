/* The example company: two AWS accounts, the people and apps that call S3, two buckets, the places
   requests come from, and every policy document the scenes use. No DOM.
   Works in the browser (window.WORLD) and in Node (module.exports).
   Account IDs, ARNs, IP ranges (RFC 5737) and the access key ID are documentation examples. */
(function (global) {
  'use strict';

  const MAIN = '111122223333';     // the company's account, a member of the organization
  const PARTNER = '444455556666';  // a partner's account, outside the organization
  const MGMT = '777788889999';     // the organization's management account
  const ORG_ID = 'o-exampleorgid';
  const ACCESS_KEY = 'AKIAIOSFODNN7EXAMPLE';
  const OFFICE = '198.51.100.0/24';
  const VPCE = 'vpce-0a1b2c3d4e5f67890';

  const userArn = n => `arn:aws:iam::${MAIN}:user/${n}`;
  const X = 'arn:aws:s3:::bucket-x';
  const Y = 'arn:aws:s3:::bucket-y';

  const PRINCIPALS = {
    jane: { id: 'jane', type: 'user', account: MAIN, arn: userArn('jane'), icon: '👩', profile: 'jane' },
    bob: { id: 'bob', type: 'user', account: MAIN, arn: userArn('bob'), icon: '👨', profile: 'bob' },
    app: {
      id: 'app', type: 'role', account: MAIN, icon: '🤖', profile: 'app',
      roleArn: `arn:aws:iam::${MAIN}:role/app-role`,
      arn: `arn:aws:sts::${MAIN}:assumed-role/app-role/app-session`,
    },
    partner: {
      id: 'partner', type: 'role', account: PARTNER, icon: '🤝', profile: 'partner',
      roleArn: `arn:aws:iam::${PARTNER}:role/partner-reader`,
      arn: `arn:aws:sts::${PARTNER}:assumed-role/partner-reader/partner-session`,
    },
  };

  const BUCKETS = { 'bucket-x': { account: MAIN }, 'bucket-y': { account: MAIN } };

  const PLACES = {
    office: { ip: '198.51.100.24', icon: '🏢' },
    home: { ip: '192.0.2.44', icon: '🏠' },
    unknown: { ip: '203.0.113.77', icon: '🕵️' },
    vpce: { vpce: VPCE, icon: '🔌' },
  };

  const doc = statements => ({ Version: '2012-10-17', Statement: statements });
  const principal = arn => ({ AWS: arn });

  // id -> { type, name, arn (managed policies, SCPs, RCPs; none for inline and bucket policies), doc }
  const POLICIES = {
    // --- Identity-based policies ------------------------------------------------------------------
    janeS3: {
      type: 'identity', name: 'JaneS3', arn: `arn:aws:iam::${MAIN}:policy/JaneS3`, on: 'jane',
      doc: doc([
        { Sid: 'ObjectsInBucketX', Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject'], Resource: `${X}/*` },
        { Sid: 'ListBothBuckets', Effect: 'Allow', Action: 's3:ListBucket', Resource: [X, Y] },
      ]),
    },
    janeOps: {
      type: 'identity', name: 'JaneS3Ops', arn: `arn:aws:iam::${MAIN}:policy/JaneS3Ops`, on: 'jane',
      doc: doc([
        { Sid: 'WorkInBucketX', Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'], Resource: `${X}/*` },
        { Sid: 'ListBucketX', Effect: 'Allow', Action: 's3:ListBucket', Resource: X },
      ]),
    },
    admin: {
      type: 'identity', name: 'AdministratorAccess', arn: 'arn:aws:iam::aws:policy/AdministratorAccess', on: 'jane',
      doc: doc([{ Effect: 'Allow', Action: '*', Resource: '*' }]),
    },
    janeNoWrites: {
      type: 'identity', name: 'NoWritesToBucketX', on: 'jane', inline: true,
      doc: doc([{ Sid: 'NoWritesToBucketX', Effect: 'Deny', Action: ['s3:PutObject', 's3:DeleteObject'], Resource: `${X}/*` }]),
    },
    bobReadX: {
      type: 'identity', name: 'BobReadBucketX', on: 'bob', inline: true,
      doc: doc([{ Sid: 'ReadBucketX', Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: [X, `${X}/*`] }]),
    },
    appRead: {
      type: 'identity', name: 'AppRead', on: 'app', inline: true,
      doc: doc([{ Sid: 'ReadAllBuckets', Effect: 'Allow', Action: ['s3:Get*', 's3:ListBucket'], Resource: ['arn:aws:s3:::bucket-*', 'arn:aws:s3:::bucket-*/*'] }]),
    },
    appOps: {
      type: 'identity', name: 'AppOps', on: 'app', inline: true,
      doc: doc([{ Sid: 'CleanUpBucketX', Effect: 'Allow', Action: ['s3:GetObject', 's3:DeleteObject'], Resource: `${X}/*` }]),
    },
    appS3: {
      type: 'identity', name: 'AppS3Full', on: 'app', inline: true,
      doc: doc([{ Sid: 'AllOfS3', Effect: 'Allow', Action: 's3:*', Resource: '*' }]),
    },
    partnerRead: {
      type: 'identity', name: 'ReadCompanyBucket', on: 'partner', account: PARTNER, inline: true,
      doc: doc([{ Sid: 'ReadBucketX', Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: [X, `${X}/*`] }]),
    },

    // --- Bucket policies (resource-based) ----------------------------------------------------------
    bucketX: {
      type: 'resource', name: 'bucket-x', on: 'bucket-x',
      doc: doc([
        { Sid: 'JaneReadAndList', Effect: 'Allow', Principal: principal(userArn('jane')), Action: ['s3:GetObject', 's3:ListBucket'], Resource: [X, `${X}/*`] },
        { Sid: 'DenyJanePut', Effect: 'Deny', Principal: principal(userArn('jane')), Action: 's3:PutObject', Resource: `${X}/*` },
      ]),
    },
    bucketY: {
      type: 'resource', name: 'bucket-y', on: 'bucket-y',
      doc: doc([
        { Sid: 'JaneReadAndList', Effect: 'Allow', Principal: principal(userArn('jane')), Action: ['s3:GetObject', 's3:ListBucket'], Resource: [Y, `${Y}/*`] },
      ]),
    },
  };

  /* The world every scene starts from: slide 22 of the course (Jane, bucket X and bucket Y), Bob
     with no policy, and the app's role. No organization, no boundary, no session policy. */
  function baseWorld() {
    return {
      accounts: { MAIN, PARTNER, MGMT },
      org: null,
      principals: PRINCIPALS,
      buckets: BUCKETS,
      places: PLACES,
      policies: Object.assign({}, POLICIES),
      identity: { jane: ['janeS3'], bob: [], app: ['appRead'], partner: ['partnerRead'] },
      resource: { 'bucket-x': 'bucketX', 'bucket-y': 'bucketY' },
      boundary: {},
      session: {},
      scp: {},
      rcp: {},
    };
  }

  // Adds (or replaces) a policy in a world.
  function put(world, id, p) {
    world.policies[id] = p;
    return world;
  }

  const API = { MAIN, PARTNER, MGMT, ORG_ID, ACCESS_KEY, OFFICE, VPCE, X, Y, PRINCIPALS, BUCKETS, PLACES, POLICIES, baseWorld, put, doc, principal, userArn };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.WORLD = API;
})(typeof window !== 'undefined' ? window : globalThis);
