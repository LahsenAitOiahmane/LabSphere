import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ChevronRight,
  FlaskConical,
  LoaderCircle,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { CalibrationPage } from './CalibrationPage';
import { AuditPage } from './AuditPage';
import { CommandPalette, type CommandItem } from './CommandPalette';
import { DashboardPage } from './DashboardPage';
import { DocumentsPage, NotificationsPage } from './DocumentsPage';
import { EquipmentSearch } from './EquipmentSearch';
import { EquipmentWorkspace } from './EquipmentWorkspace';
import { HealthPage } from './HealthPage';
import { LandingPage } from './LandingPage';
import { LifeRecordPage } from './LifeRecordPage';
import { MaintenancePage } from './MaintenancePage';
import { ModuleIcon, moduleIcons } from './ModuleIcon';
import { StockPage } from './StockPage';
import { UserMenu } from './UserMenu';
import { LanguageSwitch } from './LanguageSwitch';
import { fr } from './i18n/fr';
import {
  ROLE_LABELS,
  ROLES,
  canAccess,
  homeModule,
  primaryRole,
} from './permissions';
import { EmptyState, PageHeader, StatusBadge } from './ui';
import { useSession } from './useSession';

import { t } from './i18n';
const MODULE_IDS = fr.modules
  .map((entry) => entry.id as string)
  .filter((id) => id !== 'overview');

/** The module named in the URL, or null to use the person's home module. */
function readModule(): string | null {
  const id = new URLSearchParams(window.location.search).get('module');
  return id && MODULE_IDS.includes(id) ? id : null;
}

function readRecord() {
  const value = Number(
    new URLSearchParams(window.location.search).get('fiche'),
  );
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function readDemo() {
  return new URLSearchParams(window.location.search).get('demo') === 'true';
}

const COLLAPSED_KEY = 'labsphere.sidebar.collapsed';

const navGroups = [
  { label: t('Pilotage'), ids: ['dashboard'] },
  {
    label: t('Laboratoire'),
    ids: ['equipment', 'maintenance', 'calibration', 'stock'],
  },
  { label: t('Suivi'), ids: ['document', 'notification', 'audit'] },
];

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function App() {
  const session = useSession();
  const [selected, setSelected] = useState<string | null>(readModule);
  const [demo, setDemo] = useState(readDemo);
  const [record, setRecord] = useState(readRecord);
  const [pathname, setPathname] = useState(window.location.pathname);
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const healthPage = pathname.replace(/\/$/, '') === '/health';

  const signedIn = session.status === 'authenticated';
  const offline = signedIn && session.offline === true;
  const workspaceOpen = demo || signedIn;
  // Demonstration mode shows every screen with fictitious data only; the
  // offline APK session reuses the same mock screens and the mock API layer.
  const mockMode = demo || offline;
  const roles = useMemo(
    () => (demo || offline ? [...ROLES] : session.roles),
    [demo, offline, session.roles],
  );
  const role = primaryRole(roles);
  const home = homeModule(roles);
  const current = selected ?? home;
  const allowed = canAccess(current, roles);
  const module = fr.modules.find((entry) => entry.id === current)!;

  const title = !workspaceOpen
    ? t('Suivi des équipements du CAC')
    : healthPage
      ? t('Santé de la plateforme')
      : current === 'equipment' && record !== null
        ? t('Fiche de vie')
        : module.name;

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      try {
        window.localStorage.setItem(COLLAPSED_KEY, String(!value));
      } catch {
        // Preference only: the menu still works without storage.
      }
      return !value;
    });
  }, []);

  /** Opens a module; demonstration mode is kept unless told otherwise. */
  const navigate = useCallback((id: string, withDemo?: boolean) => {
    const keepDemo = withDemo ?? readDemo();
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.hash = '';
    url.searchParams.set('module', id);
    url.searchParams.delete('fiche');
    if (keepDemo) url.searchParams.set('demo', 'true');
    else url.searchParams.delete('demo');
    window.history.pushState({}, '', url);
    setSelected(MODULE_IDS.includes(id) ? id : null);
    setDemo(keepDemo);
    setRecord(null);
    setPathname('/');
    setNavOpen(false);
    setPaletteOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.getElementById('content')?.focus();
  }, []);

  const openRecord = useCallback((id: number, withDemo = false) => {
    const url = new URL('/', window.location.origin);
    url.searchParams.set('module', 'equipment');
    url.searchParams.set('fiche', String(id));
    if (withDemo) url.searchParams.set('demo', 'true');
    window.history.pushState({}, '', url);
    setSelected('equipment');
    setDemo(withDemo);
    setRecord(id);
    setPathname('/');
    setNavOpen(false);
    setPaletteOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.getElementById('content')?.focus();
  }, []);

  useEffect(() => {
    function sync() {
      setSelected(readModule());
      setDemo(readDemo());
      setRecord(readRecord());
      setPathname(window.location.pathname);
      setNavOpen(false);
      setPaletteOpen(false);
    }
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    document.title = `${title} · LabSphere`;
  }, [title]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
      if (key === 'b') {
        event.preventDefault();
        toggleCollapsed();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleCollapsed]);

  const commandItems: CommandItem[] = useMemo(
    () => [
      ...fr.modules
        .filter((entry) => canAccess(entry.id, roles))
        .map((entry) => ({
          id: entry.id,
          label: entry.name,
          detail: entry.detail,
          group: t('Module'),
          icon: moduleIcons[entry.id] ?? FlaskConical,
          run: () => navigate(entry.id),
        })),
      ...(canAccess('health', roles)
        ? [
            {
              id: 'health',
              label: t('Santé de la plateforme'),
              detail: t('Disponibilité des services et de la gateway'),
              group: t('Plateforme'),
              icon: Activity,
              run: () => {
                window.location.href = '/health';
              },
            },
          ]
        : []),
      {
        id: 'demo',
        label: t('Exemples fictifs — équipements'),
        detail: t('Ouvrir la recherche de démonstration, sans API'),
        group: t('Démonstration'),
        icon: FlaskConical,
        run: () => navigate('equipment', true),
      },
      {
        id: 'demo-record',
        label: t('Exemple fictif — fiche de vie et étiquette QR'),
        detail: t('Ouvrir une fiche de vie de démonstration, sans API'),
        group: t('Démonstration'),
        icon: FlaskConical,
        run: () => openRecord(1, true),
      },
    ],
    [navigate, openRecord, roles],
  );

  /* ------------------------------------------------ before signing in */

  if (!workspaceOpen) {
    if (session.status === 'loading') {
      return (
        <div className="app-splash" role="status" aria-live="polite">
          <span className="brand-mark" aria-hidden="true">
            <FlaskConical size={20} strokeWidth={2} />
          </span>
          <LoaderCircle className="spin" size={18} aria-hidden="true" />
          <span>{t('Chargement de LabSphere…')}</span>
        </div>
      );
    }
    if (healthPage) {
      return (
        <div className="landing">
          <header className="landing-bar">
            <a className="landing-brand" href="/">
              <span className="brand-mark" aria-hidden="true">
                <FlaskConical size={18} strokeWidth={2} />
              </span>
              <span>
                <strong>LabSphere</strong>
                <small>{t('CAC · Université Cadi Ayyad')}</small>
              </span>
            </a>
            <LanguageSwitch />
          </header>
          <main className="landing-main" id="content" tabIndex={-1}>
            <HealthPage />
          </main>
        </div>
      );
    }
    const offlineLanding =
      session.status === 'anonymous' && session.offline === true;
    return (
      <LandingPage
        onSignIn={session.signIn}
        error={session.status === 'error' ? session.error : undefined}
        onRetry={session.retry}
        offline={offlineLanding}
        onOfflineSignIn={
          offlineLanding
            ? (username) => session.signInOffline(username)
            : undefined
        }
      />
    );
  }

  /* --------------------------------------------- signed-in workspace */

  const profile = session.status === 'authenticated' ? session.profile : null;
  const displayName = demo
    ? t('Visiteur démonstration')
    : offline
      ? (profile?.name ?? t('Compte hors ligne'))
      : (profile?.name ?? t('Utilisateur LabSphere'));
  const signOut = () => {
    if (demo) window.location.assign('/');
    else session.signOut();
  };
  const goHome = () => navigate(home);

  return (
    <div
      className={[
        'app-shell',
        navOpen && 'nav-open',
        collapsed && 'sidebar-collapsed',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <a className="skip-link" href="#content">
        {fr.skip}
      </a>

      <header className="mobile-bar">
        <button
          className="icon-button mobile-menu"
          type="button"
          aria-label={t('Ouvrir la navigation')}
          aria-expanded={navOpen}
          aria-controls="primary-navigation"
          onClick={() => setNavOpen(true)}
        >
          <Menu size={22} />
        </button>
        <a
          className="mobile-brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            goHome();
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <FlaskConical size={20} />
          </span>
          LabSphere
        </a>
        <button
          className="icon-button"
          type="button"
          aria-label={t('Ouvrir la palette de commandes')}
          onClick={() => setPaletteOpen(true)}
        >
          <Search size={20} />
        </button>
      </header>

      {navOpen && (
        <button
          className="nav-scrim"
          type="button"
          aria-label={t('Fermer la navigation')}
          onClick={() => setNavOpen(false)}
        />
      )}

      <aside className="sidebar" id="primary-navigation">
        <div className="sidebar-brand-row">
          <a
            className="brand"
            href="/"
            title={collapsed ? fr.brand : undefined}
            onClick={(event) => {
              event.preventDefault();
              goHome();
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <FlaskConical size={18} strokeWidth={2} />
            </span>
            <span className="brand-text">
              <strong>{fr.brand}</strong>
              <small>{t('CAC · Université Cadi Ayyad')}</small>
            </span>
          </a>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label={t('Fermer la navigation')}
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label={fr.navigation}>
          {navGroups.map((group) => {
            const ids = group.ids.filter((id) => canAccess(id, roles));
            if (ids.length === 0) return null;
            return (
              <div className="nav-group" key={group.label}>
                <p className="nav-label">{group.label}</p>
                {ids.map((id) => {
                  const entry = fr.modules.find((item) => item.id === id)!;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      title={collapsed ? entry.name : undefined}
                      aria-current={
                        !healthPage && current === entry.id ? 'page' : undefined
                      }
                      onClick={() => navigate(entry.id)}
                    >
                      <ModuleIcon name={entry.id} size={17} />
                      <span className="nav-text">{entry.name}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          {canAccess('health', roles) && (
            <div className="nav-group">
              <p className="nav-label">{t('Plateforme')}</p>
              <a
                href="/health"
                title={collapsed ? t('Santé de la plateforme') : undefined}
                aria-current={healthPage ? 'page' : undefined}
                onClick={() => setNavOpen(false)}
              >
                <ModuleIcon name="health" size={17} />
                <span className="nav-text">{t('Santé de la plateforme')}</span>
              </a>
            </div>
          )}
        </nav>
        <button
          className="sidebar-toggle"
          type="button"
          aria-label={collapsed ? t('Déplier le menu') : t('Replier le menu')}
          aria-expanded={!collapsed}
          aria-controls="primary-navigation"
          title={
            collapsed
              ? t('Déplier le menu (Ctrl+B)')
              : t('Replier le menu (Ctrl+B)')
          }
          onClick={toggleCollapsed}
        >
          {collapsed ? (
            <PanelLeftOpen className="flip-rtl" size={17} />
          ) : (
            <PanelLeftClose className="flip-rtl" size={17} />
          )}
          <span className="nav-text">{t('Replier le menu')}</span>
        </button>
        {navOpen && (
          <div className="sidebar-account">
            <div className="sidebar-account-text">
              <strong>{displayName}</strong>
              <small>
                {demo
                  ? t('Démonstration')
                  : offline
                    ? t('Hors ligne')
                    : role
                      ? ROLE_LABELS[role]
                      : t('Sans rôle')}
              </small>
            </div>
            <button
              className="sidebar-signout"
              type="button"
              onClick={() => {
                setNavOpen(false);
                signOut();
              }}
            >
              <LogOut className="flip-rtl" size={15} aria-hidden="true" />
              {demo
                ? t('Quitter la démonstration')
                : offline
                  ? t('Quitter le mode hors ligne')
                  : t('Se déconnecter')}
            </button>
          </div>
        )}
      </aside>

      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <nav className="breadcrumb" aria-label={t('Fil d’Ariane')}>
            <span>{fr.brand}</span>
            <ChevronRight className="flip-rtl" size={14} aria-hidden="true" />
            <strong aria-current="page">{title}</strong>
          </nav>
          <div className="topbar-actions">
            <button
              className="palette-trigger"
              type="button"
              aria-label={t('Rechercher un module ou une action')}
              onClick={() => setPaletteOpen(true)}
            >
              <Search size={15} />
              <span>{t('Rechercher')}</span>
              <kbd>Ctrl K</kbd>
            </button>
            {demo ? (
              <StatusBadge tone="warning">{t('Démonstration')}</StatusBadge>
            ) : offline ? (
              <StatusBadge tone="warning">
                {t('Hors ligne — données fictives')}
              </StatusBadge>
            ) : (
              <span className="environment">{t('Développement')}</span>
            )}
            <LanguageSwitch />
            <UserMenu
              name={displayName}
              role={role}
              poles={profile?.poles ?? []}
              demo={demo}
              offline={offline}
              onSignOut={signOut}
            />
          </div>
        </header>
        {offline && (
          <div className="offline-banner" role="status">
            <WifiOff size={16} aria-hidden="true" />
            <span>
              {t(
                'Mode hors ligne : données fictives de démonstration, consultation seule. Les données réelles reviennent dès que le serveur répond.',
              )}
            </span>
          </div>
        )}
        {healthPage ? (
          <div className="workspace" data-module="health">
            <HealthPage />
          </div>
        ) : !allowed ? (
          <div className="workspace" data-module={current}>
            <EmptyState
              icon={Lock}
              title={t('Accès non autorisé')}
              description={
                role
                  ? t(
                      'Le module {name} n’est pas disponible pour le rôle {role}. Le serveur refuserait de toute façon ces données.',
                      { name: module.name, role: ROLE_LABELS[role] },
                    )
                  : t(
                      'Votre compte n’a pas encore de rôle LabSphere. Demandez à la Direction de vous en attribuer un.',
                    )
              }
              action={
                role && (
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={goHome}
                  >
                    {t('Revenir à mon espace')}
                  </button>
                )
              }
            />
          </div>
        ) : (
          <motion.div
            className="workspace"
            data-module={current}
            key={current}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {current === 'dashboard' && (
              <DashboardPage demo={mockMode} onNavigate={navigate} />
            )}
            {current === 'equipment' && record !== null && (
              <LifeRecordPage
                key={`${record}:${mockMode}`}
                id={record}
                demo={mockMode}
                onBack={() => navigate('equipment', demo)}
              />
            )}
            {current === 'equipment' && record === null && (
              <>
                <PageHeader
                  title={module.name}
                  description={module.detail}
                  icon={moduleIcons.equipment}
                  actions={
                    mockMode && (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => openRecord(1, true)}
                      >
                        {t('Voir une fiche de vie d’exemple')}
                      </button>
                    )
                  }
                  meta={
                    offline ? (
                      <StatusBadge tone="warning">
                        {t('Mode hors ligne — jeu d’exemples fictifs')}
                      </StatusBadge>
                    ) : demo ? (
                      <StatusBadge tone="warning">
                        {t('Jeu d’exemples fictifs · aucune API appelée')}
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="success">
                        {t('Registre connecté à PostgreSQL')}
                      </StatusBadge>
                    )
                  }
                />
                {mockMode ? (
                  <EquipmentSearch />
                ) : (
                  <EquipmentWorkspace onOpenRecord={openRecord} />
                )}
              </>
            )}
            {current === 'maintenance' && <MaintenancePage />}
            {current === 'calibration' && <CalibrationPage />}
            {current === 'stock' && <StockPage />}
            {current === 'document' && <DocumentsPage demo={mockMode} />}
            {current === 'notification' && (
              <NotificationsPage demo={mockMode} />
            )}
            {current === 'audit' &&
              (mockMode ? (
                <EmptyState
                  icon={Activity}
                  title={t('Journal d’audit')}
                  description={t(
                    'Connectez-vous pour consulter les preuves réelles.',
                  )}
                />
              ) : (
                <AuditPage />
              ))}
          </motion.div>
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        items={commandItems}
        onClose={closePalette}
      />
    </div>
  );
}
