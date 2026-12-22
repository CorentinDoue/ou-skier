import {
  CONFIDENCE_LABEL,
  WORTH_THE_DRIVE,
  type Confidence,
  type Forecast,
} from '@ou-skier/shared';
import type { ReactNode } from 'react';
import { useForecast } from '../data';
import { formatAgo } from '../format';
import { SCORE_BANDS, scoreBandRange } from '../scoreColor';
import { SnowDepthIcon, SnowflakeIcon, ThermometerIcon } from './icons';
import { ConfidenceTag } from './ui';

/** Règle du moteur (`confidenceFor`), dite en clair. */
const CONFIDENCE_WHEN: Record<Confidence, string> = {
  high: 'prévision à 2 jours ou moins',
  medium: 'à 3 à 5 jours',
  low: 'à 6 à 9 jours',
  trend: 'à 10 jours et plus, à confirmer',
};

const SOURCES: { id: string; label: string }[] = [
  { id: 'open-meteo', label: 'Météo : Open-Meteo, moyenne de trois modèles' },
  { id: 'meteo-france-obs', label: 'Relevés des postes : Météo-France' },
  { id: 'bera', label: 'Bulletins d’avalanche : Météo-France' },
  { id: 'skiradar', label: 'Pistes et remontées : skiradar.fr' },
  { id: 'skipass', label: 'Bulletins d’enneigement : Skipass' },
];

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="space-y-2">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);

const Sources = ({ forecast }: { forecast: Forecast | undefined }) => (
  <ul className="space-y-1">
    {SOURCES.map(({ id, label }) => {
      const read = forecast?.sources[id];
      return (
        <li key={id}>
          {label}
          {read && (
            <span className="text-base-content/70">
              , lu {formatAgo(read.fetchedAt)}
            </span>
          )}
        </li>
      );
    })}
  </ul>
);

/** Contenu de la fenêtre « Comment lire les notes ». */
export const ScoreHelp = () => {
  const { data: forecast } = useForecast();
  return (
    <div className="space-y-5 text-sm">
      <Section title="Les notes, de 0 à 100">
        <ul className="space-y-1.5">
          {SCORE_BANDS.map((band) => (
            <li key={band.id} className="flex items-center gap-3">
              <span
                data-palier={band.id}
                className="note note-sm w-28"
                style={{ background: band.background, color: band.color }}
              >
                {scoreBandRange(band)}
              </span>
              {band.label}
            </li>
          ))}
        </ul>
        <p>
          Chaque note combine l’état de la neige et la météo, avec un barème
          propre au ski nordique, à la piste et à la poudreuse. Touchez une note
          pour savoir d’où elle vient.
        </p>
      </Section>
      <Section title="Le compromis trajet / conditions">
        <p>
          La recommandation et les classements tiennent compte de la route
          depuis votre départ : une station plus lointaine ne passe devant que
          si elle vaut le trajet, soit {WORTH_THE_DRIVE.minGain} points de plus,
          et un point encore par tranche de {1 / WORTH_THE_DRIVE.gainPerMin}{' '}
          minutes de route supplémentaires. Une station proche peut donc
          devancer une meilleure note.
        </p>
      </Section>
      <Section title="La fiabilité de la prévision">
        <ul className="space-y-1.5">
          {(Object.keys(CONFIDENCE_LABEL) as Confidence[]).map((confidence) => (
            <li key={confidence} className="flex items-center gap-3">
              <span className="w-28 shrink-0">
                <ConfidenceTag confidence={confidence} />
              </span>
              {CONFIDENCE_WHEN[confidence]}
            </li>
          ))}
        </ul>
        <p>Un cran de moins quand les trois modèles météo divergent.</p>
      </Section>
      <Section title="Les pictogrammes">
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <ThermometerIcon /> température en journée
          </li>
          <li className="flex items-center gap-2">
            <SnowDepthIcon /> neige au sol
          </li>
          <li className="flex items-center gap-2">
            <SnowflakeIcon /> neige fraîche encore skiable
          </li>
        </ul>
      </Section>
      <p className="alert alert-info alert-soft text-base-content">
        Les notes sont des estimations : elles aident à choisir, elles ne
        remplacent ni le bulletin d’avalanche (BRA) ni les informations des
        stations.
      </p>
      <Section title="Les sources">
        <Sources forecast={forecast} />
      </Section>
    </div>
  );
};
