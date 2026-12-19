export const setupCollect = ({
  dataBucket,
}: {
  dataBucket: sst.aws.Bucket;
}): sst.aws.Function => {
  const collectFunction = new sst.aws.Function('Collect', {
    handler: 'src/functions/collect/handler.main',
    timeout: '2 minutes',
    memory: '512 MB',
    link: [dataBucket],
  });

  // Réveil horaire, mais chaque source n'est lue qu'à ses propres créneaux
  // (voir sources/registry.ts) : la plupart des exécutions ne font rien.
  new sst.aws.Cron('CollectSchedule', {
    schedule: 'cron(10 * * * ? *)',
    function: collectFunction.arn,
  });

  return collectFunction;
};
