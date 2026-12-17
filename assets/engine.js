/* The IAM policy evaluation engine: action, resource, principal and condition matching, then the
   documented decision logic, within one account and across two accounts. No DOM.
   Works in the browser (window.ENGINE) and in Node (module.exports).

   Sources (IAM User Guide and S3 User Guide, read 2026-12-17):
   - How the enforcement code decides:  reference_policies_evaluation-logic_policy-eval-denyallow.html
   - Cross-account evaluation:          reference_policies_evaluation-logic-cross-account.html
   - Permissions boundaries:            access_policies_boundaries.html
   - Condition operators:               reference_policies_elements_condition_operators.html
   - Action and Resource wildcards:     reference_policies_elements_action.html, ..._resource.html
   - Principal element:                 reference_policies_elements_principal.html
   - Access denied messages:            troubleshoot_access-denied.html, AmazonS3 troubleshoot-403-errors.html
   - SCPs and RCPs:                     organizations orgs_manage_policies_scps.html, ..._rcps.html

   Simplified on purpose (the README lists it too): a `*` in a resource ARN matches across every
   segment; ARN condition operators compare the whole ARN; an Allow with `"Principal": "*"` in a
   same-account bucket policy counts as a direct grant; only the operators the page uses exist. */
(function (global) {
  'use strict';

  const asList = v => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

  // --- Wildcards ------------------------------------------------------------------------------------

  // `*` = any run of characters (slashes included), `?` = exactly one character.
  function glob(pattern, value, ignoreCase) {
    const re = String(pattern).split('').map(c => (c === '*' ? '[\\s\\S]*' : c === '?' ? '[\\s\\S]'
      : c.replace(/[.+^${}()|[\]\\/-]/g, '\\$&'))).join('');
    return new RegExp('^' + re + '$', ignoreCase ? 'i' : '').test(String(value));
  }

  // "The prefix and the action name are case insensitive" (Action element).
  const actionMatches = (pattern, action) => glob(pattern, action, true);
  // Resource ARNs are case sensitive (Resource element: "the IAM user name is case sensitive").
  const resourceMatches = (pattern, arn) => glob(pattern, arn, false);

  // --- IPv4 CIDR ------------------------------------------------------------------------------------

  function ipToInt(ip) {
    const p = String(ip).split('.').map(Number);
    if (p.length !== 4 || p.some(n => !(n >= 0 && n <= 255))) return null;
    return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
  }
  // "If you specify an IP address without the associated routing prefix, IAM uses /32."
  function inCidr(ip, cidr) {
    const [base, bitsText] = String(cidr).split('/');
    const bits = bitsText === undefined ? 32 : Number(bitsText);
    const a = ipToInt(ip);
    const b = ipToInt(base);
    if (a === null || b === null) return false;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((a & mask) >>> 0) === ((b & mask) >>> 0);
  }

  // --- Conditions -----------------------------------------------------------------------------------

  const NEGATED = { StringNotEquals: 1, StringNotEqualsIgnoreCase: 1, StringNotLike: 1, ArnNotEquals: 1, ArnNotLike: 1, NotIpAddress: 1 };
  const OPERATORS = {
    StringEquals: (v, x) => v === x,
    StringNotEquals: (v, x) => v === x,
    StringEqualsIgnoreCase: (v, x) => v.toLowerCase() === x.toLowerCase(),
    StringNotEqualsIgnoreCase: (v, x) => v.toLowerCase() === x.toLowerCase(),
    StringLike: (v, x) => glob(x, v, false),
    StringNotLike: (v, x) => glob(x, v, false),
    ArnEquals: (v, x) => glob(x, v, false),
    ArnLike: (v, x) => glob(x, v, false),
    ArnNotEquals: (v, x) => glob(x, v, false),
    ArnNotLike: (v, x) => glob(x, v, false),
    Bool: (v, x) => v.toLowerCase() === x.toLowerCase(),
    IpAddress: (v, x) => inCidr(v, x),
    NotIpAddress: (v, x) => inCidr(v, x),
  };

  /* One operator, one key. Returns { result, present, value, ifExists }.
     - "If the key ... is not present in the request context, the values do not match and the
       condition is false. If the policy condition requires that the key is not matched, such as
       StringNotLike or ArnNotLike, and the right key is not present, the condition is true. This
       logic applies to all condition operators except ...IfExists and Null check."
     - ...IfExists: "If the key is not present, evaluate the condition element as true."
     - Several values for one key: any of them may match (OR); a negated operator needs none. */
  function evalKey(op, key, values, ctx) {
    if (op === 'Null') {
      const absent = ctx[key] === undefined;
      return { result: asList(values).some(x => String(x).toLowerCase() === String(absent)), present: !absent, value: ctx[key], ifExists: false };
    }
    const ifExists = /IfExists$/.test(op);
    const base = ifExists ? op.slice(0, -'IfExists'.length) : op;
    const fn = OPERATORS[base];
    if (!fn) throw new Error('Unsupported condition operator: ' + op);
    const value = ctx[key];
    if (value === undefined) return { result: ifExists ? true : !!NEGATED[base], present: false, value, ifExists };
    const hit = asList(values).some(x => fn(String(value), String(x)));
    return { result: NEGATED[base] ? !hit : hit, present: true, value, ifExists };
  }

  // Every operator and every key must be true (AND). Returns { ok, parts: [...] }.
  function evalCondition(cond, ctx) {
    const parts = [];
    Object.keys(cond || {}).forEach(op => {
      Object.keys(cond[op]).forEach(key => {
        parts.push(Object.assign({ op, key, values: asList(cond[op][key]) }, evalKey(op, key, cond[op][key], ctx)));
      });
    });
    return { ok: parts.every(p => p.result), parts };
  }

  // --- Principals -----------------------------------------------------------------------------------

  /* How a Principal element names the caller:
     'user'    the IAM user's ARN; 'session' the assumed-role session ARN;
     'role'    the role ARN (the caller is a session of that role);
     'account' the account ID or arn:aws:iam::<id>:root (delegates to that account's IAM policies);
     'all'     "*". Principal ARNs take no partial wildcard ("You cannot use a wildcard to match part
     of a principal name or ARN"). */
  const KIND_RANK = ['user', 'session', 'all', 'role', 'account'];
  const bestKind = kinds => KIND_RANK.find(k => kinds.indexOf(k) !== -1) || null;

  function principalKind(el, who) {
    if (el === '*') return 'all';
    if (!el || typeof el !== 'object') return null;
    const kinds = [];
    asList(el.AWS).forEach(p => {
      if (p === '*') kinds.push('all');
      else if (p === who.account || p === `arn:aws:iam::${who.account}:root`) kinds.push('account');
      else if (who.type === 'user' && p === who.arn) kinds.push('user');
      else if (who.type === 'role' && p === who.roleArn) kinds.push('role');
      else if (who.type === 'role' && p === who.arn) kinds.push('session');
    });
    return bestKind(kinds);
  }

  // --- Statements and policies ----------------------------------------------------------------------

  // Policies that carry a Principal element: resource-based policies and RCPs.
  const WITH_PRINCIPAL = { resource: true, rcp: true };

  function scanStatement(st, idx, pol, req) {
    const action = st.Action !== undefined ? asList(st.Action).some(a => actionMatches(a, req.action))
      : !asList(st.NotAction).some(a => actionMatches(a, req.action));
    const resource = st.Resource !== undefined ? asList(st.Resource).some(r => resourceMatches(r, req.resource))
      : !asList(st.NotResource).some(r => resourceMatches(r, req.resource));
    const principal = WITH_PRINCIPAL[pol.type] ? principalKind(st.Principal, req.who) : 'self';
    const cond = evalCondition(st.Condition, req.context);
    return {
      pid: pol.id, idx, sid: st.Sid || null, effect: st.Effect,
      action, resource, principal, cond,
      applies: action && resource && !!principal && cond.ok,
    };
  }

  const scanPolicy = (pol, req) => asList(pol.doc.Statement).map((st, i) => scanStatement(st, i, pol, req));

  // --- The request ----------------------------------------------------------------------------------

  // S3 actions the page uses: the API operation, and whether the action acts on the object or the bucket
  // (S3 User Guide, "Required permissions for Amazon S3 API operations").
  const ACTIONS = {
    's3:GetObject': { op: 'GetObject', on: 'object' },
    's3:PutObject': { op: 'PutObject', on: 'object' },
    's3:DeleteObject': { op: 'DeleteObject', on: 'object' },
    's3:ListBucket': { op: 'ListObjectsV2', on: 'bucket' },
    's3:DeleteBucket': { op: 'DeleteBucket', on: 'bucket' },
  };

  const inOrg = (world, acct) => !!(world.org && (world.org.members.indexOf(acct) !== -1 || world.org.management === acct));
  const isMember = (world, acct) => !!(world.org && world.org.members.indexOf(acct) !== -1);

  /* The request context the page builds (IAM global condition keys):
     - aws:MultiFactorAuthPresent: only with temporary credentials; "not present when an API or CLI
       command is called with long-term credentials, such as user access key pairs".
     - aws:SourceIp: "included in the request context, except when the requester uses a VPC endpoint".
     - aws:SourceVpce: "only if the requester uses a VPC endpoint".
     - aws:PrincipalOrgID: "only if the principal is a member of an organization".
     - aws:PrincipalIsAWSService: present for all signed requests (false here: people and apps). */
  function buildRequest(world, spec) {
    const who = world.principals[spec.who];
    if (!who) throw new Error('Unknown principal: ' + spec.who);
    const meta = ACTIONS[spec.action];
    if (!meta) throw new Error('Unknown action: ' + spec.action);
    const bucket = world.buckets[spec.bucket];
    if (!bucket) throw new Error('Unknown bucket: ' + spec.bucket);
    const key = spec.key || 'report.csv';
    const resource = meta.on === 'object' ? `arn:aws:s3:::${spec.bucket}/${key}` : `arn:aws:s3:::${spec.bucket}`;
    const creds = spec.creds || (who.type === 'user' ? 'key' : 'session');
    const place = world.places[spec.from || 'office'];
    const context = {
      'aws:PrincipalArn': who.type === 'role' ? who.roleArn : who.arn,
      'aws:PrincipalAccount': who.account,
      'aws:PrincipalIsAWSService': 'false',
    };
    if (creds === 'console-mfa' || creds === 'session-mfa') context['aws:MultiFactorAuthPresent'] = 'true';
    else if (creds === 'session' || creds === 'console') context['aws:MultiFactorAuthPresent'] = 'false';
    if (place.ip) context['aws:SourceIp'] = place.ip;
    if (place.vpce) context['aws:SourceVpce'] = place.vpce;
    if (inOrg(world, who.account)) context['aws:PrincipalOrgID'] = world.org.id;
    return {
      spec, who, action: spec.action, op: meta.op, on: meta.on, bucket: spec.bucket, key, resource,
      resourceAccount: bucket.account, creds, place: spec.from || 'office', context,
    };
  }

  // --- The decision ---------------------------------------------------------------------------------

  // The order the page reads the policy types in (the documented flow chart, explicit denies first).
  const TYPES = ['scp', 'rcp', 'resource', 'identity', 'boundary', 'session'];

  function gateOf(type, policies, req) {
    if (policies === null) return { type, state: 'na', policies: [], scans: [] };
    const scans = [].concat(...policies.map(p => scanPolicy(p, req)));
    const deny = scans.filter(s => s.applies && s.effect === 'Deny');
    const allow = scans.filter(s => s.applies && s.effect === 'Allow');
    const state = !policies.length ? 'na' : deny.length ? 'deny' : allow.length ? 'allow' : 'none';
    return { type, state, policies: policies.map(p => p.id), scans, deny, allow };
  }

  function evaluate(world, spec) {
    const req = buildRequest(world, spec);
    const who = req.who;
    const cross = who.account !== req.resourceAccount;
    const pol = id => {
      const p = world.policies[id];
      if (!p) throw new Error('Unknown policy: ' + id);
      return Object.assign({ id }, p);
    };
    const ids = (map, k) => asList(map && map[k]).map(pol);

    /* Which policies apply:
       - SCPs "affect only IAM users and roles that are managed by accounts that are part of the
         organization"; "They have no effect on users or roles in the management account."
       - RCPs apply to the resources of member accounts, "regardless of whether the principals belong
         to the same organizations or not"; "no effect on resources in the management account".
       - A permissions boundary belongs to the user or role; a session policy only to a session. */
    const sets = {
      scp: isMember(world, who.account) ? ids(world.scp, who.account) : null,
      rcp: isMember(world, req.resourceAccount) ? ids(world.rcp, req.resourceAccount) : null,
      resource: world.resource && world.resource[req.bucket] ? [pol(world.resource[req.bucket])] : [],
      identity: ids(world.identity, who.id),
      boundary: world.boundary && world.boundary[who.id] ? [pol(world.boundary[who.id])] : null,
      session: who.type === 'role' && world.session && world.session[who.id] ? [pol(world.session[who.id])] : null,
    };
    const gates = {};
    TYPES.forEach(t => { gates[t] = gateOf(t, sets[t], req); });

    const steps = [];
    const out = (decision, by, grant) => {
      const res = { req, cross, gates, steps, decision, by, grant: grant || null };
      res.denyHit = decision === 'explicit' ? gates[by].deny[0] : null;
      res.message = message(world, res);
      return res;
    };

    // 1. "If the enforcement code finds even one explicit deny that applies, [it] returns a final
    //    decision of Deny." Every applicable policy is searched, whatever the account.
    const denied = TYPES.find(t => gates[t].state === 'deny');
    steps.push({ code: denied ? 'deny-found' : 'deny-none', ok: !denied, type: denied || null });
    if (denied) return out('explicit', denied);

    // 2. RCPs, then SCPs: no applicable Allow means Deny. RCPFullAWSAccess and FullAWSAccess are
    //    attached by default, so a guardrail normally passes. They never grant anything.
    for (const t of ['rcp', 'scp']) {
      if (sets[t] === null) { steps.push({ code: t + '-na', ok: true, type: t }); continue; }
      const ok = gates[t].state === 'allow';
      steps.push({ code: ok ? t + '-pass' : t + '-none', ok, type: t });
      if (!ok) return out('implicit', t);
    }

    const resKind = bestKind(gates.resource.allow ? gates.resource.allow.map(s => s.principal) : []);
    const idAllow = gates.identity.state === 'allow';

    if (!cross) {
      /* 3. Same account. "If a resource-based policy grants permission directly to the IAM user or
         the session principal that is making the request, then an implicit deny in an identity-based
         policy, a permissions boundary, or a session policy does not impact the final decision."
         "Resource-based policies that grant permissions to an IAM role ARN are limited by an implicit
         deny in a permissions boundary or session policy." */
      if (resKind === 'user' || resKind === 'session' || resKind === 'all') {
        steps.push({ code: 'res-direct', ok: true, type: 'resource', kind: resKind });
        return out('allow', null, idAllow ? 'both' : 'resource');
      }
      const viaRole = resKind === 'role';
      if (viaRole) steps.push({ code: 'res-role', ok: true, type: 'resource', kind: resKind });
      else steps.push({ code: resKind === 'account' ? 'res-account' : 'res-none', ok: true, type: 'resource', kind: resKind });

      // 4. Identity-based policies: no Allow means implicit deny (unless a role ARN grant covers it).
      if (!viaRole) {
        steps.push({ code: idAllow ? 'id-allow' : 'id-none', ok: idAllow, type: 'identity' });
        if (!idAllow) return out('implicit', 'identity');
      } else {
        steps.push({ code: idAllow ? 'id-allow' : 'id-skip', ok: true, type: 'identity' });
      }
    } else {
      /* Cross-account: "AWS performs two evaluations ... The request is allowed only if both
         evaluations return a decision of Allow." The trusted account (the caller's) needs an Allow in
         an identity-based policy, within its limits; the trusting account (the bucket's) needs an
         Allow in the resource-based policy for that principal. */
      steps.push({ code: idAllow ? 'x-id-allow' : 'x-id-none', ok: idAllow, type: 'identity' });
      if (!idAllow) return out('implicit', 'identity');
    }

    // 5. Permissions boundary: "If the policy ... does not allow the requested action, then the
    //    request is implicitly denied."
    if (sets.boundary) {
      const ok = gates.boundary.state === 'allow';
      steps.push({ code: ok ? 'pb-allow' : 'pb-none', ok, type: 'boundary' });
      if (!ok) return out('implicit', 'boundary');
    }
    // 6. Session policy: "If a session policy is present and does not allow the requested action,
    //    then the request is implicitly denied."
    if (sets.session) {
      const ok = gates.session.state === 'allow';
      steps.push({ code: ok ? 'sp-allow' : 'sp-none', ok, type: 'session' });
      if (!ok) return out('implicit', 'session');
    }

    if (cross) {
      const ok = !!resKind;
      steps.push({ code: ok ? 'x-res-allow' : 'x-res-none', ok, type: 'resource', kind: resKind });
      if (!ok) return out('implicit', 'resource');
      return out('allow', null, 'both');
    }
    const viaRole = resKind === 'role';
    return out('allow', null, viaRole ? (idAllow ? 'both' : 'resource') : 'identity');
  }

  // --- The error message ----------------------------------------------------------------------------

  /* Format documented for S3 ("Access denied message examples"):
       User: <arn> is not authorized to perform: <action> on resource: "<arn>" with an explicit deny
       in a <type> policy[, with policy ARN: <arn>]
       User: <arn> is not authorized to perform: <action> ... because no <type> policy allows the
       <action> action
     "Enhanced access denied messages are returned only for same-account requests or for requests
     within the same organization ... Cross-account requests outside of the same organization return
     a generic Access Denied message." No ARN when an inline policy (or a bucket policy) denies. */
  const KIND_TEXT = {
    scp: ['a service control policy', 'service control policy'],
    rcp: ['a resource control policy', 'resource control policy'],
    resource: ['a resource-based policy', 'resource-based policy'],
    identity: ['an identity-based policy', 'identity-based policy'],
    boundary: ['a permissions boundary', 'permissions boundary'],
    session: ['a session policy', 'session policy'],
  };

  function sameOrg(world, a, b) {
    return inOrg(world, a) && inOrg(world, b);
  }

  function message(world, res) {
    if (res.decision === 'allow') return null;
    const req = res.req;
    const head = `An error occurred (AccessDenied) when calling the ${req.op} operation: `;
    if (res.cross && !sameOrg(world, req.who.account, req.resourceAccount)) return head + 'Access Denied';
    const who = `User: ${req.who.arn} is not authorized to perform: ${req.action} on resource: "${req.resource}"`;
    if (res.decision === 'explicit') {
      const p = world.policies[res.denyHit.pid];
      return `${head}${who} with an explicit deny in ${KIND_TEXT[res.by][0]}${p.arn ? ', with policy ARN: ' + p.arn : ''}`;
    }
    return `${head}${who} because no ${KIND_TEXT[res.by][1]} allows the ${req.action} action`;
  }

  const API = {
    glob, actionMatches, resourceMatches, inCidr, evalKey, evalCondition, principalKind,
    scanPolicy, buildRequest, evaluate, message, ACTIONS, TYPES,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.ENGINE = API;
})(typeof window !== 'undefined' ? window : globalThis);
