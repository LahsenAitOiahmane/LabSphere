import { useRef, useState, type FormEvent } from 'react';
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
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { fr } from './i18n/fr';
import { LanguageSwitch } from './LanguageSwitch';
import { ModuleIcon } from './ModuleIcon';
import {
  MODULE_ACCESS,
  ROLE_LABELS,
  ROLE_SUMMARIES,
  ROLES,
  type AppModule,
  type Role,
} from './permissions';

import { t } from './i18n';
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
    value: t('8 modules'),
    label: t('du registre au tableau de bord'),
  },
  {
    icon: Users,
    value: t('5 rôles'),
    label: t('chacun voit uniquement ce qui le concerne'),
  },
  {
    icon: TrafficCone,
    value: t('Vert · Orange · Rouge'),
    label: t('une seule règle d’alerte'),
  },
  {
    icon: BadgeCheck,
    value: 'ISO/IEC 17025',
    label: t('traçabilité préparée pour l’accréditation'),
  },
];

const steps = [
  {
    title: t('Enregistrer l’appareil'),
    text: t(
      'Chaque équipement reçoit un code unique CAC-PÔLE-TYPE-NNN, son pôle, sa localisation et ses responsables.',
    ),
  },
  {
    title: t('Tracer chaque intervention'),
    text: t(
      'Pannes, maintenances, étalonnages et non-conformités sont saisis au moment où ils se produisent, avec leur auteur.',
    ),
  },
  {
    title: t('Suivre les échéances'),
    text: t(
      'Les étalonnages à venir, les stocks bas et les pannes ouvertes remontent en vert, orange ou rouge.',
    ),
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
  offline = false,
  onOfflineSignIn,
}: {
  onSignIn: () => void;
  busy?: boolean;
  error?: string;
  onRetry?: () => void;
  offline?: boolean;
  onOfflineSignIn?: (username: string, password: string) => void;
}) {
  const modules = fr.modules.filter((entry) => entry.id !== 'overview');
  const offlineField = useRef<HTMLInputElement>(null);
  const [offlineUser, setOfflineUser] = useState('');
  const [offlinePassword, setOfflinePassword] = useState('');
  const [offlineError, setOfflineError] = useState('');
  const signInAction = () => {
    if (offline) {
      offlineField.current?.focus();
      return;
    }
    onSignIn();
  };
  const submitOffline = (event: FormEvent) => {
    event.preventDefault();
    if (!offlineUser.trim() || !offlinePassword) {
      setOfflineError(
        t('Saisissez un identifiant et un mot de passe de démonstration.'),
      );
      return;
    }
    setOfflineError('');
    onOfflineSignIn?.(offlineUser.trim(), offlinePassword);
  };
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-content">
        {fr.skip}
      </a>
      <header className="landing-bar">
        <a
          className="landing-brand"
          href="/"
          aria-label={t('LabSphere, accueil')}
        >
          <span className="brand-mark" aria-hidden="true">
            <FlaskConical size={18} strokeWidth={2} />
          </span>
          <span>
            <strong>LabSphere</strong>
            <small>{t('CAC · Université Cadi Ayyad')}</small>
          </span>
        </a>
        <nav className="landing-links" aria-label={t('Sections de la page')}>
          <a href="#modules">{t('Modules')}</a>
          <a href="#roles">{t('Rôles')}</a>
          <a href="#fonctionnement">{t('Fonctionnement')}</a>
        </nav>
        <button
          className="button button-primary"
          type="button"
          onClick={signInAction}
          disabled={busy}
        >
          <LogIn className="flip-rtl" size={16} aria-hidden="true" />{' '}
          {t('Se connecter')}
        </button>
        <LanguageSwitch />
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
                <RefreshCw size={14} aria-hidden="true" /> {t('Réessayer')}
              </button>
            )}
          </div>
        )}

        {offline && (
          <section className="offline-signin" aria-labelledby="offline-title">
            <span className="offline-signin-icon" aria-hidden="true">
              <WifiOff size={22} />
            </span>
            <div className="offline-signin-body">
              <h2 id="offline-title">{t('Mode hors ligne')}</h2>
              <p>
                {t(
                  'Le serveur LabSphere est injoignable. Connectez-vous avec un compte de démonstration local pour explorer l’application avec des données fictives. Aucun identifiant n’est envoyé ni vérifié par un serveur.',
                )}
              </p>
              <form className="offline-signin-form" onSubmit={submitOffline}>
                <label>
                  <span>{t('Identifiant de démonstration')}</span>
                  <input
                    ref={offlineField}
                    name="offline-username"
                    autoComplete="username"
                    value={offlineUser}
                    onChange={(event) => setOfflineUser(event.target.value)}
                    placeholder="demo-hors-ligne"
                  />
                </label>
                <label>
                  <span>{t('Mot de passe de démonstration')}</span>
                  <input
                    name="offline-password"
                    type="password"
                    autoComplete="current-password"
                    value={offlinePassword}
                    onChange={(event) => setOfflinePassword(event.target.value)}
                    placeholder="démo"
                  />
                </label>
                <button className="button button-primary" type="submit">
                  <LogIn className="flip-rtl" size={16} aria-hidden="true" />{' '}
                  {t('Se connecter hors ligne')}
                </button>
              </form>
              {offlineError && (
                <p className="offline-signin-error" role="alert">
                  {offlineError}
                </p>
              )}
              <ul className="offline-signin-facts">
                <li>
                  {t(
                    'Données fictives uniquement, aucune donnée réelle du laboratoire.',
                  )}
                </li>
                <li>
                  {t(
                    'Consultation seule : les modifications nécessitent le serveur.',
                  )}
                </li>
                <li>
                  {t(
                    'Dès que le serveur répond, l’application recharge les données réelles.',
                  )}
                </li>
              </ul>
            </div>
          </section>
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
              <ShieldCheck size={15} aria-hidden="true" />{' '}
              {t(
                'Centre d’Analyses et de Caractérisation · Université Cadi Ayyad',
              )}
            </p>
            <h1 id="home-title">
              {t('Le suivi des équipements du laboratoire')}
            </h1>
            <p className="home-lead">
              {t(
                'LabSphere réunit le registre des appareils, les maintenances, les étalonnages et les stocks du CAC. Chaque opération est datée, attribuée et consultable dans la fiche de vie de l’appareil.',
              )}
            </p>
            <div className="home-actions">
              <button
                className="button button-light"
                type="button"
                onClick={signInAction}
                disabled={busy}
              >
                {t('Se connecter à LabSphere')}{' '}
                <ArrowRight className="flip-rtl" size={16} />
              </button>
              <a className="button button-outline-light" href="#modules">
                {t('Découvrir les modules')}
              </a>
            </div>
          </div>
          <ul className="home-facts" aria-label={t('LabSphere en bref')}>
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
            <h2 id="home-modules">{t('Modules')}</h2>
            <p>{t('Tout le cycle de vie d’un appareil, au même endroit.')}</p>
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
            <h2 id="home-roles">{t('Un espace adapté à chaque rôle')}</h2>
            <p>
              {t(
                'Après connexion, chacun ne voit que les modules de son rôle et de son pôle.',
              )}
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
                    aria-label={t('Modules accessibles au rôle {role}', {
                      role: ROLE_LABELS[role],
                    })}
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
            <h2 id="home-steps">{t('Fonctionnement')}</h2>
            <p>
              {t(
                'Le même principe pour chaque appareil, du premier jour à la réforme.',
              )}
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
            <h2 id="home-cta">{t('Une étiquette QR sur chaque appareil')}</h2>
            <p>
              {t(
                'Scannez l’étiquette d’un appareil : après connexion, sa fiche de vie s’ouvre directement.',
              )}
            </p>
          </div>
          <button
            className="button button-light"
            type="button"
            onClick={signInAction}
            disabled={busy}
          >
            {t('Accéder à mon espace')}
          </button>
        </section>
      </main>

      <footer className="landing-footer">
        <span>
          {t(
            'LabSphere · Centre d’Analyses et de Caractérisation · Université Cadi Ayyad',
          )}
        </span>
        <span>{t('Environnement de développement')}</span>
      </footer>
    </div>
  );
}
