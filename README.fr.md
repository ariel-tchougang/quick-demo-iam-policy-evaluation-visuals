# Autorisé ou refusé ? L'évaluation des politiques IAM, porte par porte

🇬🇧 [English version](README.md)

**En ligne :** <https://ariel-tchougang.github.io/quick-demo-iam-policy-evaluation-visuals/?lang=fr> (GitHub Pages, la même page ; une copie locale marche aussi hors ligne).

**Budget :** 5 minutes pour le parcours Security Essentials (8 au plus), 2 à 4 minutes par scène.
**Le message :** *toute requête vers AWS part refusée. Un Deny explicite, où qu'il soit, gagne ;
sinon un seul Allow qui compte suffit ; sinon elle reste refusée par défaut. Deny > Allow > refusé
par défaut.*

Jane, Bob, le rôle de l'application et le rôle d'un partenaire envoient des requêtes à Amazon S3 :
`GetObject`, `PutObject`, `ListBucket`, `DeleteObject`, sur le bucket X ou le bucket Y, depuis le
bureau, depuis le domicile ou depuis une adresse inconnue. Chaque requête franchit des portes : la
politique d'identité de l'appelant, la bucket policy et, au niveau expert, la SCP et la RCP de
l'organisation, une permissions boundary, une politique de session, un second compte. Chaque porte
s'allume en **vert** (un Allow correspond), en **rouge** (un Deny correspond) ou en **gris**
(personne ne dit oui). La page montre le vrai JSON des politiques avec la déclaration qui
correspond en surbrillance, l'appel AWS CLI, et le message d'erreur au format documenté par AWS.
La scène 1 est la diapo 22 du module 3 de Security Essentials : *« Can Jane GET, PUT, and LIST
bucket X? »*. La salle devine, puis les requêtes partent.

Pas de compte AWS, pas de réseau, rien à installer : une page statique qui s'ouvre d'un
double-clic, hors ligne.

> [!WARNING]
> Ceci est une animation, pas un client AWS. Les décisions sont calculées par un petit moteur qui
> suit la logique d'évaluation de la documentation IAM (testée dans `tests/`, un test par
> comportement documenté), avec les simplifications listées dans [Quelle fidélité ?](#quelle-fidélité-).
> Comptes, ARN, adresses IP et clés d'accès sont des exemples de documentation.

| Scène 1 : la diapo 22, Jane sur les buckets X et Y | Scène 3 : le Deny explicite bat AdministratorAccess |
|---|---|
| ![Le PUT de Jane sur le bucket X : porte d'identité verte, bucket policy rouge, refusé par un Deny explicite](docs/fr/02-slide.png) | ![AdministratorAccess autorise tout, le DenyJanePut du bucket gagne quand même](docs/fr/04-denyWins.png) |
| **Scène 6 : `Bool` ou `BoolIfExists` ?** | **Scène 10 : SCP et RCP** |
| ![Avec BoolIfExists, la clé d'accès sans MFA est refusée](docs/fr/08-mfa-ifexists.png) | ![La RCP refuse le partenaire, hors de l'organisation, sur notre bucket](docs/fr/14-org-rcp.png) |

Mode nuit, scène 9 (entre deux comptes, les deux côtés doivent dire oui) :

![Scène 9 en mode nuit](docs/fr/12-crossAccount-dark.png)

**Public :** AWS Security Essentials (module 3, diapos 8 à 10 et 22, avant le Lab 1 : les scènes
de base 1 à 5), AWS Technical Essentials et Developing on AWS (politiques IAM, puis le
multi-compte si on vous le demande), Security Engineering on AWS (le niveau expert : conditions,
permissions boundaries, politiques de session, multi-compte, SCP et RCP). Prérequis : « une
politique IAM est un document JSON avec `Effect`, `Action`, `Resource` ».

## Lancer la page

Double-cliquez sur `index.html` (Chrome, Edge ou Firefox), ou servez le dossier depuis n'importe
quel hébergement statique.

| Adresse | Ouvre |
|---|---|
| `index.html#menu` | Le menu : les 5 scènes de base, le niveau expert (masqué tant que vous ne l'affichez pas), la règle, les parcours suggérés, les personnages |
| `index.html#slide` (`nobody`, `denyWins`, `wildcards`, `compose`, puis expert `mfa`, `sourceIp`, `boundary`, `crossAccount`, `org`) | Cette scène (une scène experte active aussi le niveau expert) |
| `?expert=1` ou `?expert=0` | Affiche ou masque le niveau expert (sinon, mémorisé) |
| `?set=op:BoolIfExists` | La scène avec ces réglages (`<réglage>:<valeur>`, séparés par des virgules : `?set=who:bob,action:get`) |
| `?sel=x-put` | Sélectionne cette requête (portes, trace, politiques, appel CLI) |
| `?lang=fr` ou `?lang=en` | Force la langue (sinon, mémorisée, puis celle du navigateur) |
| `?theme=dark` ou `?theme=light` | Force le thème (sinon, mémorisé, puis celui du système) |
| `?run=1` | Requêtes déjà envoyées, résultats affichés (pour les captures) |
| `?auto=1` | Écran d'attente : chaque scène dans son état par défaut, puis avec son premier réglage changé, en boucle |

Clavier : `←` `→` scènes, `1` à `9` aller à une scène, `0` scène 10, `Entrée` envoie les requêtes,
`R` réinitialise la scène, `E` affiche ou masque le niveau expert, `Origine` le menu. Changer un
réglage masque les résultats jusqu'au prochain envoi : le temps pour la salle de deviner. Cliquez
sur une requête (ou `Entrée` sur sa ligne) pour la rejouer à travers les portes et voir sa trace,
les déclarations qui ont correspondu et l'appel réel.

## La veille

1. Ouvrez la page sur la machine de projection, choisissez la langue et le thème (mode jour pour
   une salle claire), vérifiez le zoom : la mise en page tient à 1280 px et à 110-125 %.
2. Vérifiez les emojis (👩 👨 🤖 🤝 🛂 📜 🧱 🎟️ 🏛️ ; Windows 10 les a tous, un carré vide signale
   un glyphe manquant).
3. Décidez du niveau expert : masqué pour Security Essentials (`E` ou le bouton 🎓 l'affiche si
   une question arrive), affiché pour Security Engineering.
4. Jouez votre parcours une fois. `R` remet une scène dans son état par défaut.
5. Copiez le dossier sur une clé USB, avec `fallback/` (le menu, les 10 scènes et 3 variantes, EN
   et FR).

## Les personnages

| À l'écran | Dans AWS |
|---|---|
| 👩 Jane | Utilisatrice IAM `arn:aws:iam::111122223333:user/jane`, politique d'identité `JaneS3` (diapo 22) |
| 👨 Bob | Utilisateur IAM, aucune politique |
| 🤖 app-role | Le rôle IAM de l'application ; les requêtes viennent de sa session `app-session` |
| 🤝 partner-reader | Le rôle d'un partenaire, dans un autre compte (444455556666) |
| 🗄️ bucket-x, bucket-y | Deux buckets S3 de notre compte 111122223333, chacun avec sa bucket policy |
| 🏢 bureau, 🏠 domicile, 🕵️ inconnue, 🔌 VPC endpoint | D'où vient la requête : `198.51.100.24` (plage du bureau `198.51.100.0/24`), `192.0.2.44`, `203.0.113.77`, `vpce-0a1b2c3d4e5f67890` |
| 👤 politique d'identité, 📜 bucket policy | Les deux portes de base |
| 🏛️ SCP / RCP, 🧱 boundary, 🎟️ politique de session | Les portes expertes : garde-fous de l'organisation, permissions boundary, politique de session |
| Porte verte / rouge / grise | Un Allow correspond / un Deny correspond / personne ne dit oui (en pointillés : la porte ne s'applique pas) |
| ✅ ⛔ 🔒 | Autorisé / Deny explicite / refusé par défaut |

## Les 10 scènes

Chaque scène s'ouvre dans son état par défaut : appuyez d'abord sur `Entrée`, puis suivez le
chemin de clics. Les scènes 6 à 10 forment le niveau expert.

| # | Scène | Min | Chemin de clics depuis l'état par défaut | Ce qu'il faut dire |
|---|---|---|---|---|
| 1 ⭐ | Jane peut-elle faire GET, PUT et LIST sur le bucket X ? | 3 | Demandez à la salle pour chacune des 6 lignes, `Entrée` → cliquez les lignes `PutObject` → *Retirée* → `Entrée` | « Sa politique autorise PUT sur X, le bucket le refuse : le Deny gagne. PUT sur Y : personne ne dit oui, refusé par défaut. GET sur Y : le bucket seul suffit. » |
| 2 | Personne ne dit oui : refusé par défaut | 2 | `Entrée` → *Le bucket X nomme Bob* → `Entrée` → *La politique de Bob* → `Entrée` | « Bob n'a aucune politique : tout est refusé. Un seul Allow suffit, dans le bucket ou dans sa politique, dans un même compte. » |
| 3 ⭐ | Le Deny explicite bat tout, même AdministratorAccess | 2 | `Entrée` → *La politique inline de Jane* → `Entrée` | « `*` sur `*` et quand même refusé. Le Deny peut vivre dans le bucket ou dans sa propre politique : même résultat, le message d'erreur dit lequel. » |
| 4 | Jokers et ARN : un bucket n'est pas ses objets | 3 | `Entrée` → *`bucket-x` et `bucket-x/*`* → `Entrée` → *`s3:Get*`* → `Entrée` | « `ListBucket` agit sur le bucket, `GetObject` sur les objets : deux ARN. Et `s3:*Object` autorise aussi `DeleteObject`. » |
| 5 | À vous : composez une requête | 3 | La salle choisit qui, quoi, quel bucket, d'où ; elle devine ; `Entrée` | « Les trois mêmes règles, à chaque fois. » Essayez Bob, puis le `DeleteObject` de Jane, puis l'appli sur le bucket Y. |
| 6 ⭐ | Pas de suppression sans MFA : `Bool` ou `BoolIfExists` ? | 4 | `Entrée` → cliquez la ligne de la clé d'accès → *`BoolIfExists`* → `Entrée` | « Avec une clé d'accès longue durée, `aws:MultiFactorAuthPresent` est absente, pas false : `Bool` ne correspond pas et la clé volée supprime. `BoolIfExists` compte l'absence comme une correspondance. » |
| 7 | Supprimer seulement depuis le bureau : `NotIpAddress` | 3 | `Entrée` → cliquez la ligne du VPC endpoint → *`StringNotEquals` sur `aws:SourceVpce`* → `Entrée` | « Par un VPC endpoint, il n'y a pas d'`aws:SourceIp` : la condition négative est vraie, le Deny frappe votre propre appli. » |
| 8 ⭐ | Boundary et politique de session : un plafond, pas une clé | 4 | `Entrée` → *L'ARN de la session* → `Entrée` → *`GetObject` sur le bucket X seulement* → `Entrée` | « Une boundary ne fait que limiter. Une bucket policy qui nomme le rôle reste sous le plafond ; qui nomme la session accorde directement à cette session, même au-delà de la politique de session. » |
| 9 | Entre deux comptes : les deux côtés doivent dire oui | 3 | `Entrée` → *Ne dit rien du partenaire* → `Entrée` → de nouveau *Accorde `GetObject`*, politique du partenaire *Aucune* → `Entrée` | « Dans un même compte, un seul oui suffisait (Jane sur Y). Entre deux comptes, leur côté et le nôtre doivent tous deux dire oui. » |
| 10 | Garde-fous de l'organisation : SCP ou RCP ? | 4 | `Entrée` → *SCP + RCP `OnlyOurOrganization`* → `Entrée` → *Politiques par défaut seulement* → `Entrée` | « Les SCP et les RCP n'accordent jamais. La SCP plafonne nos identités, pas le partenaire ; la RCP plafonne notre bucket, quel que soit l'appelant. » |

## Parcours suggérés

- **Security Essentials, module 3** (5 min, diapo 22) : 1 → 3. Avec 8 min : 1 → 2 → 3 → 5.
- **Technical Essentials, Developing on AWS** (10 min) : 1 → 3 → 4 → 5, puis 9 si quelqu'un
  demande ce qui se passe avec d'autres comptes.
- **Security Engineering, expert** (15 min) : 1 → 3 → 6 → 7 → 8 → 9 → 10.

Security Essentials, minute par minute (5 min, sur la diapo 22) :

1. **0:00 Scène 1.** Montrez les deux politiques (le tableau de la diapo est à l'écran). Demandez
   pour chaque ligne : autorisé ou refusé, et qui le dit ? `Entrée`.
2. **1:00** Cliquez le `PutObject` de Jane sur le bucket X : la porte d'identité est verte, celle
   du bucket rouge. La trace et l'erreur disent *explicit deny in a resource-based policy*.
   Cliquez `PutObject` sur Y : tout est gris, *refusé par défaut*. Cliquez `GetObject` sur Y :
   seul le bucket dit oui, et cela suffit.
3. **2:30** Passez `DenyJanePut` à *Retirée*, `Entrée` : le PUT sur X est autorisé par sa propre
   politique.
4. **3:00 Scène 3.** « Jane est promue : AdministratorAccess. Peut-elle déposer maintenant ? »
   Demandez, `Entrée` : toujours refusé. Déplacez le Deny dans sa politique inline : même
   résultat, autre message.
5. **4:30** Dites le message : Deny > Allow > refusé par défaut.

Ordre de coupe si le temps manque : la scène 3 (dites à voix haute « même AdministratorAccess perd
contre un Deny »), puis le passage à *Retirée* de la scène 1.

## Plan B

Les dossiers `fallback/en/` et `fallback/fr/` contiennent le menu (niveau expert affiché), les 10
scènes dans leur état par défaut et 3 variantes (`mfa-ifexists`, `boundary-session`, `org-rcp`),
requêtes déjà envoyées. Pour les régénérer (Chrome, Chromium ou Edge sans interface) :

```bash
./make-fallback.sh                    # Linux, macOS, Git Bash
./make-fallback.sh --theme dark --width 1920
./make-fallback.sh --only slide,mfa-ifexists
```

```powershell
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1 -Theme dark
```

## Quelle fidélité ?

| Dans l'animation | Dans la réalité |
|---|---|
| Un Deny n'importe où → refusé ; sinon un Allow qui compte → autorisé ; sinon refusé par défaut | La logique d'évaluation documentée : Deny explicite dans n'importe quelle politique applicable d'abord, puis les RCP et les SCP (chacune doit autoriser), puis la politique basée sur la ressource, la politique d'identité, la permissions boundary, la politique de session |
| Dans un même compte, la bucket policy seule, ou la politique d'identité seule, suffit | Vrai pour une bucket policy qui nomme l'utilisateur IAM ou l'ARN de la session de rôle. Une qui nomme l'ARN du **rôle** reste plafonnée par la boundary et la politique de session du rôle (scène 8). Une qui nomme le compte (`:root`) délègue aux politiques d'identité du compte |
| Entre deux comptes, les deux côtés doivent dire oui | Documenté : le compte de l'appelant évalue les politiques d'identité (avec sa boundary, sa politique de session, ses SCP), le compte de la ressource évalue la politique basée sur la ressource (avec ses RCP) |
| SCP et RCP « laissent passer », n'accordent jamais | `FullAWSAccess` et `RCPFullAWSAccess` sont attachées par défaut. Les SCP ne s'appliquent ni aux principaux hors de l'organisation, ni au compte de gestion, ni aux rôles liés à un service ; les RCP s'appliquent aux ressources des comptes membres, quel que soit l'appelant, et une RCP personnalisée ne peut que refuser, avec `"Principal": "*"` |
| Des portes dans un ordre fixe, qui s'allument l'une après l'autre | Une aide à la lecture. AWS évalue toutes les politiques applicables ; l'ordre ne compte que pour la raison qu'il annonce |
| Clés de condition : présente, absente, valeur | Comme documenté : une clé absente rend la condition fausse, sauf avec les opérateurs négatifs (`NotIpAddress`, `StringNotEquals`...) et `...IfExists`, où elle est vraie ; les valeurs d'une clé sont en OU, les clés et les opérateurs en ET |
| `aws:MultiFactorAuthPresent` absente avec une clé d'accès, `false` pour une session de rôle sans MFA | Documenté. AWS qualifie `Deny` + `Bool` + `false` sur cette clé de « not recommended » et donne `BoolIfExists` |
| `aws:SourceIp` absente par un VPC endpoint, `aws:SourceVpce` présente seulement dans ce cas | Documenté |
| Les messages d'erreur | Le format des documentations IAM et S3 : `User: <arn> is not authorized to perform: <action> on resource: "<arn>" with an explicit deny in a <type> policy` ou `because no <type> policy allows the <action> action`, avec l'ARN de la politique pour une politique gérée, un simple `Access Denied` entre deux comptes hors de l'organisation |
| La sortie CLI en cas de succès | Illustrative (tailles, ETag, clés sont des exemples) |
| Actions insensibles à la casse, jokers `*` et `?` ; ARN de ressource sensibles à la casse | Comme documenté |

Simplifié exprès :

- Un `*` dans un ARN de ressource correspond à travers tous les segments (barres obliques
  comprises), comme pour les clés d'objets S3 ; les opérateurs de condition ARN comparent l'ARN
  entier.
- Un Allow du même compte avec `"Principal": "*"` compte comme une autorisation directe (la
  documentation ne dit pas comment une boundary interagit avec lui).
- Quand plusieurs types de politiques refusent, la page nomme le premier dans l'ordre SCP, RCP,
  bucket policy, politique d'identité, boundary, politique de session ; AWS documente qu'il en
  nomme un, pas lequel.
- Seuls les opérateurs de condition utilisés par les scènes existent (`String*`, `Arn*`, `Bool`,
  `IpAddress`, `NotIpAddress`, `...IfExists`, `Null`).

Volontairement absents : les ACL S3 et Object Ownership, S3 Block Public Access, les points
d'accès, les politiques de VPC endpoint, les politiques de clé KMS (SSE-KMS), les politiques
d'approbation des rôles et `sts:AssumeRole` lui-même, `NotPrincipal`, `NotAction` et
`NotResource`, les jeux d'autorisations d'IAM Identity Center, l'utilisateur root, les variables
de politique et les tags (ABAC), IAM Access Analyzer.

## Les questions qu'on vous posera

- **« Si le Deny gagne toujours, pourquoi ne pas refuser tout ce qu'on ne veut pas ? »** Parce que
  tout est déjà refusé par défaut. Gardez le Deny pour les garde-fous qui doivent tenir pour tout
  le monde, administrateurs compris (pas de suppression sans MFA, pas d'accès hors de
  l'organisation).
- **« Qui gagne, la bucket policy ou la politique IAM ? »** Aucune : dans un même compte, un seul
  Allow suffit, où qu'il soit, et un Deny n'importe où gagne.
- **« AdministratorAccess passe-t-il outre les bucket policies ? »** Non (scène 3) : un Deny dans la
  bucket policy s'applique aussi aux administrateurs. Écrivez ces Deny avec soin, ils peuvent
  enfermer votre propre équipe dehors.
- **« Pourquoi le message d'erreur ne parlait-il pas de la bucket policy ? »** Entre deux comptes
  hors de votre organisation, S3 renvoie un simple `Access Denied`. Dans le compte ou
  l'organisation, le message nomme un type de politique, et l'ARN de la politique quand elle est
  gérée.
- **« Comment tester sans casser la production ? »** Le simulateur de politiques IAM, les
  vérifications de politiques d'IAM Access Analyzer, et un bucket de test. Les appels CLI de la
  page sont ceux à lancer.
- **« Une SCP donne-t-elle des permissions ? »** Jamais. `FullAWSAccess` ne fait que laisser passer
  ce qu'une politique IAM accorde.

## Pour aller plus loin

- La démo réelle qui va avec : [aws-iam-policies-demo](https://github.com/ariel-tchougang/aws-iam-policies-demo),
  dix politiques IAM avec chacune son `test.sh`, dont [MFA for the dangerous stuff](https://github.com/ariel-tchougang/aws-iam-policies-demo/tree/main/07-require-mfa)
  (`Bool` contre `BoolIfExists`, le piège de la scène 6) et
  [organization-level tag governance](https://github.com/ariel-tchougang/aws-iam-policies-demo/tree/main/10-org-level-tag-governance) (SCP).
  Pour la scène 8 : [aws-security-iam-permissions-boundaries-demo](https://github.com/ariel-tchougang/aws-security-iam-permissions-boundaries-demo)
  et [aws-security-iam-session-policies](https://github.com/ariel-tchougang/aws-security-iam-session-policies).
- Les démos visuelles qui vont avec : [quick-demo-cloudtrail-whodunit-visuals](https://github.com/ariel-tchougang/quick-demo-cloudtrail-whodunit-visuals)
  (la même plage du bureau, la clé volée et le garde-fou MFA sur les suppressions, vus depuis
  CloudTrail), [quick-demo-breach-rewind-visuals](https://github.com/ariel-tchougang/quick-demo-breach-rewind-visuals)
  et [quick-demo-vpc-security-visuals](https://github.com/ariel-tchougang/quick-demo-vpc-security-visuals).
- [Policy evaluation logic](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/reference_policies_evaluation-logic.html),
  [comment le code d'application décide](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html)
  et [l'évaluation entre comptes](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html)
- [Permissions boundaries](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/access_policies_boundaries.html)
  et [politiques de session](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/access_policies.html#policies_session)
- [Opérateurs de condition](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html)
  et [clés de condition globales](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/reference_policies_condition-keys.html)
  (`aws:MultiFactorAuthPresent`, `aws:SourceIp`, `aws:SourceVpce`, `aws:PrincipalOrgID`)
- [Dépanner les messages d'accès refusé](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/troubleshoot_access-denied.html)
  et [les erreurs 403 de S3](https://docs.aws.amazon.com/fr_fr/AmazonS3/latest/userguide/troubleshoot-403-errors.html)
- [Politiques de contrôle des services](https://docs.aws.amazon.com/fr_fr/organizations/latest/userguide/orgs_manage_policies_scps.html)
  et [politiques de contrôle des ressources](https://docs.aws.amazon.com/fr_fr/organizations/latest/userguide/orgs_manage_policies_rcps.html)
- [Simulateur de politiques IAM](https://docs.aws.amazon.com/fr_fr/IAM/latest/UserGuide/access_policies_testing-policies.html)

## Sous le capot

```
index.html             la page ; applique le thème avant le premier affichage
assets/engine.js       le moteur d'évaluation : jokers, principaux, conditions, logique de décision, messages (sans DOM)
assets/world.js        les personnages : comptes, principaux, lieux, buckets et chaque document de politique
assets/scenes.js       les 10 scènes : réglages, comment ils changent le monde, les requêtes envoyées
assets/i18n.js         tous les textes en anglais et en français
assets/render.js       le HTML du menu, des portes, de la trace, des politiques et de l'appel CLI (sans DOM)
assets/app.js          état, animation (minuteries seulement), navigation, clavier, paramètres d'URL
assets/styles.css      thèmes jour et nuit
tests/                 node --test : un test par comportement documenté, chaque scène, les traductions, le HTML
make-fallback.sh/.ps1  captures du menu, des 10 scènes et de 3 variantes dans fallback/<langue>/
docs/                  captures du README (docs/fr/ pour le README français)
```

Lancer les tests (Node 18 ou plus récent, rien à installer) :

```bash
node --test
```

Chaque politique est un document JSON ordinaire dans `assets/world.js` ; chaque scène modifie une
copie du monde dans sa fonction `world()` (`assets/scenes.js`) et liste ses requêtes dans
`requests()`. Le moteur (`ENGINE.evaluate(world, request)`) renvoie la décision, l'état de chaque
porte, les étapes de la trace et le message d'erreur.

## Licence

[MIT](LICENSE)
