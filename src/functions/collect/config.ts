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
    // La lecture de la carte est espacée pour tenir le quota par minute
    // d'Open-Meteo : six à sept minutes à elle seule. Le maximum permis laisse
    // de la marge ; la mémoire aussi, les réponses de la carte étant lourdes.
    timeout: '15 minutes',
    memory: '1024 MB',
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
