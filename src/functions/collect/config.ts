export const setupCollect = ({
  dataBucket,
}: {
  dataBucket: sst.aws.Bucket;
}): sst.aws.Function => {
  // Clé de l'API Météo-France pour les bulletins d'avalanche. Tant qu'elle
  // n'est pas définie (`sst secret set MeteoFranceApiKey …`), la valeur par
  // défaut « absente » désactive simplement cette source.
  const meteoFranceApiKey = new sst.Secret('MeteoFranceApiKey', 'absente');

  const collectFunction = new sst.aws.Function('Collect', {
    handler: 'src/functions/collect/handler.main',
    timeout: '10 minutes',
    memory: '512 MB',
    link: [dataBucket, meteoFranceApiKey],
  });

  // Réveil horaire, mais chaque source n'est lue qu'à ses propres créneaux
  // (voir sources/registry.ts) : la plupart des exécutions ne font rien.
  new sst.aws.Cron('CollectSchedule', {
    schedule: 'cron(10 * * * ? *)',
    function: collectFunction.arn,
  });

  return collectFunction;
};
