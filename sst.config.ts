// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />
export default $config({
  app: (input) => ({
    name: 'ski-planner',
    removal: input.stage === 'prod' ? 'retain' : 'remove',
    protect: input.stage === 'prod',
    home: 'aws',
    // Le profil AWS est pris dans l'environnement (AWS_PROFILE).
    providers: { aws: { region: 'eu-west-3' } },
  }),
  async run() {
    $transform(sst.aws.Function, (args) => {
      args.runtime ??= 'nodejs24.x' as 'nodejs22.x';
      args.architecture ??= 'arm64';
      args.environment ??= {
        NODE_OPTIONS: '--enable-source-maps --stack-trace-limit=1000',
      };
    });
    const { router } = await import('./infra');

    return { url: router.url };
  },
});
