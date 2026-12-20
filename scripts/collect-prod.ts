/**
 * Lance tout de suite la collecte de production, sans attendre le prochain
 * réveil horaire. Demande des identifiants AWS (profil `ou-skier-sst`) :
 * rien de tout cela n'est accessible depuis le site.
 *
 *   pnpm collect:prod                          collecte normale (créneaux)
 *   pnpm collect:prod --force skipass,skiradar relit ces sources
 *   pnpm collect:prod --force all              relit tout (coûteux en quota)
 *   pnpm collect:prod --republish              recalcule sans rien relire
 *
 * Voir docs/mises-a-jour.md, « Forcer une mise à jour ».
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { CollectEvent } from '@functions/collect/event';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const event: CollectEvent = {};
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--republish') event.republish = true;
  else if (args[i] === '--force') {
    const value = args[(i += 1)];
    if (!value)
      throw new Error(
        '--force : « all » ou des sources séparées par des virgules',
      );
    event.force = value === 'all' ? 'all' : value.split(',');
  } else throw new Error(`Option inconnue : ${args[i]}`);
}

const aws = (...command: string[]): string =>
  execFileSync(
    'aws',
    [
      ...command,
      '--profile',
      process.env.AWS_PROFILE ?? 'ou-skier-sst',
      '--region',
      'eu-north-1',
    ],
    { encoding: 'utf8' },
  ).trim();

// SST ajoute un suffixe aléatoire au nom de la fonction.
const name = aws(
  'lambda',
  'list-functions',
  '--query',
  // Préfixe tiré du nom de l'app SST, resté ski-planner (voir sst.config.ts).
  "Functions[?starts_with(FunctionName, 'ski-planner-prod-CollectFunction')].FunctionName | [0]",
  '--output',
  'text',
);
if (!name || name === 'None')
  throw new Error('Fonction Collect de prod introuvable');

console.log(`${name} ← ${JSON.stringify(event)} (jusqu'à 15 minutes)`);
const out = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), 'collect-')),
  'out.json',
);
// Appel synchrone : une exécution en échec n'est pas relancée par AWS,
// contrairement à un appel asynchrone.
const response = JSON.parse(
  aws(
    'lambda',
    'invoke',
    '--function-name',
    name,
    '--cli-binary-format',
    'raw-in-base64-out',
    '--payload',
    JSON.stringify(event),
    '--cli-read-timeout',
    '0',
    '--log-type',
    'Tail',
    out,
  ),
) as { FunctionError?: string; LogResult?: string };
const logs = Buffer.from(response.LogResult ?? '', 'base64').toString('utf8');
const summary = logs.split('\n').find((line) => line.includes('"refreshed"'));
console.log(summary ? summary.slice(summary.indexOf('{')) : logs);
if (response.FunctionError) {
  console.error(fs.readFileSync(out, 'utf8'));
  process.exit(1);
}
