/* Every text of the page (EN/FR) and the small helpers the other files use. */
(function (global) {
  'use strict';

  const L = { lang: 'en' };

  // French typography: a non-breaking space before ? ! : ; (when a space was typed) and inside « ».
  const frSpaces = s => s.replace(/ ([?!:;])/g, ' $1').replace(/« /g, '« ').replace(/ »/g, ' »');

  function tr(x, params) {
    let s = (x && typeof x === 'object') ? (x[L.lang] !== undefined ? x[L.lang] : x.en) : x;
    if (s === undefined || s === null) return '';
    s = String(s);
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return L.lang === 'fr' ? frSpaces(s) : s;
  }

  const esc = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const md = s => String(s).split(/(`[^`]+`)/).map(part => (
    part.length > 1 && part[0] === '`' && part[part.length - 1] === '`'
      ? `<code>${esc(part.slice(1, -1))}</code>`
      : esc(part)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
  )).join('');

  const UI = {
    title: { en: "Allowed or denied?", fr: "Autorisé ou refusé ?" },
    subtitle: { en: "IAM policy evaluation, gate by gate", fr: "L'évaluation des politiques IAM, porte par porte" },
    language: { en: "Language", fr: "Langue" },
    themeToDark: { en: "Night mode", fr: "Mode nuit" },
    themeToLight: { en: "Day mode", fr: "Mode jour" },
    expert: { en: "Expert", fr: "Expert" },
    expertOn: { en: "Hide the expert level (scenes 6 to 10)", fr: "Masquer le niveau expert (scènes 6 à 10)" },
    expertOff: { en: "Show the expert level (scenes 6 to 10)", fr: "Afficher le niveau expert (scènes 6 à 10)" },
    menu: { en: "Menu", fr: "Menu" },
    disclaimer: { en: "Teaching animation, no AWS call. The evaluation rules are AWS's documented rules; accounts, ARNs and addresses are examples.", fr: "Animation pédagogique, aucun appel AWS. Les règles d'évaluation sont celles documentées par AWS ; comptes, ARN et adresses sont des exemples." },
    keys: { en: "← → scenes · 1-9, 0 = 10 · Enter send · R reset · E expert · Home menu", fr: "← → scènes · 1-9, 0 = 10 · Entrée envoyer · R réinitialiser · E expert · Origine menu" },
    min: "min",
    run: { en: "▶ Send the requests", fr: "▶ Envoyer les requêtes" },
    reset: { en: "Reset", fr: "Réinitialiser" },
    guess: { en: "Guess first: which requests are allowed, and who says no? Then send them.", fr: "Devinez d'abord : quelles requêtes sont autorisées, et qui dit non ? Puis envoyez-les." },
    controls: { en: "What you change", fr: "Ce que vous changez" },
    results: { en: "The requests", fr: "Les requêtes" },
    cols: {
      request: { en: "Request", fr: "Requête" },
      result: { en: "Result", fr: "Résultat" },
      by: { en: "Decided by", fr: "Décidé par" },
    },
    path: { en: "The request at the gates: {req}", fr: "La requête aux portes : {req}" },
    pathHint: { en: "Click a request to watch it cross the gates.", fr: "Cliquez sur une requête pour la voir passer les portes." },
    rule: { en: "The rule", fr: "La règle" },
    rules: [
      { en: "An explicit **Deny** anywhere → **denied**", fr: "Un **Deny** explicite, où que ce soit → **refusé**" },
      { en: "Otherwise, an **Allow** that counts → **allowed**", fr: "Sinon, un **Allow** qui compte → **autorisé**" },
      { en: "Otherwise → **denied by default**", fr: "Sinon → **refusé par défaut**" },
    ],
    trace: { en: "How AWS decides: {req}", fr: "Comment AWS décide : {req}" },
    traceHint: { en: "Click a request to see each step.", fr: "Cliquez sur une requête pour voir chaque étape." },
    policies: { en: "The policies involved", fr: "Les politiques en jeu" },
    policiesHint: { en: "Highlighted: the statements that match the selected request (green Allow, red Deny).", fr: "En surbrillance : les déclarations qui s'appliquent à la requête sélectionnée (vert Allow, rouge Deny)." },
    noPolicy: { en: "No policy of this kind here.", fr: "Aucune politique de ce type ici." },
    attachedTo: { en: "attached to {who}", fr: "attachée à {who}" },
    onBucket: { en: "on {bucket}", fr: "sur {bucket}" },
    inAccount: { en: "account {acct}", fr: "compte {acct}" },
    realCall: { en: "The real call", fr: "L'appel réel" },
    realCallHint: { en: "AWS CLI, and what it answers. The error text follows the format documented for S3.", fr: "AWS CLI, et ce qu'il répond. Le texte d'erreur suit le format documenté pour S3." },
    facts: { en: "Good to know", fr: "Bon à savoir" },
    expertBadge: { en: "expert", fr: "expert" },
    counts: { en: "{allow} allowed · {explicit} explicit deny · {implicit} denied by default", fr: "{allow} autorisée(s) · {explicit} Deny explicite · {implicit} refusée(s) par défaut" },
    yourGuess: { en: "Did the room guess right?", fr: "La salle avait-elle vu juste ?" },
    from: { en: "from", fr: "depuis" },
    stamp: {
      allow: { en: "ALLOWED", fr: "AUTORISÉ" },
      explicit: { en: "DENIED · explicit Deny", fr: "REFUSÉ · Deny explicite" },
      implicit: { en: "DENIED · by default", fr: "REFUSÉ · par défaut" },
    },
  };

  const WHO = {
    jane: { en: "Jane", fr: "Jane" },
    bob: { en: "Bob", fr: "Bob" },
    app: { en: "app-role", fr: "app-role" },
    partner: { en: "partner-reader", fr: "partner-reader" },
  };
  const WHO_KIND = {
    user: { en: "IAM user", fr: "utilisateur IAM" },
    role: { en: "role session", fr: "session de rôle" },
  };

  const PLACES = {
    office: { en: "office", fr: "bureau" },
    home: { en: "home", fr: "domicile" },
    unknown: { en: "unknown address", fr: "adresse inconnue" },
    vpce: { en: "VPC endpoint", fr: "VPC endpoint" },
  };

  const CREDS = {
    key: { icon: "🔑", label: { en: "access key {key}", fr: "clé d'accès {key}" } },
    'console-mfa': { icon: "🔐", label: { en: "console, signed in with MFA", fr: "console, connectée avec MFA" } },
    session: { icon: "🎭", label: { en: "role session, no MFA", fr: "session de rôle, sans MFA" } },
  };

  const KINDS = {
    allow: { icon: "✅", label: { en: "Allowed", fr: "Autorisé" } },
    explicit: { icon: "⛔", label: { en: "Explicit deny", fr: "Deny explicite" } },
    implicit: { icon: "🔒", label: { en: "Denied by default", fr: "Refusé par défaut" } },
  };

  const GATES = {
    scp: { icon: "🏛️", short: { en: "SCP", fr: "SCP" }, name: { en: "Service control policy", fr: "Politique de contrôle des services" }, na: { en: "caller outside the organization", fr: "appelant hors de l'organisation" } },
    rcp: { icon: "🏛️", short: { en: "RCP", fr: "RCP" }, name: { en: "Resource control policy", fr: "Politique de contrôle des ressources" }, na: { en: "bucket outside the organization", fr: "bucket hors de l'organisation" } },
    identity: { icon: "👤", short: { en: "Identity policy", fr: "Politique d'identité" }, name: { en: "Identity-based policy", fr: "Politique basée sur l'identité" }, na: { en: "no policy attached", fr: "aucune politique attachée" } },
    resource: { icon: "📜", short: { en: "Bucket policy", fr: "Bucket policy" }, name: { en: "Resource-based policy (bucket policy)", fr: "Politique basée sur la ressource (bucket policy)" }, na: { en: "no bucket policy", fr: "aucune bucket policy" } },
    boundary: { icon: "🧱", short: { en: "Boundary", fr: "Boundary" }, name: { en: "Permissions boundary", fr: "Permissions boundary" }, na: { en: "no boundary", fr: "aucune boundary" } },
    session: { icon: "🎟️", short: { en: "Session policy", fr: "Politique de session" }, name: { en: "Session policy", fr: "Politique de session" }, na: { en: "no session policy", fr: "aucune politique de session" } },
  };

  const GATE_STATE = {
    allow: { en: "Allow", fr: "Allow" },
    deny: { en: "Deny", fr: "Deny" },
    none: { en: "nothing says yes", fr: "rien ne dit oui" },
    wait: { en: "?", fr: "?" },
  };

  // Who a resource-based Allow names, in the trace.
  const PRINCIPAL_KIND = {
    user: { en: "the IAM user's ARN", fr: "l'ARN de l'utilisateur IAM" },
    session: { en: "the role session's ARN", fr: "l'ARN de la session de rôle" },
    all: { en: "everyone (`*`)", fr: "tout le monde (`*`)" },
    role: { en: "the role ARN", fr: "l'ARN du rôle" },
    account: { en: "the account", fr: "le compte" },
  };

  // One line of the trace per step code (engine.js).
  const CODES = {
    'deny-none': { en: "Explicit Deny? None in the policies that apply (checked: {n}).", fr: "Deny explicite ? Aucun dans les politiques qui s'appliquent (examinées : {n})." },
    'deny-found': { en: "Explicit Deny in the {gate}: `{sid}`. **Denied**, whatever the Allows say.", fr: "Deny explicite dans la {gate} : `{sid}`. **Refusé**, quoi que disent les Allow." },
    'scp-na': { en: "SCP: the caller's account {acct} is not in the organization: SCPs don't apply to it.", fr: "SCP : le compte appelant {acct} n'est pas dans l'organisation : les SCP ne s'appliquent pas à lui." },
    'scp-pass': { en: "SCP: an Allow lets the request through. It grants nothing by itself.", fr: "SCP : un Allow laisse passer la requête. Il n'accorde rien à lui seul." },
    'scp-none': { en: "SCP: no Allow for this action. **Denied.**", fr: "SCP : aucun Allow pour cette action. **Refusé.**" },
    'rcp-na': { en: "RCP: the bucket's account is not in an organization.", fr: "RCP : le compte du bucket n'est pas dans une organisation." },
    'rcp-pass': { en: "RCP: `RCPFullAWSAccess` lets the request through. It grants nothing by itself.", fr: "RCP : `RCPFullAWSAccess` laisse passer la requête. Elle n'accorde rien à elle seule." },
    'rcp-none': { en: "RCP: no Allow. **Denied.**", fr: "RCP : aucun Allow. **Refusé.**" },
    'res-direct': { en: "The bucket policy names {kind} (`{sid}`): **allowed**. In the same account, no identity policy is needed.", fr: "La bucket policy nomme {kind} (`{sid}`) : **autorisé**. Dans le même compte, aucune politique d'identité n'est nécessaire." },
    'res-role': { en: "The bucket policy names the role ARN (`{sid}`): that Allow counts, but the boundary and the session policy still cap it.", fr: "La bucket policy nomme l'ARN du rôle (`{sid}`) : cet Allow compte, mais la boundary et la politique de session le plafonnent encore." },
    'res-account': { en: "The bucket policy names the account: that delegates to the account's IAM policies.", fr: "La bucket policy nomme le compte : elle délègue aux politiques IAM du compte." },
    'res-none': { en: "Bucket policy: no Allow for this caller and this action.", fr: "Bucket policy : aucun Allow pour cet appelant et cette action." },
    'res-nopolicy': { en: "Bucket policy: none on this bucket.", fr: "Bucket policy : aucune sur ce bucket." },
    'id-allow': { en: "Identity policy: `{sid}` allows.", fr: "Politique d'identité : `{sid}` autorise." },
    'id-none': { en: "Identity policy: nothing says yes. **Denied by default.**", fr: "Politique d'identité : rien ne dit oui. **Refusé par défaut.**" },
    'id-skip': { en: "Identity policy: not needed, the bucket policy already allows the role.", fr: "Politique d'identité : inutile, la bucket policy autorise déjà le rôle." },
    'x-id-allow': { en: "Account {acct} (the caller's): its identity policy allows (`{sid}`).", fr: "Compte {acct} (celui de l'appelant) : sa politique d'identité autorise (`{sid}`)." },
    'x-id-none': { en: "Account {acct} (the caller's): no identity policy allows. **Denied.**", fr: "Compte {acct} (celui de l'appelant) : aucune politique d'identité n'autorise. **Refusé.**" },
    'pb-allow': { en: "Permissions boundary: allows, the request stays under the ceiling.", fr: "Permissions boundary : autorise, la requête reste sous le plafond." },
    'pb-none': { en: "Permissions boundary: doesn't allow this action. **Denied**: a ceiling, not a key.", fr: "Permissions boundary : n'autorise pas cette action. **Refusé** : un plafond, pas une clé." },
    'sp-allow': { en: "Session policy: allows.", fr: "Politique de session : autorise." },
    'sp-none': { en: "Session policy: doesn't allow this action. **Denied.**", fr: "Politique de session : n'autorise pas cette action. **Refusé.**" },
    'x-res-allow': { en: "Account {acct} (the bucket's): its bucket policy allows (`{sid}`). Both sides said yes: **allowed**.", fr: "Compte {acct} (celui du bucket) : sa bucket policy autorise (`{sid}`). Les deux côtés ont dit oui : **autorisé**." },
    'x-res-none': { en: "Account {acct} (the bucket's): its bucket policy says nothing for this caller. **Denied.**", fr: "Compte {acct} (celui du bucket) : sa bucket policy ne dit rien pour cet appelant. **Refusé.**" },
    'final-allow': { en: "No Deny, an Allow that counts, nothing caps it: **allowed**.", fr: "Aucun Deny, un Allow qui compte, rien ne le plafonne : **autorisé**." },
    cond: { en: "Condition of `{sid}`: `{op}` on `{key}`, {value} → **{result}**{tail}", fr: "Condition de `{sid}` : `{op}` sur `{key}`, {value} → **{result}**{tail}" },
    condPresent: { en: "value `{v}`", fr: "valeur `{v}`" },
    condAbsent: { en: "key absent from the request", fr: "clé absente de la requête" },
    condDeny: { en: ": the Deny applies", fr: " : le Deny s'applique" },
    condNoDeny: { en: ": the Deny doesn't apply", fr: " : le Deny ne s'applique pas" },
    condAllow: { en: ": the Allow applies", fr: " : l'Allow s'applique" },
    condNoAllow: { en: ": the Allow doesn't apply", fr: " : l'Allow ne s'applique pas" },
    true: { en: "true", fr: "vrai" },
    false: { en: "false", fr: "faux" },
  };

  // "Decided by" column.
  const BY = {
    explicit: { en: "{icon} {gate} · `{sid}`", fr: "{icon} {gate} · `{sid}`" },
    implicit: { en: "{icon} {gate}: nothing says yes", fr: "{icon} {gate} : rien ne dit oui" },
    crossImplicit: { en: "{icon} account {acct}: no Allow", fr: "{icon} compte {acct} : pas d'Allow" },
    identity: { en: "👤 identity policy", fr: "👤 politique d'identité" },
    resource: { en: "📜 bucket policy", fr: "📜 bucket policy" },
    both: { en: "👤 + 📜 both", fr: "👤 + 📜 les deux" },
    crossBoth: { en: "👤 their account + 📜 ours", fr: "👤 leur compte + 📜 le nôtre" },
  };

  const MENU = {
    title: { en: "Allowed or denied? 10 scenes", fr: "Autorisé ou refusé ? 10 scènes" },
    lead: { en: "A request to Amazon S3 crosses gates: the caller's identity policy, the bucket policy and, at the expert level, the organization's guardrails, a permissions boundary, a session policy, a second account. Each gate lights up **green** (Allow), **red** (Deny) or **grey** (nothing says yes). The room guesses, then the requests go.", fr: "Une requête vers Amazon S3 franchit des portes : la politique d'identité de l'appelant, la bucket policy et, au niveau expert, les garde-fous de l'organisation, une permissions boundary, une politique de session, un second compte. Chaque porte s'allume en **vert** (Allow), en **rouge** (Deny) ou en **gris** (rien ne dit oui). La salle devine, puis les requêtes partent." },
    cols: { n: "#", scene: { en: "Scene", fr: "Scène" }, min: "min", point: { en: "The point", fr: "Le message" } },
    core: { en: "Core: identity policy, bucket policy, explicit Deny", fr: "Le cœur : politique d'identité, bucket policy, Deny explicite" },
    expertTitle: { en: "Expert level: conditions, boundaries, two accounts, organizations", fr: "Niveau expert : conditions, boundaries, deux comptes, organisations" },
    expertHidden: { en: "Five more scenes for technical audiences (MFA and IP conditions, permissions boundary and session policy, cross-account, SCP and RCP).", fr: "Cinq scènes de plus pour un public technique (conditions MFA et IP, permissions boundary et politique de session, deux comptes, SCP et RCP)." },
    showExpert: { en: "🎓 Show the expert level", fr: "🎓 Afficher le niveau expert" },
    paths: { en: "Suggested paths", fr: "Parcours suggérés" },
    pathList: [
      { en: "**Security Essentials, module 3** (5 min, slide 22): 1 → 3. With 8 min: 1 → 2 → 3 → 5.", fr: "**Security Essentials, module 3** (5 min, diapo 22) : 1 → 3. Avec 8 min : 1 → 2 → 3 → 5." },
      { en: "**Technical Essentials, Developing on AWS** (10 min): 1 → 3 → 4 → 5, then 9 if asked about other accounts.", fr: "**Technical Essentials, Developing on AWS** (10 min) : 1 → 3 → 4 → 5, puis 9 si on vous parle d'autres comptes." },
      { en: "**Security Engineering, expert** (15 min): 1 → 3 → 6 → 7 → 8 → 9 → 10.", fr: "**Security Engineering, expert** (15 min) : 1 → 3 → 6 → 7 → 8 → 9 → 10." },
    ],
    cast: { en: "The cast", fr: "Les personnages" },
    castList: [
      { en: "👩 **Jane**, IAM user, `arn:aws:iam::111122223333:user/jane`", fr: "👩 **Jane**, utilisatrice IAM, `arn:aws:iam::111122223333:user/jane`" },
      { en: "👨 **Bob**, IAM user, no policy", fr: "👨 **Bob**, utilisateur IAM, aucune politique" },
      { en: "🤖 **app-role**, the application's role, session `app-session`", fr: "🤖 **app-role**, le rôle de l'application, session `app-session`" },
      { en: "🤝 **partner-reader**, a partner's role in account 444455556666", fr: "🤝 **partner-reader**, le rôle d'un partenaire dans le compte 444455556666" },
      { en: "🗄️ **bucket-x** and **bucket-y**, in our account 111122223333", fr: "🗄️ **bucket-x** et **bucket-y**, dans notre compte 111122223333" },
      { en: "🏢 office `198.51.100.0/24`, 🏠 home, 🕵️ unknown `203.0.113.77`, 🔌 VPC endpoint", fr: "🏢 bureau `198.51.100.0/24`, 🏠 domicile, 🕵️ inconnue `203.0.113.77`, 🔌 VPC endpoint" },
    ],
  };

  const SCENES = {
    slide: {
      title: { en: "Can Jane GET, PUT and LIST bucket X?", fr: "Jane peut-elle faire GET, PUT et LIST sur le bucket X ?" },
      story: { en: "Slide 22 of the course, played for real. Jane's identity policy allows Get, Put and List on bucket X, and List on bucket Y. Bucket X's policy allows her Get and List, and denies her Put. Bucket Y's policy allows her Get and List. Six requests: guess each one, then send them.", fr: "La diapo 22 du cours, jouée pour de vrai. La politique d'identité de Jane autorise Get, Put et List sur le bucket X, et List sur le bucket Y. La politique du bucket X lui autorise Get et List, et lui refuse Put. Celle du bucket Y lui autorise Get et List. Six requêtes : devinez chacune, puis envoyez." },
      point: { en: "An explicit Deny anywhere wins. Otherwise one Allow is enough, in her policy or in the bucket's. Otherwise: denied by default.", fr: "Un Deny explicite, où qu'il soit, gagne. Sinon un seul Allow suffit, dans sa politique ou dans celle du bucket. Sinon : refusé par défaut." },
      facts: [
        { en: "Bucket Y, Get: her own policy says nothing, the bucket policy names her: allowed. Within one account, one side is enough.", fr: "Bucket Y, Get : sa propre politique ne dit rien, la bucket policy la nomme : autorisé. Dans un même compte, un seul côté suffit." },
        { en: "Bucket Y, Put: nobody says yes. That is the implicit deny, the default for every request.", fr: "Bucket Y, Put : personne ne dit oui. C'est le refus implicite, le défaut de toute requête." },
        { en: "Bucket X, Put: her policy says yes, the bucket says no. The Deny wins, whatever the order of the policies.", fr: "Bucket X, Put : sa politique dit oui, le bucket dit non. Le Deny gagne, quel que soit l'ordre des politiques." },
        { en: "S3 names the policy type in its error: `with an explicit deny in a resource-based policy`, or `because no identity-based policy allows ...`.", fr: "S3 nomme le type de politique dans son erreur : `with an explicit deny in a resource-based policy`, ou `because no identity-based policy allows ...`." },
      ],
      controls: {
        xDeny: { label: { en: "Bucket X policy, statement `DenyJanePut`", fr: "Politique du bucket X, déclaration `DenyJanePut`" }, options: {
          present: { label: { en: "Present (slide 22)", fr: "Présente (diapo 22)" }, how: { en: "The bucket refuses Jane's uploads, whatever her own policy says.", fr: "Le bucket refuse les envois de Jane, quoi que dise sa propre politique." } },
          removed: { label: { en: "Removed", fr: "Retirée" }, how: { en: "The bucket says nothing about Put: Jane's own Allow is enough.", fr: "Le bucket ne dit rien sur Put : l'Allow de Jane suffit." } } } },
      },
    },
    nobody: {
      title: { en: "Nothing says yes: denied by default", fr: "Personne ne dit oui : refusé par défaut" },
      story: { en: "Bob just joined. He has no policy, and no bucket policy names him. He tries to read bucket X and to write to bucket Y. Then give him one Allow, on one side or the other.", fr: "Bob vient d'arriver. Il n'a aucune politique, et aucune bucket policy ne le nomme. Il essaie de lire le bucket X et d'écrire dans le bucket Y. Puis donnez-lui un Allow, d'un côté ou de l'autre." },
      point: { en: "No Allow, no access: every request starts denied. Within one account, one Allow is enough, in the identity policy or in the bucket policy.", fr: "Pas d'Allow, pas d'accès : toute requête part refusée. Dans un même compte, un seul Allow suffit, dans la politique d'identité ou dans la bucket policy." },
      facts: [
        { en: "Denied by default is the safe default: forgetting a permission closes a door, it never opens one.", fr: "Refusé par défaut, c'est le défaut sûr : oublier une permission ferme une porte, n'en ouvre jamais." },
        { en: "The error names one place where an Allow is missing (`because no identity-based policy allows the s3:GetObject action`), not every one.", fr: "L'erreur nomme un endroit où il manque un Allow (`because no identity-based policy allows the s3:GetObject action`), pas tous." },
        { en: "A bucket policy can name users and roles, not IAM groups: groups carry permissions, they don't sign requests.", fr: "Une bucket policy peut nommer des utilisateurs et des rôles, pas des groupes IAM : un groupe porte des permissions, il ne signe pas de requêtes." },
      ],
      controls: {
        grant: { label: { en: "Bob's access to bucket X", fr: "L'accès de Bob au bucket X" }, options: {
          nothing: { label: { en: "Nothing", fr: "Rien" }, how: { en: "No policy anywhere mentions Bob.", fr: "Aucune politique ne mentionne Bob." } },
          bucket: { label: { en: "Bucket X names Bob", fr: "Le bucket X nomme Bob" }, how: { en: "Statement `BobRead` added to the bucket policy: Get and List for Bob's user ARN.", fr: "Déclaration `BobRead` ajoutée à la bucket policy : Get et List pour l'ARN de Bob." } },
          identity: { label: { en: "Bob's own policy", fr: "La politique de Bob" }, how: { en: "An identity policy, `BobReadBucketX`, allows Get and List on bucket X.", fr: "Une politique d'identité, `BobReadBucketX`, autorise Get et List sur le bucket X." } } } },
      },
    },
    denyWins: {
      title: { en: "Explicit Deny beats everything, even AdministratorAccess", fr: "Le Deny explicite bat tout, même AdministratorAccess" },
      story: { en: "Jane is promoted: she gets `AdministratorAccess` (`\"Action\": \"*\"`, `\"Resource\": \"*\"`). Bucket X still has its `DenyJanePut` statement. Can the admin upload to bucket X now?", fr: "Jane est promue : elle reçoit `AdministratorAccess` (`\"Action\": \"*\"`, `\"Resource\": \"*\"`). Le bucket X garde sa déclaration `DenyJanePut`. L'admin peut-elle maintenant envoyer un fichier dans le bucket X ?" },
      point: { en: "One explicit Deny beats every Allow, however broad. Deny > Allow > denied by default.", fr: "Un seul Deny explicite bat tous les Allow, aussi larges soient-ils. Deny > Allow > refusé par défaut." },
      facts: [
        { en: "The order of policies and statements doesn't matter: AWS looks for a Deny in every policy that applies before it looks at the Allows.", fr: "L'ordre des politiques et des déclarations ne compte pas : AWS cherche un Deny dans toutes les politiques qui s'appliquent avant de regarder les Allow." },
        { en: "A Deny in her own policy works the same; the error then says `identity-based policy`, and gives no policy ARN when the policy is inline.", fr: "Un Deny dans sa propre politique marche pareil ; l'erreur dit alors `identity-based policy`, sans ARN de politique quand elle est inline." },
        { en: "Keep Deny for guardrails that must hold for everyone (no delete without MFA, no access from elsewhere), not to sculpt everyday permissions.", fr: "Gardez le Deny pour les garde-fous qui doivent tenir pour tous (pas de suppression sans MFA, pas d'accès d'ailleurs), pas pour sculpter les permissions du quotidien." },
      ],
      controls: {
        jane: { label: { en: "Jane's identity policy", fr: "La politique d'identité de Jane" }, options: {
          admin: { label: { en: "`AdministratorAccess`", fr: "`AdministratorAccess`" }, how: { en: "AWS managed policy: every action on every resource.", fr: "Politique gérée par AWS : toutes les actions sur toutes les ressources." } },
          janeS3: { label: { en: "`JaneS3` (slide 22)", fr: "`JaneS3` (diapo 22)" }, how: { en: "Get and Put on bucket X, List on both buckets.", fr: "Get et Put sur le bucket X, List sur les deux buckets." } } } },
        deny: { label: { en: "Where the Deny lives", fr: "Où vit le Deny" }, options: {
          bucket: { label: { en: "Bucket X policy (`DenyJanePut`)", fr: "Politique du bucket X (`DenyJanePut`)" }, how: { en: "A resource-based Deny, on Put only.", fr: "Un Deny basé sur la ressource, sur Put seulement." } },
          identity: { label: { en: "Jane's own inline policy", fr: "La politique inline de Jane" }, how: { en: "`NoWritesToBucketX` denies Put and Delete on bucket X; the bucket policy keeps only its Allow.", fr: "`NoWritesToBucketX` refuse Put et Delete sur le bucket X ; la bucket policy ne garde que son Allow." } } } },
      },
    },
    wildcards: {
      title: { en: "Wildcards and ARNs: a bucket is not its objects", fr: "Jokers et ARN : un bucket n'est pas ses objets" },
      story: { en: "The app's role gets the policy of slide 9, squeezed into one statement: `s3:*Object` and `s3:ListBucket` on `arn:aws:s3:::bucket-x/*`. Which calls work? Then fix the resource, then try `s3:Get*`.", fr: "Le rôle de l'appli reçoit la politique de la diapo 9, tassée en une seule déclaration : `s3:*Object` et `s3:ListBucket` sur `arn:aws:s3:::bucket-x/*`. Quels appels marchent ? Puis corrigez la ressource, puis essayez `s3:Get*`." },
      point: { en: "An Allow counts only if the action AND the resource match. `bucket-x/*` covers the objects, not the bucket: `ListBucket` needs `arn:aws:s3:::bucket-x`.", fr: "Un Allow ne compte que si l'action ET la ressource correspondent. `bucket-x/*` couvre les objets, pas le bucket : `ListBucket` a besoin de `arn:aws:s3:::bucket-x`." },
      facts: [
        { en: "`*` matches any run of characters (slashes included), `?` exactly one. `s3:*Object` covers GetObject, PutObject, DeleteObject and more.", fr: "`*` remplace n'importe quelle suite de caractères (barres obliques comprises), `?` exactement un. `s3:*Object` couvre GetObject, PutObject, DeleteObject et d'autres." },
        { en: "Action names are not case sensitive (`S3:getobject` works); resource ARNs are (`Bucket-X` is another bucket).", fr: "Les noms d'actions ne sont pas sensibles à la casse (`S3:getobject` marche) ; les ARN de ressources le sont (`Bucket-X` est un autre bucket)." },
        { en: "Slide 9 writes two statements for that reason: `ListBucket` on the bucket, `s3:*Object` on `bucket/*`.", fr: "La diapo 9 écrit deux déclarations pour cette raison : `ListBucket` sur le bucket, `s3:*Object` sur `bucket/*`." },
        { en: "Wildcards widen silently: `s3:*Object` also allows `DeleteObject`. List the actions you need.", fr: "Les jokers élargissent en silence : `s3:*Object` autorise aussi `DeleteObject`. Listez les actions utiles." },
      ],
      controls: {
        resource: { label: { en: "`Resource`", fr: "`Resource`" }, options: {
          objects: { label: { en: "`bucket-x/*` only", fr: "`bucket-x/*` seulement" }, how: { en: "The objects of bucket X, not the bucket itself.", fr: "Les objets du bucket X, pas le bucket lui-même." } },
          both: { label: { en: "`bucket-x` and `bucket-x/*`", fr: "`bucket-x` et `bucket-x/*`" }, how: { en: "The bucket (for ListBucket) and its objects.", fr: "Le bucket (pour ListBucket) et ses objets." } } } },
        action: { label: { en: "`Action` (next to `s3:ListBucket`)", fr: "`Action` (à côté de `s3:ListBucket`)" }, options: {
          starObject: { label: { en: "`s3:*Object`", fr: "`s3:*Object`" }, how: { en: "Every S3 action whose name ends with Object.", fr: "Toute action S3 dont le nom finit par Object." } },
          getStar: { label: { en: "`s3:Get*`", fr: "`s3:Get*`" }, how: { en: "Every S3 action whose name starts with Get.", fr: "Toute action S3 dont le nom commence par Get." } } } },
      },
    },
    compose: {
      title: { en: "Your turn: compose a request", fr: "À vous : composez une requête" },
      story: { en: "Who, what, on which bucket, from where. The policies are those of slide 22, plus Bob (no policy) and the app's role (`s3:Get*` and `s3:ListBucket` on `bucket-*`). Let the room choose, guess, then send.", fr: "Qui, quoi, sur quel bucket, d'où. Les politiques sont celles de la diapo 22, plus Bob (aucune politique) et le rôle de l'appli (`s3:Get*` et `s3:ListBucket` sur `bucket-*`). Laissez la salle choisir, deviner, puis envoyez." },
      point: { en: "The same three rules for every request: a Deny anywhere wins; otherwise one Allow that counts; otherwise denied by default.", fr: "Les trois mêmes règles pour chaque requête : un Deny où que ce soit gagne ; sinon un Allow qui compte ; sinon refusé par défaut." },
      facts: [
        { en: "From where changes nothing here: no policy has a condition on `aws:SourceIp`. Scene 7 adds one (expert level).", fr: "L'origine ne change rien ici : aucune politique n'a de condition sur `aws:SourceIp`. La scène 7 en ajoute une (niveau expert)." },
        { en: "The role's policy has a wildcard in the resource: `arn:aws:s3:::bucket-*` matches bucket X and bucket Y.", fr: "La politique du rôle a un joker dans la ressource : `arn:aws:s3:::bucket-*` couvre le bucket X et le bucket Y." },
        { en: "To ask AWS the same question without calling S3, use the IAM policy simulator: it answers `allowed`, `explicitDeny` or `implicitDeny`.", fr: "Pour poser la même question à AWS sans appeler S3, utilisez le simulateur de politiques IAM : il répond `allowed`, `explicitDeny` ou `implicitDeny`." },
      ],
      controls: {
        who: { label: { en: "Who", fr: "Qui" }, options: {
          jane: { label: { en: "👩 Jane", fr: "👩 Jane" }, how: { en: "IAM user, identity policy `JaneS3`, named in both bucket policies.", fr: "Utilisatrice IAM, politique d'identité `JaneS3`, nommée dans les deux bucket policies." } },
          bob: { label: { en: "👨 Bob", fr: "👨 Bob" }, how: { en: "IAM user, no policy at all.", fr: "Utilisateur IAM, aucune politique." } },
          app: { label: { en: "🤖 app-role", fr: "🤖 app-role" }, how: { en: "Role session, identity policy `AppRead`.", fr: "Session de rôle, politique d'identité `AppRead`." } } } },
        action: { label: { en: "What", fr: "Quoi" }, options: {
          put: { label: { en: "`s3:PutObject`", fr: "`s3:PutObject`" }, how: { en: "Upload `report.csv`.", fr: "Envoyer `report.csv`." } },
          get: { label: { en: "`s3:GetObject`", fr: "`s3:GetObject`" }, how: { en: "Download `report.csv`.", fr: "Télécharger `report.csv`." } },
          list: { label: { en: "`s3:ListBucket`", fr: "`s3:ListBucket`" }, how: { en: "List the bucket (`list-objects-v2`).", fr: "Lister le bucket (`list-objects-v2`)." } },
          del: { label: { en: "`s3:DeleteObject`", fr: "`s3:DeleteObject`" }, how: { en: "Delete `report.csv`.", fr: "Supprimer `report.csv`." } } } },
        bucket: { label: { en: "On what", fr: "Sur quoi" }, options: {
          'bucket-x': { label: { en: "bucket X", fr: "bucket X" }, how: { en: "Its policy: Jane may read and list; `DenyJanePut`.", fr: "Sa politique : Jane peut lire et lister ; `DenyJanePut`." } },
          'bucket-y': { label: { en: "bucket Y", fr: "bucket Y" }, how: { en: "Its policy: Jane may read and list.", fr: "Sa politique : Jane peut lire et lister." } } } },
        from: { label: { en: "From where", fr: "D'où" }, options: {
          office: { label: { en: "🏢 Office", fr: "🏢 Bureau" }, how: { en: "198.51.100.24, in the company range 198.51.100.0/24.", fr: "198.51.100.24, dans la plage de l'entreprise 198.51.100.0/24." } },
          home: { label: { en: "🏠 Home", fr: "🏠 Domicile" }, how: { en: "192.0.2.44, remote work.", fr: "192.0.2.44, télétravail." } },
          unknown: { label: { en: "🕵️ Unknown", fr: "🕵️ Inconnue" }, how: { en: "203.0.113.77, an address nobody knows.", fr: "203.0.113.77, une adresse que personne ne connaît." } } } },
      },
    },
    mfa: {
      title: { en: "No delete without MFA: `Bool` or `BoolIfExists`?", fr: "Pas de suppression sans MFA : `Bool` ou `BoolIfExists` ?" },
      story: { en: "After an incident, the team adds a guard to bucket X: deny deletes when `aws:MultiFactorAuthPresent` is false. Three callers try to delete `report.csv`: Jane in the console with MFA, Jane's access key used from an unknown address, and the app's role. Which operator stops the leaked key?", fr: "Après un incident, l'équipe ajoute un garde-fou au bucket X : refuser les suppressions quand `aws:MultiFactorAuthPresent` vaut false. Trois appelants essaient de supprimer `report.csv` : Jane dans la console avec MFA, la clé d'accès de Jane utilisée depuis une adresse inconnue, et le rôle de l'appli. Quel opérateur arrête la clé fuitée ?" },
      point: { en: "With long-term access keys, `aws:MultiFactorAuthPresent` is absent, not false. `Bool` then doesn't match and the key walks through; `BoolIfExists` counts an absent key as a match and denies it.", fr: "Avec des clés d'accès longue durée, `aws:MultiFactorAuthPresent` est absente, pas false. `Bool` ne correspond alors pas et la clé passe ; `BoolIfExists` compte une clé absente comme une correspondance et la refuse." },
      facts: [
        { en: "Three states: `true` (temporary credentials with MFA), `false` (temporary credentials without MFA), absent (an IAM user's access keys).", fr: "Trois états : `true` (identifiants temporaires avec MFA), `false` (identifiants temporaires sans MFA), absente (clés d'accès d'un utilisateur IAM)." },
        { en: "AWS documents `Deny` + `Bool` + `false` as *not recommended* and recommends `BoolIfExists`.", fr: "AWS documente `Deny` + `Bool` + `false` comme *non recommandé* et recommande `BoolIfExists`." },
        { en: "Federated and IAM Identity Center sessions carry no MFA key either: `BoolIfExists` denies them too. Plan exceptions (`aws:PrincipalArn`) and test first.", fr: "Les sessions fédérées et IAM Identity Center n'ont pas non plus la clé MFA : `BoolIfExists` les refuse aussi. Prévoyez des exceptions (`aws:PrincipalArn`) et testez d'abord." },
        { en: "Deny `s3:PutBucketPolicy` and lifecycle changes too, or the key just removes the guard. S3 MFA Delete (versioned buckets, root user) is another layer.", fr: "Refusez aussi `s3:PutBucketPolicy` et les changements de cycle de vie, sinon la clé retire simplement le garde-fou. S3 MFA Delete (buckets versionnés, utilisateur root) est une autre couche." },
      ],
      controls: {
        op: { label: { en: "Operator in `DenyDeleteWithoutMfa`", fr: "Opérateur dans `DenyDeleteWithoutMfa`" }, options: {
          Bool: { label: { en: "`Bool`", fr: "`Bool`" }, how: { en: "Matches only when the key is present and false.", fr: "Correspond seulement si la clé est présente et vaut false." } },
          BoolIfExists: { label: { en: "`BoolIfExists`", fr: "`BoolIfExists`" }, how: { en: "Matches when the key is false or absent.", fr: "Correspond si la clé vaut false ou est absente." } } } },
      },
    },
    sourceIp: {
      title: { en: "Deletes only from the office: `NotIpAddress`", fr: "Supprimer seulement depuis le bureau : `NotIpAddress`" },
      story: { en: "Another guard on bucket X: deny deletes from any address outside the office range `198.51.100.0/24`. Jane deletes from the office; her key is used from 203.0.113.77; the app deletes from an EC2 instance, through a VPC endpoint.", fr: "Un autre garde-fou sur le bucket X : refuser les suppressions depuis toute adresse hors de la plage du bureau `198.51.100.0/24`. Jane supprime depuis le bureau ; sa clé est utilisée depuis 203.0.113.77 ; l'appli supprime depuis une instance EC2, par un VPC endpoint." },
      point: { en: "A Deny with `NotIpAddress` stops a stolen key used elsewhere. But a call through a VPC endpoint carries no `aws:SourceIp`: the negated condition is true and the Deny hits the app too, unless you except `aws:SourceVpce`.", fr: "Un Deny avec `NotIpAddress` arrête une clé volée utilisée ailleurs. Mais un appel par un VPC endpoint ne porte pas `aws:SourceIp` : la condition négative est vraie et le Deny frappe aussi l'appli, sauf si vous exceptez `aws:SourceVpce`." },
      facts: [
        { en: "`aws:SourceIp` is absent when the request goes through a VPC endpoint; `aws:SourceVpce` is present only then.", fr: "`aws:SourceIp` est absente quand la requête passe par un VPC endpoint ; `aws:SourceVpce` n'est présente que dans ce cas." },
        { en: "When a service calls S3 for you (CloudFormation, Athena...), S3 sees the service, not your address: AWS advises against `aws:SourceIp` for those calls, or excluding them with `aws:PrincipalIsAWSService`.", fr: "Quand un service appelle S3 pour vous (CloudFormation, Athena...), S3 voit le service, pas votre adresse : AWS déconseille `aws:SourceIp` pour ces appels, ou de les exclure avec `aws:PrincipalIsAWSService`." },
        { en: "Two keys in one condition block: both must match for the Deny to apply.", fr: "Deux clés dans un même bloc de condition : les deux doivent correspondre pour que le Deny s'applique." },
        { en: "Remote work changes the ranges, and an attacker already inside the office passes: the address is one layer, not the only one.", fr: "Le télétravail change les plages, et un attaquant déjà dans le bureau passe : l'adresse est une couche, pas la seule." },
      ],
      controls: {
        vpce: { label: { en: "Exception for the VPC endpoint", fr: "Exception pour le VPC endpoint" }, options: {
          none: { label: { en: "None", fr: "Aucune" }, how: { en: "Only `NotIpAddress` on `aws:SourceIp`.", fr: "Seulement `NotIpAddress` sur `aws:SourceIp`." } },
          exception: { label: { en: "`StringNotEquals` on `aws:SourceVpce`", fr: "`StringNotEquals` sur `aws:SourceVpce`" }, how: { en: "Deny only if the call comes from outside the office AND not through `vpce-0a1b2c3d4e5f67890`.", fr: "Refuser seulement si l'appel vient d'hors du bureau ET pas par `vpce-0a1b2c3d4e5f67890`." } } } },
      },
    },
    boundary: {
      title: { en: "Boundary and session policy: a ceiling, not a key", fr: "Boundary et politique de session : un plafond, pas une clé" },
      story: { en: "The app's role has `s3:*` on everything, under a permissions boundary that allows only `GetObject` and `ListBucket`. Bucket Y's policy grants it `PutObject`. Does it matter whether the bucket names the role, or the role session? And what if the job assumes the role with a session policy?", fr: "Le rôle de l'appli a `s3:*` sur tout, sous une permissions boundary qui n'autorise que `GetObject` et `ListBucket`. La politique du bucket Y lui accorde `PutObject`. Est-ce différent si le bucket nomme le rôle, ou la session du rôle ? Et si le job assume le rôle avec une politique de session ?" },
      point: { en: "A boundary and a session policy only limit, they never grant. A bucket policy that names the role ARN stays under the ceiling; one that names the role session ARN grants that session directly.", fr: "Une boundary et une politique de session ne font que limiter, elles n'accordent jamais. Une bucket policy qui nomme l'ARN du rôle reste sous le plafond ; une qui nomme l'ARN de la session accorde directement à cette session." },
      facts: [
        { en: "Effective permissions = identity policy ∩ boundary (∩ session policy), unless a resource-based policy grants the user or the session directly.", fr: "Permissions effectives = politique d'identité ∩ boundary (∩ politique de session), sauf si une politique de ressource accorde directement à l'utilisateur ou à la session." },
        { en: "Same for an IAM user: a bucket policy that names her user ARN is not limited by her boundary.", fr: "Pareil pour un utilisateur IAM : une bucket policy qui nomme son ARN n'est pas limitée par sa boundary." },
        { en: "The error says `because no permissions boundary allows the s3:PutObject action`, or `because no session policy allows ...`.", fr: "L'erreur dit `because no permissions boundary allows the s3:PutObject action`, ou `because no session policy allows ...`." },
        { en: "AWS recommends naming the role, not role sessions, in resource policies: session names are chosen when the role is assumed.", fr: "AWS recommande de nommer le rôle, pas les sessions, dans les politiques de ressource : le nom de session est choisi au moment d'assumer le rôle." },
      ],
      controls: {
        grantTo: { label: { en: "Bucket Y's `AppWritesReports` names", fr: "`AppWritesReports` du bucket Y nomme" }, options: {
          role: { label: { en: "The role ARN", fr: "L'ARN du rôle" }, how: { en: "`arn:aws:iam::111122223333:role/app-role`: capped by the boundary.", fr: "`arn:aws:iam::111122223333:role/app-role` : plafonné par la boundary." } },
          session: { label: { en: "The role session ARN", fr: "L'ARN de la session" }, how: { en: "`arn:aws:sts::111122223333:assumed-role/app-role/app-session`: granted to the session directly.", fr: "`arn:aws:sts::111122223333:assumed-role/app-role/app-session` : accordé directement à la session." } },
          none: { label: { en: "Nobody (no bucket policy)", fr: "Personne (pas de bucket policy)" }, how: { en: "Bucket Y has no policy.", fr: "Le bucket Y n'a pas de politique." } } } },
        session: { label: { en: "Session policy passed to `AssumeRole`", fr: "Politique de session passée à `AssumeRole`" }, options: {
          none: { label: { en: "None", fr: "Aucune" }, how: { en: "The session gets the role's permissions, under the boundary.", fr: "La session reçoit les permissions du rôle, sous la boundary." } },
          getOnly: { label: { en: "`GetObject` on bucket X only", fr: "`GetObject` sur le bucket X seulement" }, how: { en: "The session can do at most what both the role and this policy allow.", fr: "La session peut au plus ce que le rôle et cette politique autorisent tous deux." } } } },
      },
    },
    crossAccount: {
      title: { en: "Cross-account: both sides must say yes", fr: "Entre deux comptes : les deux côtés doivent dire oui" },
      story: { en: "A partner's role, `partner-reader` in account 444455556666, reads reports from bucket X in our account 111122223333. Their policy allows Get and List on bucket X; our bucket policy allows Get. Within one account, one yes was enough (Jane on bucket Y). Across accounts?", fr: "Le rôle d'un partenaire, `partner-reader` dans le compte 444455556666, lit des rapports dans le bucket X de notre compte 111122223333. Leur politique autorise Get et List sur le bucket X ; notre bucket policy autorise Get. Dans un même compte, un seul oui suffisait (Jane sur le bucket Y). Entre deux comptes ?" },
      point: { en: "Across accounts, AWS evaluates twice: the caller's account must allow (identity policy) and the bucket's account must allow (bucket policy). One yes is no longer enough.", fr: "Entre deux comptes, AWS évalue deux fois : le compte de l'appelant doit autoriser (politique d'identité) et le compte du bucket aussi (bucket policy). Un seul oui ne suffit plus." },
      facts: [
        { en: "The partner's List is denied: their side says yes, ours says nothing.", fr: "Le List du partenaire est refusé : leur côté dit oui, le nôtre ne dit rien." },
        { en: "Outside the same organization, S3 answers a bare `Access Denied`: no hint of which side said no.", fr: "Hors de la même organisation, S3 répond un simple `Access Denied` : aucun indice sur le côté qui a dit non." },
        { en: "Naming their account (`arn:aws:iam::444455556666:root`) instead of the role delegates to their administrators: any principal they allow gets in.", fr: "Nommer leur compte (`arn:aws:iam::444455556666:root`) au lieu du rôle délègue à leurs administrateurs : tout principal qu'ils autorisent entre." },
        { en: "IAM Access Analyzer lists the resources shared outside your account or organization.", fr: "IAM Access Analyzer liste les ressources partagées hors de votre compte ou de votre organisation." },
      ],
      controls: {
        bucket: { label: { en: "Bucket X policy (account 111122223333)", fr: "Politique du bucket X (compte 111122223333)" }, options: {
          grants: { label: { en: "Grants `GetObject` to `partner-reader`", fr: "Accorde `GetObject` à `partner-reader`" }, how: { en: "Statement `PartnerReadsReports`, principal = the partner's role ARN.", fr: "Déclaration `PartnerReadsReports`, principal = l'ARN du rôle du partenaire." } },
          silent: { label: { en: "Says nothing about the partner", fr: "Ne dit rien du partenaire" }, how: { en: "Only Jane's statement.", fr: "Seulement la déclaration de Jane." } } } },
        identity: { label: { en: "Partner's identity policy (account 444455556666)", fr: "Politique d'identité du partenaire (compte 444455556666)" }, options: {
          allows: { label: { en: "Allows Get and List on bucket X", fr: "Autorise Get et List sur le bucket X" }, how: { en: "`ReadCompanyBucket`, attached to `partner-reader` by the partner.", fr: "`ReadCompanyBucket`, attachée à `partner-reader` par le partenaire." } },
          silent: { label: { en: "None", fr: "Aucune" }, how: { en: "The partner never granted its own role anything.", fr: "Le partenaire n'a rien accordé à son propre rôle." } } } },
      },
    },
    org: {
      title: { en: "Organization guardrails: SCP or RCP?", fr: "Garde-fous de l'organisation : SCP ou RCP ?" },
      story: { en: "Our account is a member of an organization. A service control policy (SCP) forbids S3 deletes. Jane tries to delete; the partner, outside the organization, reads bucket X; Bob, who has no policy, reads too. Then add a resource control policy (RCP) that keeps bucket X for the organization's identities.", fr: "Notre compte est membre d'une organisation. Une politique de contrôle des services (SCP) interdit les suppressions S3. Jane essaie de supprimer ; le partenaire, hors de l'organisation, lit le bucket X ; Bob, qui n'a aucune politique, lit aussi. Puis ajoutez une politique de contrôle des ressources (RCP) qui réserve le bucket X aux identités de l'organisation." },
      point: { en: "SCPs and RCPs never grant, they only cap. An SCP caps our identities, whatever the bucket; an RCP caps our resources, whoever the caller, outsiders included.", fr: "Les SCP et les RCP n'accordent jamais, elles plafonnent. Une SCP plafonne nos identités, quel que soit le bucket ; une RCP plafonne nos ressources, quel que soit l'appelant, étrangers compris." },
      facts: [
        { en: "SCPs don't affect principals of accounts outside the organization: the partner reads despite the SCP.", fr: "Les SCP n'affectent pas les principaux des comptes hors de l'organisation : le partenaire lit malgré la SCP." },
        { en: "`FullAWSAccess` (SCP) and `RCPFullAWSAccess` (RCP) are attached by default, so the guardrails pass through. Bob still gets nothing: the SCP allows, nobody grants.", fr: "`FullAWSAccess` (SCP) et `RCPFullAWSAccess` (RCP) sont attachées par défaut, les garde-fous laissent donc passer. Bob n'obtient toujours rien : la SCP autorise, personne n'accorde." },
        { en: "SCPs and RCPs don't apply to the management account, nor to service-linked roles.", fr: "Les SCP et les RCP ne s'appliquent ni au compte de gestion, ni aux rôles liés à un service." },
        { en: "RCPs cover a list of services, S3 included; an RCP you write can only Deny, with `\"Principal\": \"*\"`.", fr: "Les RCP couvrent une liste de services, S3 compris ; une RCP que vous écrivez ne peut que refuser, avec `\"Principal\": \"*\"`." },
      ],
      controls: {
        guard: { label: { en: "Guardrails", fr: "Garde-fous" }, options: {
          scp: { label: { en: "SCP `NoS3Deletes`", fr: "SCP `NoS3Deletes`" }, how: { en: "Denies `s3:DeleteObject` and `s3:DeleteBucket` to every identity of the account.", fr: "Refuse `s3:DeleteObject` et `s3:DeleteBucket` à toutes les identités du compte." } },
          rcp: { label: { en: "SCP + RCP `OnlyOurOrganization`", fr: "SCP + RCP `OnlyOurOrganization`" }, how: { en: "The RCP denies `s3:*` on our resources to principals outside `o-exampleorgid`.", fr: "La RCP refuse `s3:*` sur nos ressources aux principaux hors de `o-exampleorgid`." } },
          none: { label: { en: "Default policies only", fr: "Politiques par défaut seulement" }, how: { en: "`FullAWSAccess` and `RCPFullAWSAccess`: they let everything through.", fr: "`FullAWSAccess` et `RCPFullAWSAccess` : elles laissent tout passer." } } } },
      },
    },
  };

  const I18N = { L, tr, esc, md, UI, WHO, WHO_KIND, PLACES, CREDS, KINDS, GATES, GATE_STATE, PRINCIPAL_KIND, CODES, BY, MENU, SCENES };

  if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
  else global.I18N = I18N;
})(typeof window !== 'undefined' ? window : globalThis);
