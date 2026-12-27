// Alerte par e-mail quand la collecte ne passe plus.
//
// L'adresse est un secret SST, jamais écrite ici : le dépôt est public.
//   pnpm sst secret set AlertEmail <adresse> --stage prod
// Au déploiement suivant, AWS envoie un e-mail dont il faut suivre le lien pour
// confirmer l'abonnement. Tant que le secret n'est pas défini, l'alarme existe
// mais ne prévient personne.

const NO_EMAIL = 'absente';

/**
 * Durée sans collecte réussie avant l'alerte. Réveil à la dixième minute de
 * chaque heure : 2 h 30 laissent passer un échec isolé, rattrapé une heure plus
 * tard, et préviennent au deuxième d'affilée. La demi-heure laisse à la
 * deuxième exécution, et à ses relances par AWS, le temps de se terminer.
 */
const WITHOUT_SUCCESS_SECONDS = 2.5 * 3600;

export const setupAlert = ({
  collectFunction,
}: {
  collectFunction: sst.aws.Function;
}): void => {
  // Une seule adresse à prévenir, et une seule collecte qui compte : la prod.
  if ($app.stage !== 'prod') return;

  const topic = new aws.sns.Topic('CollectAlert');

  const alertEmail = new sst.Secret('AlertEmail', NO_EMAIL);
  alertEmail.value.apply((email) => {
    if (email === NO_EMAIL) return;
    new aws.sns.TopicSubscription('CollectAlertEmail', {
      topic: topic.arn,
      protocol: 'email',
      // La valeur d'origine, et non `email` : elle reste masquée dans les
      // journaux de déploiement, publics eux aussi.
      endpoint: alertEmail.value,
    });
  });

  const dimensions = { FunctionName: collectFunction.nodes.function.name };
  const count = (id: string, metricName: string) => ({
    id,
    metric: {
      namespace: 'AWS/Lambda',
      metricName,
      dimensions,
      stat: 'Sum',
      period: WITHOUT_SUCCESS_SECONDS,
    },
  });

  // On compte les réussites plutôt que les erreurs : l'alarme couvre ainsi une
  // source en échec, un plantage, un dépassement de durée, et une collecte qui
  // ne se lance plus du tout.
  new aws.cloudwatch.MetricAlarm('CollectAlarm', {
    // AWS met ce texte dans les deux e-mails, la panne comme la reprise : il
    // doit rester vrai dans les deux cas.
    alarmDescription: [
      'Surveille la collecte de ou-skier.fr. État ALARM : aucune collecte',
      'réussie depuis 2 h 30, une source est en échec ou la collecte ne se lance',
      'plus ; le site garde les dernières données lues. État OK : la collecte',
      'fonctionne, rien à faire. Trouver la cause : docs/mises-a-jour.md,',
      "« Alerte en cas d'échec ».",
    ].join(' '),
    metricQueries: [
      count('invocations', 'Invocations'),
      count('errors', 'Errors'),
      {
        id: 'successes',
        label: 'Collectes réussies',
        // FILL : sans aucune exécution, il n'y a pas de mesure du tout, et
        // l'alarme s'en tiendrait un temps aux mesures plus anciennes.
        expression: 'FILL(invocations - errors, 0)',
        returnData: true,
      },
    ],
    comparisonOperator: 'LessThanThreshold',
    threshold: 1,
    evaluationPeriods: 1,
    treatMissingData: 'breaching',
    alarmActions: [topic.arn],
    // Un second e-mail quand la collecte repart.
    okActions: [topic.arn],
  });
};
