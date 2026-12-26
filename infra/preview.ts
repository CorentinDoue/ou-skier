// Previews des PR : le site de chaque branche sur
// https://<branche>.preview.ou-skier.fr, avec les données de la prod.
//
// Une seule distribution pour toutes les branches. Chacune a son dossier dans
// le bucket, choisi d'après l'adresse demandée : publier une preview revient à
// copier des fichiers, sans déploiement SST, ni Lambda, ni collecte.
//
// Seul un job de l'environnement GitHub `preview` obtient le rôle ci-dessous.
// Une PR venue d'un fork ne peut pas y accéder :
//   - GitHub ne lui donne pas de jeton OIDC (`id-token: write` est refusé) ;
//   - l'environnement n'accepte que des branches de ce dépôt, pas les
//     références `refs/pull/…` des PR : ne jamais les ajouter à ses règles ;
//   - un workflow lancé dans le fork porte l'identité du fork, pas la nôtre.
// Ne jamais publier de preview depuis `pull_request_target` ou `workflow_run` :
// ces événements donneraient nos droits à du code venu d'un fork.
import { SUBJECT_PREFIX } from './github';

const DOMAIN = 'preview.ou-skier.fr';
export const PREVIEW_BUCKET = 'ou-skier-previews-500916450568';
export const PREVIEW_ROLE_NAME = 'ou-skier-github-preview';

/** `/carte` sur `ma-branche.preview…` → `/ma-branche/index.html`. */
const toBranchFolder = `
  const branch = event.request.headers.host.value.split(".")[0];
  const uri = event.request.uri;
  const isFile = /\\.[a-z0-9]+$/i.test(uri);
  event.request.uri = "/" + branch + (isFile ? uri : "/index.html");
`;

export const setupPreview = ({
  dataBucket,
  githubProvider,
}: {
  dataBucket: sst.aws.Bucket;
  githubProvider?: aws.iam.OpenIdConnectProvider;
}) => {
  // Le fournisseur OIDC n'existe qu'avec le stage prod.
  if (!githubProvider) return undefined;

  const bucket = new sst.aws.Bucket('Previews', {
    access: 'cloudfront',
    // Une preview s'efface trente jours après sa dernière publication.
    lifecycle: [{ id: 'expire-previews', expiresIn: '30 days' }],
    transform: { bucket: { bucket: PREVIEW_BUCKET } },
  });

  new sst.aws.Router('PreviewRouter', {
    domain: `*.${DOMAIN}`,
    routes: {
      '/data/*': { bucket: dataBucket },
      '/*': {
        bucket,
        edge: {
          viewerRequest: { injection: toBranchFolder },
          // Une preview ne doit pas apparaître dans les moteurs de recherche.
          viewerResponse: {
            injection:
              'event.response.headers["x-robots-tag"] = { value: "noindex" };',
          },
        },
      },
    },
  });

  const role = new aws.iam.Role('GithubPreviewRole', {
    name: PREVIEW_ROLE_NAME,
    description: 'Publication des previews de PR depuis GitHub Actions',
    maxSessionDuration: 3600,
    assumeRolePolicy: githubProvider.arn.apply((arn) =>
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
                'token.actions.githubusercontent.com:sub': `${SUBJECT_PREFIX}:environment:preview`,
              },
            },
          },
        ],
      }),
    ),
  });

  // Écrire dans le bucket des previews, et rien d'autre : ni lire, ni
  // supprimer, ni toucher à la prod.
  new aws.iam.RolePolicy('GithubPreviewWrite', {
    role: role.name,
    policy: bucket.arn.apply((arn) =>
      JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          { Effect: 'Allow', Action: 's3:PutObject', Resource: `${arn}/*` },
        ],
      }),
    ),
  });

  return role;
};
