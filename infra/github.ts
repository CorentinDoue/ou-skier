// Déploiement continu depuis GitHub Actions, sans clé d'accès stockée :
// GitHub présente un jeton OIDC signé, AWS l'échange contre une session
// temporaire du rôle ci-dessous.
//
// Le fournisseur OIDC est unique par compte AWS : il n'est créé qu'avec le
// stage prod (un stage de développement le créerait en double).
//
// Premier déploiement : depuis un poste (`pnpm deploy`), car le rôle doit
// exister avant que la CI puisse l'endosser.

/** Seuls les workflows de ce dépôt lancés depuis sa branche main. */
const REPOSITORY = 'CorentinDoue/ou-skier';
const BRANCH = 'main';
export const DEPLOY_ROLE_NAME = 'ski-planner-github-deploy';

export const setupGithubDeploy = () => {
  if ($app.stage !== 'prod') return undefined;

  const provider = new aws.iam.OpenIdConnectProvider('GithubOidc', {
    url: 'https://token.actions.githubusercontent.com',
    clientIdLists: ['sts.amazonaws.com'],
  });

  const role = new aws.iam.Role('GithubDeployRole', {
    name: DEPLOY_ROLE_NAME,
    description: `Déploiement SST de ${REPOSITORY} depuis GitHub Actions`,
    // Une heure : un déploiement complet (CloudFront compris) tient dedans.
    maxSessionDuration: 3600,
    assumeRolePolicy: provider.arn.apply((arn) =>
      JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { Federated: arn },
            Action: 'sts:AssumeRoleWithWebIdentity',
            Condition: {
              StringEquals: {
                'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
                'token.actions.githubusercontent.com:sub': `repo:${REPOSITORY}:ref:refs/heads/${BRANCH}`,
              },
            },
          },
        ],
      }),
    ),
  });

  // SST crée et modifie des ressources de nombreux services (Lambda, S3,
  // CloudFront, Route 53, ACM, IAM, SSM, EventBridge…) : une politique
  // restreinte casserait au premier composant ajouté. La protection est dans
  // la relation de confiance : un seul dépôt, une seule branche.
  new aws.iam.RolePolicyAttachment('GithubDeployAdmin', {
    role: role.name,
    policyArn: 'arn:aws:iam::aws:policy/AdministratorAccess',
  });

  return role;
};
