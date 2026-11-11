import { ArrowRight, ChartNoAxesCombined, QrCode } from 'lucide-react';
import { fr } from './i18n/fr';
import { ModuleIcon } from './ModuleIcon';
import { StatusBadge, type Tone } from './ui';

/** What each module really is today; kept honest for demonstrations. */
const moduleStatus: Record<string, { label: string; tone: Tone }> = {
  dashboard: { label: 'Connecté', tone: 'success' },
  equipment: { label: 'Connecté', tone: 'success' },
  maintenance: { label: 'Connecté', tone: 'success' },
  calibration: { label: 'Connecté', tone: 'success' },
  stock: { label: 'Connecté', tone: 'success' },
  document: { label: 'Maquette', tone: 'warning' },
  notification: { label: 'Maquette', tone: 'warning' },
};

const steps = [
  {
    title: 'Enregistrer l’appareil',
    text: 'Chaque équipement reçoit un code unique CAC-PÔLE-TYPE-NNN, son pôle, sa localisation et ses responsables.',
  },
  {
    title: 'Tracer chaque intervention',
    text: 'Pannes, maintenances, étalonnages et non-conformités sont saisis au moment où ils se produisent, avec leur auteur.',
  },
  {
    title: 'Suivre les échéances',
    text: 'Les étalonnages à venir, les stocks bas et les pannes ouvertes remontent en vert, orange ou rouge.',
  },
];

export function OverviewPage({
  onNavigate,
}: {
  onNavigate: (id: string) => void;
}) {
  const modules = fr.modules.filter((entry) => entry.id !== 'overview');
  return (
    <div className="home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <p className="home-org">
            Centre d’Analyses et de Caractérisation · Université Cadi Ayyad
          </p>
          <h1 id="home-title">Le suivi des équipements du laboratoire</h1>
          <p className="home-lead">
            LabSphere réunit le registre des appareils, les maintenances, les
            étalonnages et les stocks du CAC. Chaque opération est datée,
            attribuée et consultable dans la fiche de vie de l’appareil.
          </p>
          <div className="home-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={() => onNavigate('equipment')}
            >
              Ouvrir le registre <ArrowRight size={16} />
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => onNavigate('dashboard')}
            >
              <ChartNoAxesCombined size={16} /> Tableau de bord
            </button>
          </div>
        </div>
        <figure className="home-hero-media">
          <img
            src="/media/lab-hero.jpg"
            alt="Paillasse de laboratoire avec instruments d’analyse"
          />
        </figure>
      </section>

      <section className="home-section" aria-labelledby="home-modules">
        <header className="home-section-head">
          <h2 id="home-modules">Modules</h2>
          <p>Ouvrez directement l’espace dont vous avez besoin.</p>
        </header>
        <div className="home-modules">
          {modules.map((entry) => {
            const status = moduleStatus[entry.id];
            return (
              <button
                key={entry.id}
                className="home-module"
                type="button"
                onClick={() => onNavigate(entry.id)}
              >
                <span className="home-module-icon" aria-hidden="true">
                  <ModuleIcon name={entry.id} size={18} />
                </span>
                <span className="home-module-body">
                  <span className="home-module-title">
                    <strong>{entry.name}</strong>
                    {status && (
                      <StatusBadge tone={status.tone}>
                        {status.label}
                      </StatusBadge>
                    )}
                  </span>
                  <span className="home-module-text">{entry.detail}</span>
                </span>
                <ArrowRight
                  className="home-module-arrow"
                  size={16}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-steps">
        <header className="home-section-head">
          <h2 id="home-steps">Fonctionnement</h2>
          <p>
            Le même principe pour chaque appareil, du premier jour à la réforme.
          </p>
        </header>
        <ol className="home-steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="home-step-number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-callout" aria-labelledby="home-qr">
        <span className="home-callout-icon" aria-hidden="true">
          <QrCode size={20} />
        </span>
        <div>
          <h2 id="home-qr">Une étiquette QR sur chaque appareil</h2>
          <p>
            Depuis la fiche de vie, imprimez une étiquette : un scan ouvre
            directement l’historique de l’appareil.
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => onNavigate('equipment')}
        >
          Voir les fiches de vie
        </button>
      </section>

      <p className="home-note">
        Documents et Alertes sont encore des maquettes : leurs données sont
        fictives en attendant leurs services.
      </p>
    </div>
  );
}
