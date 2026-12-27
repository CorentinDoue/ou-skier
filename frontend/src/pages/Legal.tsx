import type { ReactNode } from 'react';
import { Page } from '../components/Page';
import { SourceList } from '../components/SourceList';
import fontLicence from '../polices/OFL.txt?url';

const ISSUES = 'https://github.com/CorentinDoue/ou-skier/issues';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="card space-y-2 bg-base-100 p-4 text-sm shadow-card">
    <h2 className="card-heading">{title}</h2>
    {children}
  </section>
);

const External = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="link">
    {children}
  </a>
);

export const LegalPage = () => (
  <Page
    title="Mentions légales"
    heading="Mentions légales et confidentialité"
    back
    wide
  >
    <div className="max-w-3xl space-y-4">
      <Section title="Éditeur">
        <p>
          Où skier est un projet personnel, sans but lucratif, sans publicité ni
          abonnement. Il est édité à titre non professionnel par Corentin Doué,
          directeur de la publication.
        </p>
        <p>
          Une question, une erreur, une demande sur vos données ?{' '}
          <External href={ISSUES}>Écrire sur GitHub</External> (message public).
        </p>
      </Section>
      <Section title="Hébergeur">
        <p>
          Amazon Web Services EMEA SARL, 38 avenue John F. Kennedy, L-1855
          Luxembourg (
          <External href="https://aws.amazon.com/fr/">site</External>
          ).
        </p>
      </Section>
      <Section title="Vos données">
        <p>
          Le site n’a ni compte, ni cookie, ni mesure d’audience. Vos réglages
          restent dans votre navigateur et ne sont jamais envoyés au site :
          points de départ, discipline préférée, stations favorites, sorties du
          planning, et le jour de votre première visite, pour ne proposer qu’une
          fois d’installer l’application. Effacer les données du site dans le
          navigateur les supprime.
        </p>
        <p>
          Partager son planning crée un lien qui contient les sorties à venir :
          date, créneaux, station et discipline, rien d’autre. Elles sont dans
          la partie de l’adresse que le navigateur n’envoie pas au site ; toute
          personne qui a le lien peut les lire.
        </p>
        <p>
          Pour afficher une page, l’hébergeur reçoit votre adresse IP, comme
          pour tout site. Là où une carte s’affiche, son fond vient des serveurs
          d’OpenStreetMap, qui la reçoivent aussi (
          <External href="https://osmfoundation.org/wiki/Privacy_Policy">
            leur politique de confidentialité
          </External>
          ).
        </p>
        <p>
          Le lien « Itinéraire » ouvre Google Maps, qui reçoit alors le départ
          choisi et la station. Rien ne lui est envoyé tant que vous ne l’ouvrez
          pas.
        </p>
        <p>
          Vous pouvez aussi vous adresser à la{' '}
          <External href="https://www.cnil.fr/">CNIL</External>.
        </p>
      </Section>
      <Section title="Sources et licences">
        <SourceList />
        <p>
          Les notes, moyennes et estimations sont calculées par Où skier à
          partir de ces données : elles n’engagent pas leurs auteurs.
        </p>
        <p>
          Police Radio Canada, sous{' '}
          <External href={fontLicence}>licence SIL Open Font</External>.
        </p>
      </Section>
      <Section title="Sécurité en montagne">
        <p>
          Les notes sont des estimations automatiques et peuvent se tromper.
          Elles ne disent pas si une pente est sûre et ne remplacent ni le
          bulletin d’avalanche, ni les consignes des stations, ni votre propre
          jugement. En hors-piste, consultez le{' '}
          <External href="https://meteofrance.com/meteo-montagne">
            bulletin d’avalanche de Météo-France
          </External>{' '}
          avant de partir.
        </p>
      </Section>
    </div>
  </Page>
);
