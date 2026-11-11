import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Command,
  FlaskConical,
  LoaderCircle,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import { CalibrationPage } from './CalibrationPage';
import { CommandPalette, type CommandItem } from './CommandPalette';
import { DocumentsPage, NotificationsPage } from './DocumentsPage';
import { EquipmentSearch } from './EquipmentSearch';
import { EquipmentWorkspace } from './EquipmentWorkspace';
import { HealthPage } from './HealthPage';
import { MaintenancePage } from './MaintenancePage';
import { ModuleIcon, moduleIcons } from './ModuleIcon';
import { OverviewPage } from './OverviewPage';
import { StockPage } from './StockPage';
import { fr } from './i18n/fr';
import { PageHeader, StatusBadge } from './ui';
import { useSession } from './useSession';

type ModuleId = (typeof fr.modules)[number]['id'];

function readModule(): ModuleId {
  const id = new URLSearchParams(window.location.search).get('module');
  return (fr.modules.find((entry) => entry.id === id)?.id ??
    'equipment') as ModuleId;
}

function readDemo() {
  return new URLSearchParams(window.location.search).get('demo') === 'true';
}

export function App() {
  const [selected, setSelected] = useState<ModuleId>(readModule);
  const [demo, setDemo] = useState(readDemo);
  const [pathname, setPathname] = useState(window.location.pathname);
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 860px)').matches,
  );
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasNavOpen = useRef(false);
  const session = useSession();
  const authenticated = session.status === 'authenticated';
  const sessionPending = session.status === 'loading';
  const drawerOpen = authenticated && navOpen;
  const sessionAction =
    session.status === 'error' ? session.retry : session.signIn;
  const sessionLabel =
    session.status === 'error' ? 'Réessayer' : 'Se connecter';
  const healthPage = pathname.replace(/\/$/, '') === '/health';
  const module = fr.modules.find((entry) => entry.id === selected)!;

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  const navigate = useCallback((id: string, withDemo = false) => {
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.hash = '';
    url.searchParams.set('module', id);
    if (withDemo) url.searchParams.set('demo', 'true');
    else url.searchParams.delete('demo');
    window.history.pushState({}, '', url);
    setSelected(id as ModuleId);
    setDemo(withDemo);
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
      setPathname(window.location.pathname);
      setNavOpen(false);
      setPaletteOpen(false);
    }
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 860px)');
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setNavOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navOpen]);

  useEffect(() => {
    if (!drawerOpen || !isMobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen, isMobile]);

  useEffect(() => {
    if (isMobile && drawerOpen) closeButtonRef.current?.focus();
    else if (isMobile && !navOpen && wasNavOpen.current)
      menuButtonRef.current?.focus();
    wasNavOpen.current = navOpen;
  }, [drawerOpen, isMobile, navOpen]);

  useEffect(() => {
    document.title = `${healthPage ? 'Santé de la plateforme' : module.name} · LabSphere`;
  }, [healthPage, module.name]);

  useEffect(() => {
    if (!authenticated) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated]);

  const commandItems: CommandItem[] = useMemo(
    () => [
      ...fr.modules.map((entry) => ({
        id: entry.id,
        label: entry.name,
        detail: entry.detail,
        group: 'Module',
        icon: moduleIcons[entry.id] ?? FlaskConical,
        run: () => navigate(entry.id),
      })),
      {
        id: 'health',
        label: 'Santé de la plateforme',
        detail: 'Disponibilité des services et de la gateway',
        group: 'Plateforme',
        icon: Activity,
        run: () => {
          window.location.href = '/health';
        },
      },
      {
        id: 'demo',
        label: 'Exemples fictifs — équipements',
        detail: 'Ouvrir la recherche de démonstration, sans API',
        group: 'Développement',
        icon: FlaskConical,
        run: () => navigate('equipment', true),
      },
    ],
    [navigate],
  );

  return (
    <div
      className={`app-shell ${authenticated ? '' : 'app-shell-public'} ${
        drawerOpen ? 'nav-open' : ''
      }`}
    >
      <a className="skip-link" href="#content">
        {fr.skip}
      </a>

      <header className="mobile-bar">
        {authenticated ? (
          <button
            ref={menuButtonRef}
            className="icon-button mobile-menu"
            type="button"
            aria-label="Ouvrir la navigation"
            aria-expanded={drawerOpen}
            aria-controls="primary-navigation"
            onClick={() => setNavOpen(true)}
          >
            <Menu size={22} />
          </button>
        ) : (
          <span className="mobile-session" aria-hidden="true">
            <ShieldCheck size={18} />
          </span>
        )}
        <a
          className="mobile-brand"
          href="/?module=overview"
          onClick={(event) => {
            event.preventDefault();
            navigate('overview');
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <FlaskConical size={20} />
          </span>
          LabSphere
        </a>
        {authenticated ? (
          <button
            className="icon-button"
            type="button"
            aria-label="Ouvrir la palette de commandes"
            onClick={() => setPaletteOpen(true)}
          >
            <Search size={20} />
          </button>
        ) : sessionPending ? (
          <span
            className="session-status"
            aria-label="Vérification de la session"
          >
            <LoaderCircle className="spin" size={16} />
          </span>
        ) : (
          <button
            className="button button-primary button-small mobile-login"
            type="button"
            onClick={sessionAction}
          >
            <LogIn size={15} />
            {session.status === 'error' ? 'Réessayer' : 'Connexion'}
          </button>
        )}
      </header>

      {drawerOpen && isMobile && (
        <button
          className="nav-scrim"
          type="button"
          aria-label="Fermer la navigation"
          onClick={() => setNavOpen(false)}
        />
      )}

      {authenticated && (
        <aside
          className="sidebar"
          id="primary-navigation"
          aria-hidden={isMobile && !navOpen ? true : undefined}
          inert={isMobile && !navOpen ? true : undefined}
        >
          <div className="sidebar-brand-row">
            <a
              className="brand"
              href="/?module=overview"
              onClick={(event) => {
                event.preventDefault();
                navigate('overview');
              }}
            >
              <span className="brand-mark" aria-hidden="true">
                <FlaskConical size={22} />
              </span>
              {fr.brand}
            </a>
            <button
              ref={closeButtonRef}
              className="icon-button sidebar-close"
              type="button"
              aria-label="Fermer le menu"
              onClick={() => setNavOpen(false)}
            >
              <X size={20} />
            </button>
          </div>
          <p className="institution">{fr.institution}</p>
          <p className="nav-label">ESPACE LABORATOIRE</p>
          <nav aria-label={fr.navigation}>
            {fr.modules.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-current={
                  !healthPage && selected === entry.id ? 'page' : undefined
                }
                onClick={() => navigate(entry.id)}
              >
                <ModuleIcon name={entry.id} />
                <span>{entry.name}</span>
              </button>
            ))}
            <a
              href="/health"
              aria-current={healthPage ? 'page' : undefined}
              onClick={() => setNavOpen(false)}
            >
              <ModuleIcon name="health" />
              <span>Santé de la plateforme</span>
            </a>
          </nav>
          <div className="sidebar-card">
            <span className="sidebar-card-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>4 services connectés</strong>
              <small>Gateway authentifiée · Keycloak</small>
            </div>
          </div>
          <div className="sidebar-footer">
            <span className="lab-avatar">CU</span>
            <div>
              <strong>CAC · UCA</strong>
              <span>Espace de travail du laboratoire</span>
            </div>
            <button
              className="icon-button sidebar-signout"
              type="button"
              aria-label="Se déconnecter"
              onClick={session.signOut}
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>
      )}

      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <span className="breadcrumb">
            Espace de travail <span aria-hidden="true">/</span>{' '}
            <strong>
              {healthPage ? 'Santé de la plateforme' : module.name}
            </strong>
          </span>
          <div className="topbar-actions">
            {authenticated ? (
              <button
                className="palette-trigger"
                type="button"
                aria-label="Rechercher un module ou une action"
                onClick={() => setPaletteOpen(true)}
              >
                <Search size={16} />
                <span>Rechercher…</span>
                <kbd>
                  <Command size={12} /> K
                </kbd>
              </button>
            ) : sessionPending ? (
              <span className="session-status">
                <LoaderCircle className="spin" size={14} />
                Vérification…
              </span>
            ) : (
              <button
                className="button button-primary button-small"
                type="button"
                onClick={sessionAction}
              >
                <LogIn size={15} />
                {sessionLabel}
              </button>
            )}
            <span className="environment">{fr.environment}</span>
            {authenticated && (
              <span className="topbar-avatar" aria-hidden="true">
                CU
              </span>
            )}
          </div>
        </header>

        {healthPage ? (
          <div className="workspace">
            <HealthPage />
          </div>
        ) : selected === 'overview' ? (
          <OverviewPage onNavigate={navigate} />
        ) : (
          <motion.div
            className="workspace"
            key={selected}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {selected === 'equipment' && (
              <>
                <PageHeader
                  eyebrow="MODULE · ÉQUIPEMENTS"
                  title={module.name}
                  description={module.detail}
                  icon={moduleIcons.equipment}
                  meta={
                    demo ? (
                      <StatusBadge tone="warning">
                        Jeu d’exemples fictifs · aucune API appelée
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="success">
                        Registre connecté à PostgreSQL
                      </StatusBadge>
                    )
                  }
                />
                {demo ? <EquipmentSearch /> : <EquipmentWorkspace />}
              </>
            )}
            {selected === 'maintenance' && <MaintenancePage />}
            {selected === 'calibration' && <CalibrationPage />}
            {selected === 'stock' && <StockPage />}
            {selected === 'document' && (
              <AuthGate moduleName="Documents">
                {() => <DocumentsPage />}
              </AuthGate>
            )}
            {selected === 'notification' && (
              <AuthGate moduleName="Notifications">
                {() => <NotificationsPage />}
              </AuthGate>
            )}
          </motion.div>
        )}
      </main>

      {authenticated && (
        <CommandPalette
          open={paletteOpen}
          items={commandItems}
          onClose={closePalette}
        />
      )}
    </div>
  );
}
