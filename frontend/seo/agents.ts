import {
  MASSIFS,
  PRACTICES,
  PRACTICE_LABEL,
  WORTH_IT_SCORE,
  enabledStations,
  massifStations,
} from '@ou-skier/shared';
import { shareUrl } from '../src/sharedPlans';
import { SITE_NAME, SITE_URL, pageMeta } from '../src/seo';

/**
 * Fichiers pour les agents IA qui consultent le site : un résumé (`llms.txt`),
 * un mode d'emploi (`skill.md`) et le manifeste qui l'annonce. Écrits au build
 * d'après le catalogue des stations : rien à y tenir à jour à la main.
 *
 * Ils mènent aux pages, pas aux fichiers de `/data/`, dont le format change sans
 * prévenir.
 */
const link = (path: string, label: string): string =>
  `[${label}](${SITE_URL}${path})`;

const page = (path: string, label: string): string =>
  `- ${link(path, label)} : ${pageMeta(path).description}`;

const SKILL_DESCRIPTION =
  'Trouver où skier dans les Alpes françaises et quel jour, en ski nordique, piste ou poudreuse, avec les pages de ou-skier.fr.';

/** https://llmstxt.org/ */
const llmsTxt = (): string => `# ${SITE_NAME}

> ${pageMeta('/').description}

Site gratuit, en français, sans compte. Chaque station reçoit une note de 0 à 100 par jour et par discipline, d'après la neige, la météo et le vent. Les notes et la météo s'affichent avec JavaScript.

## Pages

${page('/', 'Où skier')}
${page('/stations', 'Toutes les stations')}
${page('/carte', 'Carte de la neige')}
- ${link('/skill.md', 'Mode d’emploi pour un agent')} : adresses des pages, jour et créneau à y mettre, lecture des notes.

## Massifs

${MASSIFS.map((massif) => `- ${link(`/massif/${massif.id}`, massif.name)} : ${massifStations(massif).length} stations`).join('\n')}

## Stations

${enabledStations()
  .map(
    ({ id, name, massif }) => `- ${link(`/station/${id}`, name)} : ${massif}`,
  )
  .join('\n')}

## Optional

${page('/mentions-legales', 'Mentions légales, sources et licences')}
`;

/** Format des « Agent Skills » : https://agentskills.io/specification */
const skill = (): string => `---
name: ou-skier
description: ${SKILL_DESCRIPTION}
---

# Trouver où skier avec ou-skier.fr

Les pages demandent JavaScript : ouvre-les dans un navigateur. Aucune ne demande de compte.

## Quelle page ouvrir

- La meilleure sortie, à un moment donné : ${SITE_URL}/
- Le classement d'un jour : ${SITE_URL}/jour/AAAA-MM-JJ
- Une station : ${SITE_URL}/station/IDENTIFIANT
- Les stations d'un massif : ${SITE_URL}/massif/IDENTIFIANT

Les identifiants sont dans ${SITE_URL}/llms.txt.

## Choisir le moment et la discipline

- \`d=AAAA-MM-JJ\` : le jour, sur l'accueil, la carte, les stations et une fiche.
- \`c=0\`, \`c=1\` ou \`c=2\` : matin, midi ou après-midi, pour les trois premiers jours.
- \`p=${PRACTICES.join('`, `p=')}\` : la discipline du classement d'un jour (${PRACTICES.map((id) => PRACTICE_LABEL[id]).join(', ')}).

Exemple : ${SITE_URL}/jour/AAAA-MM-JJ?p=piste&c=0

## Proposer un planning

Un lien peut contenir des sorties, des sept prochains jours : la personne les consulte, puis les ajoute à son planning si elle le veut.

${shareUrl(
  [
    {
      date: 'AAAA-MM-JJ',
      slots: [0, 1],
      stationId: 'chamrousse',
      practice: 'piste',
    },
  ],
  SITE_URL,
)}

Dans l'ordre : le jour, les créneaux (\`01\` : matin et midi), l'identifiant de la station, la discipline. Entre deux sorties, un \`_\`.

## Lire la réponse

- Une note va de 0 à 100. Sous ${WORTH_IT_SCORE}, la sortie n'est pas recommandée.
- L'accueil tient compte du temps de route depuis le départ choisi en haut de la page. Vérifie-le : il est peut-être loin de la personne.
- Donne la date de mise à jour affichée, les avertissements et le risque d'avalanche.
- Pour la poudreuse et le hors-piste, renvoie toujours au bulletin d'avalanche de Météo-France : https://meteofrance.com/meteo-montagne
- Le site ne remplace ni ce bulletin ni l'état d'ouverture publié par la station.
`;

/** https://agenticresourcediscovery.org/spec/ */
const manifest = (): string =>
  `${JSON.stringify(
    {
      specVersion: '1.0',
      host: { displayName: SITE_NAME, identifier: SITE_URL },
      entries: [
        {
          identifier: 'urn:air:ou-skier.fr:ou-skier:skill',
          displayName: SITE_NAME,
          type: 'application/agent-skills+md',
          url: `${SITE_URL}/skill.md`,
          description: SKILL_DESCRIPTION,
          representativeQueries: [
            'où skier ce week-end près de Grenoble',
            'quelle station des Alpes a la meilleure neige demain',
            'conditions de ski nordique dans le Vercors',
            'où trouver de la poudreuse dans les Alpes cette semaine',
          ],
        },
      ],
    },
    null,
    2,
  )}\n`;

export const agentFiles = (): Record<string, string> => ({
  'llms.txt': llmsTxt(),
  'skill.md': skill(),
  // Les deux adresses de la norme, au même contenu.
  '.well-known/ai-catalog.json': manifest(),
  '.well-known/ard.json': manifest(),
});
