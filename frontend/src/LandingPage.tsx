import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Crown,
  FlaskConical,
  HardHat,
  LogIn,
  QrCode,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  TrafficCone,
  TriangleAlert,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { fr } from './i18n/fr';
import { ModuleIcon } from './ModuleIcon';
import {
  MODULE_ACCESS,
  ROLE_LABELS,
  ROLE_SUMMARIES,
  ROLES,
  type AppModule,
  type Role,
} from './permissions';

/** Photograph shown on each module card (local, licence-free assets). */
const moduleImage: Record<string, string> = {
  dashboard: '/media/lab-cells.jpg',
  equipment: '/media/lab-hero.jpg',
  maintenance: '/media/lab-industry.jpg',
  calibration: '/media/lab-detail.jpg',
  stock: '/media/lab-pipette.jpg',
  document: '/media/lab-people.jpg',
  notification: '/media/lab-people.jpg',
};

const roleIcons: Record<Role, LucideIcon> = {
  DIRECTEUR: Crown,
  QUALITE: ShieldCheck,
  RESPONSABLE_POLE: ScanEye,
  TECHNICIEN: HardHat,
  UTILISATEUR: UserRound,
};

const facts = [
  {
    icon: ClipboardList,
    value: '7 modules',
    label: 'du registre au tableau de bord',
  },
  {
    icon: Users,
    value: '5 rôles',
    label: 'chacun voit uniquement ce qui le concerne',
  },
  {
    icon: TrafficCone,
    value: 'Vert · Orange · Rouge',
    label: 'une seule règle d’alerte',
  },
  {
    icon: BadgeCheck,
    value: 'ISO/IEC 17025',
    label: 'traçabilité préparée pour l’accréditation',
  },
];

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

const moduleNames = Object.fromEntries(
  fr.modules.map((entry) => [entry.id, entry.name]),
) as Record<string, string>;

function modulesFor(role: Role) {
  return (Object.keys(MODULE_ACCESS) as AppModule[])
    .filter((module) => module !== 'health')
    .filter((module) => MODULE_ACCESS[module].includes(role))
    .map((module) => moduleNames[module]);
}

export function LandingPage({
  onSignIn,
  busy = false,
  error,
  onRetry,
}: {
  onSignIn: () => void;
  busy?: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const modules = fr.modules.filter((entry) => entry.id !== 'overview');
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-content">
        {fr.skip}
      </a>
      <header className="landing-bar">
        <a className="landing-brand" href="/" aria-label="LabSphere, accueil">
          <span className="brand-mark" aria-hidden="true">
            <FlaskConical size={18} strokeWidth={2} />
          </span>
          <span>
            <strong>LabSphere</strong>
            <small>CAC · Université Cadi Ayyad</small>
          </span>
        </a>
        <nav className="landing-links" aria-label="Sections de la page">
          <a href="#modules">Modules</a>
          <a href="#roles">Rôles</a>
          <a href="#fonctionnement">Fonctionnement</a>
        </nav>
        <button
          className="button button-primary"
          type="button"
          onClick={onSignIn}
          disabled={busy}
        >
          <LogIn size={16} aria-hidden="true" /> Se connecter
        </button>
      </header>

      <main id="landing-content" className="landing-main" tabIndex={-1}>
        {error && (
          <div className="landing-alert" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            <span>{error}</span>
            {onRetry && (
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={onRetry}
              >
                <RefreshCw size={14} aria-hidden="true" /> Réessayer
              </button>
            )}
          </div>
        )}

        <section className="home-hero" aria-labelledby="home-title">
          <img
            className="home-hero-image"
            src="/media/lab-hero.jpg"
            alt=""
            aria-hidden="true"
          />
          <div className="home-hero-copy">
            <p className="home-org">
              <ShieldCheck size={15} aria-hidden="true" /> Centre d’Analyses et
              de Caractérisation · Université Cadi Ayyad
            </p>
            <h1 id="home-title">Le suivi des équipements du laboratoire</h1>
            <p className="home-lead">
              LabSphere réunit le registre des appareils, les maintenances, les
              étalonnages et les stocks du CAC. Chaque opération est datée,
              attribuée et consultable dans la fiche de vie de l’appareil.
            </p>
            <div className="home-actions">
              <button
                className="button button-light"
                type="button"
                onClick={onSignIn}
                disabled={busy}
              >
                Se connecter à LabSphere <ArrowRight size={16} />
              </button>
              <a className="button button-outline-light" href="#modules">
                Découvrir les modules
              </a>
            </div>
          </div>
          <ul className="home-facts" aria-label="LabSphere en bref">
            {facts.map(({ icon: Icon, value, label }) => (
              <li key={value}>
                <Icon size={18} aria-hidden="true" />
                <strong>{value}</strong>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="home-section"
          id="modules"
          aria-labelledby="home-modules"
        >
          <header className="home-section-head">
            <h2 id="home-modules">Modules</h2>
            <p>Tout le cycle de vie d’un appareil, au même endroit.</p>
          </header>
          <div className="home-modules">
            {modules.map((entry) => (
              <article
                key={entry.id}
                className="home-module"
                data-module={entry.id}
              >
                <span className="home-module-media" aria-hidden="true">
                  <img src={moduleImage[entry.id]} alt="" loading="lazy" />
                </span>
                <span className="home-module-icon" aria-hidden="true">
                  <ModuleIcon name={entry.id} size={18} />
                </span>
                <div className="home-module-body">
                  <h3 className="home-module-title">{entry.name}</h3>
                  <p className="home-module-text">{entry.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          className="home-section"
          id="roles"
          aria-labelledby="home-roles"
        >
          <header className="home-section-head">
            <h2 id="home-roles">Un espace adapté à chaque rôle</h2>
            <p>
              Après connexion, chacun ne voit que les modules de son rôle et de
              son pôle.
            </p>
          </header>
          <ul className="landing-roles">
            {ROLES.map((role) => {
              const Icon = roleIcons[role];
              return (
                <li key={role} data-role={role}>
                  <span className="landing-role-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>{ROLE_LABELS[role]}</h3>
                  <p>{ROLE_SUMMARIES[role]}</p>
                  <ul
                    className="landing-role-modules"
                    aria-label={`Modules accessibles au rôle ${ROLE_LABELS[role]}`}
                  >
                    {modulesFor(role).map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          className="home-steps-band"
          id="fonctionnement"
          aria-labelledby="home-steps"
        >
          <header className="home-section-head">
            <h2 id="home-steps">Fonctionnement</h2>
            <p>
              Le même principe pour chaque appareil, du premier jour à la
              réforme.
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

        <section className="home-callout" aria-labelledby="home-cta">
          <span className="home-callout-icon" aria-hidden="true">
            <QrCode size={22} />
          </span>
          <div>
            <h2 id="home-cta">Une étiquette QR sur chaque appareil</h2>
            <p>
              Scannez l’étiquette d’un appareil : après connexion, sa fiche de
              vie s’ouvre directement.
            </p>
          </div>
          <button
            className="button button-light"
            type="button"
            onClick={onSignIn}
            disabled={busy}
          >
            Accéder à mon espace
          </button>
        </section>
      </main>

      <footer className="landing-footer">
        <span>
          LabSphere · Centre d’Analyses et de Caractérisation · Université Cadi
          Ayyad
        </span>
        <span>Environnement de développement</span>
      </footer>
    </div>
  );
}
