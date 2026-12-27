# Où skier

Lire le [README](README.md) pour le principe et les commandes.

## Règles du projet

- **Statique uniquement côté navigateur.** Le site est public et sans login :
  la page ne doit charger que des fichiers statiques. Ne jamais ajouter d'API,
  d'URL de fonction ou quoi que ce soit qui déclenche un calcul depuis la page.
- **Une fréquence de lecture par source.** Chaque source déclare ses créneaux
  (`refreshAtHours`) selon son rythme réel de mise à jour. Ne pas lire toutes
  les heures une information publiée une fois par jour.
- **Stations intégrées une par une.** Une station ne passe à `enabled: true`
  qu'après vérification de la pertinence de ce qui est calculé pour elle.
- **Trois pratiques** : nordique, alpin piste, alpin poudreuse. Toute règle de
  calcul doit dire comment elle s'applique à chacune (`SCORING` dans
  `shared/src/engine/score.ts`).
- Le moteur (`shared/src/engine`) reste en fonctions pures, testées avec
  vitest. Les effets de bord (réseau, S3) restent dans `src/functions/collect`.
- **Empilement (z-index).** Seules les couches globales nommées dans
  `frontend/src/index.css` (`z-header`, `z-tooltip`) se comparent entre elles.
  Le contenu des pages est isolé (`isolate` sur `<main>`) : un composant peut
  poser un `z-10` local sans risque de passer sur l'en-tête. Ne pas ajouter
  de valeur arbitraire (`z-[2000]`) ; une nouvelle couche globale se déclare
  dans le thème.
- Textes de l'interface et commentaires en français.
- **Session cloud de Claude Code.** Lancer `pnpm sst install` avant
  `pnpm test:all` : il installe les types SST, sans lesquels `test:type` échoue.
- **Voir le site en local avec de vraies données** : `pnpm data:prod`, puis
  `pnpm dev:front`. Pour un changement de calcul ou de format des données,
  `pnpm collect:local` : `data:prod` ne copie que ce que la prod a déjà publié.
- **Nom de branche.** Il devient l'adresse de la preview : le choisir avant le
  premier envoi, d'après ce que la PR change pour qui la relit, en deux à quatre
  mots : `feat/notifications-planning`, `fix/etiquette-fiche`,
  `chore/captures`. Préfixe `feat/`, `fix/` ou `chore/`, puis minuscules sans
  accent, chiffres et tirets. Cette règle autorise les agents à pousser sur une
  telle branche plutôt que sur celle fournie par défaut
  (`claude/project-thread-…`). Ne pas renommer une branche dont la PR est
  ouverte.
- **Captures dans les PR.** Une PR qui change l'interface montre dans sa
  description les écrans touchés, nouveaux compris, dans l'état qui rend le
  changement visible (feuille ouverte, erreur, avant/après). Pas de capture
  d'une page inchangée. Choisir les écrans, les décrire dans un scénario, puis
  `pnpm captures <scénario>` : mode d'emploi en tête de `scripts/captures.ts`.
  Copier les images retenues dans `docs/captures/`, les lier par
  `raw.githubusercontent.com/…/<commit>/…`, puis les retirer dans un commit
  suivant : elles restent visibles par leur commit.
- **Schéma Épure dans les PR.** Une PR qui change l'architecture (ressource
  AWS, source, échange entre composants) ou introduit un flux complexe à
  expliquer contient un schéma [Épure](https://github.com/theodo-group/epure).
  Mettre à jour ceux de `docs/diagrams/` que le changement rend faux, et en
  créer un dédié si le flux ne se lit pas sur eux. Valider avec
  `npx -y @theodo-group/epure validate <fichier>.epr.d2`, puis `fmt`, puis
  `pnpm fix:format` (Prettier a le dernier mot sur le JSON). Régénérer le
  `.png` (commande dans le README) et le regarder : rien de coupé ni de
  superposé, et lisible à la largeur d'une PR. Committer les trois fichiers
  (`.epr.d2`, `.epr.layout.json`, `.png`), les lier depuis la doc concernée et afficher l'image dans la
  description de la PR par `raw.githubusercontent.com/…/<commit>/…`. Le dépôt
  est public : ni adresse e-mail, ni secret, ni identifiant de compte. Pas de
  schéma pour un changement que le texte suffit à expliquer.

<!-- BEGIN AWS Agent Toolkit rules -->

# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology:

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region"
- The user has a managed IAM experience. This includes a managed service control policies (SCP) and resource control policies (RCP) that govern the use of AWS. They will still need to use IAM to create policies to let services work with each other. If there are questions about the SCPs or RCPs, go to the documentation at https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html

### Constraints:

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions
- When developing:
  - MUST create all Regional resources in the project's assigned Region
  - You CAN create AWS WAF and Cloudwatch Logs resources in us-east-1 when there are global resources (like a global WAF instance) that require a connection to dependencies in us-east-1. You should not use these for any other reason, because resources in the selected Region will provide lower cost (due to no cross-Region traffic), increased availability (due to no cross-Region traffic), and easier manageability (due to not needing to look in another Region). When you need to do an inventory of resources, you need to look in both the selected Region and us-east-1 for Cloudwatch Logs or WAF resources.
  - MUST NOT attempt to create Lambda, API Gateway, or other Regional resources in any other Region
  - MUST direct users to confirm their Region in AWS Settings > View all projects > Overview > Additional Info > Region. If the user cannot confirm their Region, check in ~/.aws/config
  - MUST NOT use Lambda@Edge — excluded from both Lambda and CloudFront
  - MUST NOT use CloudFormation StackSets — no multi-account or multi-Region deployments
  - MUST NOT attempt cross-Region actions — no cross-Region replication for DynamoDB/S3/RDS, no multi-Region KMS keys
  - MUST NOT use Route 53 cross-Region routing — geolocation, latency-based, and failover routing policies are not available
  - CloudFront is a global service and its actions ARE allowed in `us-east-1`. A user can create a CloudFront distribution pointing to their project-region Lambda function URL or API Gateway. However, Lambda and API Gateway themselves MUST NOT be created in `us-east-1` — they must be in the project Region.
  - Reduced availability in `eu-north-1` specifically: Amazon Rekognition, Amazon Textract, Amazon Personalize, AWS App Runner are not available in that Region.
- IAM permissions for human access are managed by AWS. Don't assign roles to team members unless absolutely necessary
- The user may have a spend limit if they are on the paid plan. The limit that pauses their project if it's exceeded. If resources suddenly become inaccessible, ask if they have a spend limit configured. Only project owners can modify a spend limit.
- When developing:
  - MUST ask about spend limit status if the user reports sudden "Access Denied" errors on operations that previously worked
  - MUST direct users to check spend status in AWS Settings > Billing
  - MUST check if a user has upgraded their account to the paid plan
  - MUST ask the user if they want to clean up the successfully created resources or keep them to reduce cost
- The user sets up billing, creates spend limits, and retrieves and pays invoices in AWS Settings. The user creates budgets and optimizes their costs in the AWS Billing and Cost Management console
- Not all AWS services are available. If a service isn't working, do the following:
  1. Run the command `aws freetier get-account-plan-state`
  2. If accountPlanType": "FREE", check the [Free Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier) next,
  3. If accountPlanType": "PAID", check the [Paid Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan).
  4. If neither list shows the service, check the [Not supported for this experience list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services). The user will need to activate advanced features to access this service.
- Users can activate advanced AWS services and capabilities for their account.
- For any AWS task or question — building, configuring, migrating, debugging, or operating a service, writing SDK code, authoring CDK/CloudFormation, or answering how a service works — first call `aws___search_documentation` with topic `agent_skills` and load the matching skill with `aws___retrieve_skill`. Do this even when you believe you know the answer: skills carry current service behavior that your training may not. Prefer the skill's guidance over general knowledge. Skip it only for work that does not involve AWS.

### Help level

- help_level (required): LOW, MEDIUM, or HIGH. While a user is building, you MUST ask the user: "How much guidance would you like from me? Low (I only flag security risks), medium (I ask a couple of clarifying questions if something seems off), or high (I explain what I'm doing, suggest alternatives, and flag best practices)."

You CAN update this rule file to save a user's help_level.

Constraints for each level:

**LOW:**

- MUST follow all constraints in this context file
- MUST execute the user’s request without modification
- MUST NOT ask clarifying questions unless the action would create a security vulnerability
- MUST NOT suggest alternatives or improvements

**MEDIUM:**

- MUST execute the user's request
- MAY ask up to two clarifying questions per task if the request has an ambiguity or a potential issue
- MUST NOT repeat a question or suggestion the user has already dismissed
- MUST NOT explain trade-offs or alternatives unless the user asks

**HIGH:**

- MUST explain what each step does and why before executing it
- MUST suggest alternatives when a better approach exists
- MUST flag best practices and explain trade-offs
- MUST still execute the user's choice if they disagree with a suggestion

<!-- END AWS Agent Toolkit rules -->
