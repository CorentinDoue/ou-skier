// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />
export default $config({
  app: (input) => ({
    name: 'ski-planner',
    removal: input.stage === 'prod' ? 'retain' : 'remove',
    protect: input.stage === 'prod',
    home: 'aws',
    // Région imposée par le projet AWS (nouvelle expérience AWS : Europe → Stockholm).
    // Le profil ski-planner-sst relaie la session `aws login`, que SST ne sait pas lire.
    // En CI, pas de profil : la session OIDC arrive par les variables d'environnement.
    providers: {
      aws: {
        profile: process.env.GITHUB_ACTIONS
          ? undefined
          : (process.env.AWS_PROFILE ?? 'ski-planner-sst'),
        region: 'eu-north-1',
        // SST 4 embarque la 7.20, qui ne connaît pas encore nodejs26.x.
        version: '7.58.0',
      },
    },
  }),
  async run() {
    $transform(sst.aws.Function, (args) => {
      // Les types de SST 4.17 s'arrêtent à nodejs24.x ; le fournisseur 7.58 accepte nodejs26.x.
      args.runtime ??= 'nodejs26.x' as 'nodejs24.x';
      args.architecture ??= 'arm64';
      args.environment ??= {
        NODE_OPTIONS: '--enable-source-maps --stack-trace-limit=1000',
      };
    });
    const { router, githubDeployRole } = await import('./infra');

    return {
      url: router.url,
      ...(githubDeployRole && { githubDeployRole: githubDeployRole.arn }),
    };
  },
});
