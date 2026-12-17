# Allowed or denied? IAM policy evaluation, gate by gate

🇫🇷 [Version française](README.fr.md)

**Online:** <https://ariel-tchougang.github.io/quick-demo-iam-policy-evaluation-visuals/> (GitHub Pages, the same page; it still works offline from a copy).

**Budget:** 5 minutes for the Security Essentials path (8 at most), 2 to 4 minutes per scene.
**The point:** *every request to AWS starts denied. An explicit Deny anywhere wins; otherwise one
Allow that counts is enough; otherwise it stays denied by default. Deny > Allow > denied by
default.*

Jane, Bob, the application's role and a partner's role send requests to Amazon S3: `GetObject`,
`PutObject`, `ListBucket`, `DeleteObject`, on bucket X or bucket Y, from the office, from home or
from an unknown address. Each request crosses gates: the caller's identity policy, the bucket
policy and, at the expert level, the organization's SCP and RCP, a permissions boundary, a session
policy, a second account. Each gate lights up **green** (an Allow matches), **red** (a Deny
matches) or **grey** (nothing says yes). The page shows the real policy JSON with the matching
statement highlighted, the AWS CLI call, and the error message in the format AWS documents. Scene 1
is slide 22 of Security Essentials module 3: *"Can Jane GET, PUT, and LIST bucket X?"*. The class
guesses, then the requests go.

No AWS account, no network, no install: a static page that opens by double-click, offline.

> [!WARNING]
> This is an animation, not a client for AWS. The decisions are computed by a small engine that
> follows the evaluation logic of the IAM documentation (tested in `tests/`, one test per
> documented behaviour), with the simplifications listed in [How faithful is it?](#how-faithful-is-it).
> Accounts, ARNs, IP addresses and access keys are documentation examples.

| Scene 1: slide 22, Jane on buckets X and Y | Scene 3: explicit Deny beats AdministratorAccess |
|---|---|
| ![Jane's PUT on bucket X: green identity gate, red bucket policy gate, denied by an explicit Deny](docs/02-slide.png) | ![AdministratorAccess allows everything, the bucket's DenyJanePut still wins](docs/04-denyWins.png) |
| **Scene 6: `Bool` or `BoolIfExists`?** | **Scene 10: SCP and RCP** |
| ![With BoolIfExists, the access key without MFA is denied](docs/08-mfa-ifexists.png) | ![The RCP denies the partner, outside the organization, on our bucket](docs/14-org-rcp.png) |

Night mode, scene 9 (cross-account, both sides must say yes):

![Scene 9 in night mode](docs/12-crossAccount-dark.png)

**Audience:** AWS Security Essentials (module 3, slides 8 to 10 and 22, before Lab 1: the core
scenes 1 to 5), AWS Technical Essentials and Developing on AWS (IAM policies, then cross-account if
asked), Security Engineering on AWS (the expert level: conditions, permissions boundaries, session
policies, cross-account, SCP and RCP). Prerequisite: "an IAM policy is a JSON document with
`Effect`, `Action`, `Resource`".

## Run it

Double-click `index.html` (Chrome, Edge or Firefox), or serve the folder from any static host.

| Address | Opens |
|---|---|
| `index.html#menu` | The menu: the 5 core scenes, the expert level (hidden until you show it), the rule, the suggested paths, the cast |
| `index.html#slide` (`nobody`, `denyWins`, `wildcards`, `compose`, then expert `mfa`, `sourceIp`, `boundary`, `crossAccount`, `org`) | That scene (an expert scene also turns the expert level on) |
| `?expert=1` or `?expert=0` | Shows or hides the expert level (otherwise remembered) |
| `?set=op:BoolIfExists` | The scene with those controls (`<control>:<value>`, comma separated: `?set=who:bob,action:get`) |
| `?sel=x-put` | Selects that request (gates, trace, policies, CLI call) |
| `?lang=fr` or `?lang=en` | Forces the language (otherwise remembered, then the browser's) |
| `?theme=dark` or `?theme=light` | Forces the theme (otherwise remembered, then the system's) |
| `?run=1` | Requests already sent, results shown (used for the screenshots) |
| `?auto=1` | Waiting screen: every scene in its default state, then with its first control changed, in a loop |

Keyboard: `←` `→` scenes, `1` to `9` jump to a scene, `0` scene 10, `Enter` sends the requests,
`R` resets the scene, `E` shows or hides the expert level, `Home` the menu. Changing a control
hides the results until the next send: time for the class to guess. Click a request (or `Enter` on
its row) to replay it through the gates and see its trace, the statements that matched and the
real call.

## Pre-flight (the day before)

1. Open the page on the projecting machine, choose the language and the theme (day mode for a
   bright room), check the zoom: the layout holds at 1280 px and at 110-125 %.
2. Check the emojis (👩 👨 🤖 🤝 🛂 📜 🧱 🎟️ 🏛️; Windows 10 has them all, an empty square means a
   missing glyph).
3. Decide on the expert level: hidden for Security Essentials (`E` or the 🎓 button shows it if a
   question comes), shown for Security Engineering.
4. Play your path once. `R` resets a scene to its default.
5. Copy the folder to a USB stick, with `fallback/` (the menu, the 10 scenes and 3 variants, EN
   and FR).

## The cast

| On screen | In AWS |
|---|---|
| 👩 Jane | IAM user `arn:aws:iam::111122223333:user/jane`, identity policy `JaneS3` (slide 22) |
| 👨 Bob | IAM user, no policy at all |
| 🤖 app-role | The application's IAM role; requests come from its session `app-session` |
| 🤝 partner-reader | A partner's role, in another account (444455556666) |
| 🗄️ bucket-x, bucket-y | Two S3 buckets in our account 111122223333, each with its bucket policy |
| 🏢 office, 🏠 home, 🕵️ unknown, 🔌 VPC endpoint | Where the request comes from: `198.51.100.24` (office range `198.51.100.0/24`), `192.0.2.44`, `203.0.113.77`, `vpce-0a1b2c3d4e5f67890` |
| 👤 identity policy, 📜 bucket policy | The two core gates |
| 🏛️ SCP / RCP, 🧱 boundary, 🎟️ session policy | The expert gates: organization guardrails, permissions boundary, session policy |
| Green / red / grey gate | An Allow matches / a Deny matches / nothing says yes (dotted: the gate doesn't apply) |
| ✅ ⛔ 🔒 | Allowed / explicit deny / denied by default |

## The 10 scenes

Each scene opens in its default state: press `Enter` first, then follow the click path. Scenes 6
to 10 are the expert level.

| # | Scene | Min | Click path from the default | What to say |
|---|---|---|---|---|
| 1 ⭐ | Can Jane GET, PUT and LIST bucket X? | 3 | Ask the room for each of the 6 rows, `Enter` → click the `PutObject` rows → *Removed* → `Enter` | "Her policy allows PUT on X, the bucket denies it: the Deny wins. PUT on Y: nobody says yes, denied by default. GET on Y: the bucket alone is enough." |
| 2 | Nothing says yes: denied by default | 2 | `Enter` → *Bucket X names Bob* → `Enter` → *Bob's own policy* → `Enter` | "Bob has no policy: everything denied. One Allow is enough, in the bucket or in his policy, within one account." |
| 3 ⭐ | Explicit Deny beats everything, even AdministratorAccess | 2 | `Enter` → *Jane's own inline policy* → `Enter` | "`*` on `*` and still denied. The Deny can live in the bucket or in her own policy: the result is the same, the error message says which." |
| 4 | Wildcards and ARNs: a bucket is not its objects | 3 | `Enter` → *`bucket-x` and `bucket-x/*`* → `Enter` → *`s3:Get*`* → `Enter` | "`ListBucket` acts on the bucket, `GetObject` on the objects: two ARNs. And `s3:*Object` also allows `DeleteObject`." |
| 5 | Your turn: compose a request | 3 | Let the room choose who, what, which bucket, from where; guess; `Enter` | "Same three rules, every time." Try Bob, then Jane's `DeleteObject`, then the app on bucket Y. |
| 6 ⭐ | No delete without MFA: `Bool` or `BoolIfExists`? | 4 | `Enter` → click the access key row → *`BoolIfExists`* → `Enter` | "With a long-term access key, `aws:MultiFactorAuthPresent` is absent, not false: `Bool` doesn't match and the stolen key deletes. `BoolIfExists` treats absent as a match." |
| 7 | Deletes only from the office: `NotIpAddress` | 3 | `Enter` → click the VPC endpoint row → *`StringNotEquals` on `aws:SourceVpce`* → `Enter` | "Through a VPC endpoint there is no `aws:SourceIp`: the negated condition is true, the Deny hits your own app." |
| 8 ⭐ | Boundary and session policy: a ceiling, not a key | 4 | `Enter` → *The role session ARN* → `Enter` → *`GetObject` on bucket X only* → `Enter` | "A boundary only limits. A bucket policy naming the role stays under the ceiling; naming the session grants that session directly, even past the session policy." |
| 9 | Cross-account: both sides must say yes | 3 | `Enter` → *Says nothing about the partner* → `Enter` → *Grants `GetObject`* again, partner's policy *None* → `Enter` | "Within one account, one yes was enough (Jane on Y). Across accounts, their side and our side must both say yes." |
| 10 | Organization guardrails: SCP or RCP? | 4 | `Enter` → *SCP + RCP `OnlyOurOrganization`* → `Enter` → *Default policies only* → `Enter` | "SCPs and RCPs never grant. The SCP caps our identities, not the partner; the RCP caps our bucket, whoever calls." |

## Suggested paths

- **Security Essentials, module 3** (5 min, slide 22): 1 → 3. With 8 min: 1 → 2 → 3 → 5.
- **Technical Essentials, Developing on AWS** (10 min): 1 → 3 → 4 → 5, then 9 if someone asks about
  other accounts.
- **Security Engineering, expert** (15 min): 1 → 3 → 6 → 7 → 8 → 9 → 10.

Security Essentials, minute by minute (5 min, on slide 22):

1. **0:00 Scene 1.** Show the two policies (the slide's table is on screen). Ask for each row:
   allowed or denied, and who says so? `Enter`.
2. **1:00** Click Jane's `PutObject` on bucket X: the identity gate is green, the bucket gate red.
   The trace and the error say *explicit deny in a resource-based policy*. Click `PutObject` on Y:
   all grey, *denied by default*. Click `GetObject` on Y: only the bucket says yes, and that's
   enough.
3. **2:30** Switch `DenyJanePut` to *Removed*, `Enter`: PUT on X is allowed by her own policy.
4. **3:00 Scene 3.** "Jane is promoted: AdministratorAccess. Can she upload now?" Ask, `Enter`:
   still denied. Switch the Deny to her own inline policy: same result, another message.
5. **4:30** Say the point: Deny > Allow > denied by default.

Cut order when time runs short: scene 3 (say "even AdministratorAccess loses to a Deny" aloud), then
the *Removed* switch in scene 1.

## Fallback

The `fallback/en/` and `fallback/fr/` folders hold the menu (expert level shown), the 10 scenes in
their default state and 3 variants (`mfa-ifexists`, `boundary-session`, `org-rcp`), requests
already sent. To regenerate them (headless Chrome, Chromium or Edge):

```bash
./make-fallback.sh                    # Linux, macOS, Git Bash
./make-fallback.sh --theme dark --width 1920
./make-fallback.sh --only slide,mfa-ifexists
```

```powershell
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1 -Theme dark
```

## How faithful is it?

| In the animation | In reality |
|---|---|
| Deny anywhere → denied; otherwise an Allow that counts → allowed; otherwise denied by default | The documented evaluation logic: explicit deny in any applicable policy first, then RCPs and SCPs (each must allow), then resource-based policy, identity-based policy, permissions boundary, session policy |
| Same account: the bucket policy alone, or the identity policy alone, is enough | True for a bucket policy that names the IAM user or the role session ARN. One that names the **role** ARN is still capped by the role's boundary and session policy (scene 8). One that names the account (`:root`) delegates to the account's identity policies |
| Cross-account: both sides must say yes | Documented: the caller's account evaluates identity policies (and its boundary, session policy, SCPs), the resource's account evaluates the resource-based policy (and its RCPs) |
| SCP and RCP "let through", never grant | `FullAWSAccess` and `RCPFullAWSAccess` are attached by default. SCPs don't apply to principals outside the organization, to the management account or to service-linked roles; RCPs apply to member-account resources, whoever calls, and a custom RCP can only Deny, with `"Principal": "*"` |
| Gates in a fixed order, lighting one after the other | A reading aid. AWS evaluates every applicable policy; the order only matters for which reason it reports |
| Condition keys: present, absent, value | As documented: a missing key makes a condition false, except with negated operators (`NotIpAddress`, `StringNotEquals`...) and `...IfExists`, which are true; values in one key are ORed, keys and operators are ANDed |
| `aws:MultiFactorAuthPresent` absent with an access key, `false` for a role session without MFA | Documented. AWS calls `Deny` + `Bool` + `false` on this key "not recommended" and gives `BoolIfExists` |
| `aws:SourceIp` absent through a VPC endpoint, `aws:SourceVpce` present only then | Documented |
| The error messages | The format of the IAM and S3 documentation: `User: <arn> is not authorized to perform: <action> on resource: "<arn>" with an explicit deny in a <type> policy` or `because no <type> policy allows the <action> action`, with the policy ARN for managed policies, a bare `Access Denied` across accounts outside the organization |
| The CLI output on success | Illustrative (sizes, ETags, keys are examples) |
| Actions case insensitive, `*` and `?` wildcards; resource ARNs case sensitive | As documented |

Simplified on purpose:

- A `*` in a resource ARN matches across every segment (slashes included), as for S3 object keys;
  ARN condition operators compare the whole ARN.
- A same-account Allow with `"Principal": "*"` counts as a direct grant (the documentation doesn't
  say how a boundary interacts with it).
- When several policy types deny, the page names the first in the order SCP, RCP, bucket policy,
  identity policy, boundary, session policy; AWS documents that it names one, not which.
- Only the condition operators the scenes use exist (`String*`, `Arn*`, `Bool`, `IpAddress`,
  `NotIpAddress`, `...IfExists`, `Null`).

Deliberately not shown: S3 ACLs and Object Ownership, S3 Block Public Access, access points, VPC
endpoint policies, KMS key policies (SSE-KMS), role trust policies and `sts:AssumeRole` itself,
`NotPrincipal`, `NotAction` and `NotResource`, permission sets of IAM Identity Center, the root
user, policy variables and tags (ABAC), IAM Access Analyzer.

## Questions you'll get

- **"If Deny always wins, why not deny everything we don't want?"** Because everything is already
  denied by default. Keep Deny for guardrails that must hold for everyone, admins included (no
  delete without MFA, no access from outside the organization).
- **"Which one wins, the bucket policy or the IAM policy?"** Neither: within one account, one Allow
  is enough, wherever it is, and a Deny anywhere wins.
- **"Does AdministratorAccess bypass bucket policies?"** No (scene 3): a Deny in the bucket policy
  applies to admins too. Write such Denies carefully, they can lock your own team out.
- **"Why did the error message say nothing about the bucket policy?"** Across accounts outside your
  organization, S3 returns a bare `Access Denied`. Within the account or organization, the message
  names one policy type, and the policy ARN when it's a managed policy.
- **"How do I test without breaking production?"** The IAM policy simulator, IAM Access Analyzer
  policy checks, and a test bucket. The page's CLI calls are the ones to run.
- **"Does an SCP give permissions?"** Never. `FullAWSAccess` only lets through what an IAM policy
  grants.

## Going further

- Real demo that pairs with it: [aws-iam-policies-demo](https://github.com/ariel-tchougang/aws-iam-policies-demo),
  ten IAM policies with a `test.sh` each, including [MFA for the dangerous stuff](https://github.com/ariel-tchougang/aws-iam-policies-demo/tree/main/07-require-mfa)
  (`Bool` vs `BoolIfExists`, the trap of scene 6) and
  [organization-level tag governance](https://github.com/ariel-tchougang/aws-iam-policies-demo/tree/main/10-org-level-tag-governance) (SCPs).
  For scene 8: [aws-security-iam-permissions-boundaries-demo](https://github.com/ariel-tchougang/aws-security-iam-permissions-boundaries-demo)
  and [aws-security-iam-session-policies](https://github.com/ariel-tchougang/aws-security-iam-session-policies).
- Visual demos that pair with it: [quick-demo-cloudtrail-whodunit-visuals](https://github.com/ariel-tchougang/quick-demo-cloudtrail-whodunit-visuals)
  (the same office range, stolen key and MFA delete guardrail, seen from CloudTrail),
  [quick-demo-breach-rewind-visuals](https://github.com/ariel-tchougang/quick-demo-breach-rewind-visuals)
  and [quick-demo-vpc-security-visuals](https://github.com/ariel-tchougang/quick-demo-vpc-security-visuals).
- [Policy evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html),
  [how the enforcement code decides](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html)
  and [cross-account policy evaluation](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html)
- [Permissions boundaries](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html)
  and [session policies](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html#policies_session)
- [Condition operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html)
  and [global condition keys](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html)
  (`aws:MultiFactorAuthPresent`, `aws:SourceIp`, `aws:SourceVpce`, `aws:PrincipalOrgID`)
- [Troubleshoot access denied messages](https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html)
  and [S3 403 errors](https://docs.aws.amazon.com/AmazonS3/latest/userguide/troubleshoot-403-errors.html)
- [Service control policies](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html)
  and [resource control policies](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_rcps.html)
- [IAM policy simulator](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_testing-policies.html)

## Under the hood

```
index.html             the page; applies the theme before first paint
assets/engine.js       the evaluation engine: wildcards, principals, conditions, decision logic, messages (no DOM)
assets/world.js        the cast: accounts, principals, places, buckets and every policy document
assets/scenes.js       the 10 scenes: controls, how they change the world, the requests they send
assets/i18n.js         every text in English and French
assets/render.js       HTML for the menu, the gates, the trace, the policies and the CLI call (no DOM)
assets/app.js          state, animation (timers only), navigation, keyboard, URL parameters
assets/styles.css      day and night themes
tests/                 node --test: one test per documented behaviour, every scene, the translations, the HTML
make-fallback.sh/.ps1  screenshots of the menu, the 10 scenes and 3 variants into fallback/<lang>/
docs/                  README screenshots (docs/fr/ for the French README)
```

Run the tests (Node 18 or later, nothing to install):

```bash
node --test
```

Every policy is a plain JSON document in `assets/world.js`; each scene changes a copy of the world in
its `world()` function (`assets/scenes.js`) and lists its requests in `requests()`. The engine
(`ENGINE.evaluate(world, request)`) returns the decision, the state of each gate, the steps of the
trace and the error message.

## License

[MIT](LICENSE)
