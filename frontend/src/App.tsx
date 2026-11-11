import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ChevronRight,
  FlaskConical,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import { CalibrationPage } from './CalibrationPage';
import { CommandPalette, type CommandItem } from './CommandPalette';
import { DashboardPage } from './DashboardPage';
import { DocumentsPage, NotificationsPage } from './DocumentsPage';
import { EquipmentSearch } from './EquipmentSearch';
import { EquipmentWorkspace } from './EquipmentWorkspace';
import { HealthPage } from './HealthPage';
import { LifeRecordPage } from './LifeRecordPage';
import { MaintenancePage } from './MaintenancePage';
import { ModuleIcon, moduleIcons } from './ModuleIcon';
import { OverviewPage } from './OverviewPage';
import { StockPage } from './StockPage';
import { fr } from './i18n/fr';
import { PageHeader, StatusBadge } from './ui';

type ModuleId = (typeof fr.modules)[number]['id'];

function readModule(): ModuleId {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('module');
  if (id === null && params.get('demo') !== 'true') return 'overview';
  return (fr.modules.find((entry) => entry.id === id)?.id ??
    'equipment') as ModuleId;
}

function readRecord() {
  const value = Number(
    new URLSearchParams(window.location.search).get('fiche'),
  );
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

const COLLAPSED_KEY = 'labsphere.sidebar.collapsed';

const navGroups = [
  { label: 'Pilotage', ids: ['overview', 'dashboard'] },
  {
    label: 'Laboratoire',
    ids: ['equipment', 'maintenance', 'calibration', 'stock'],
  },
  { label: 'Suivi', ids: ['document', 'notification'] },
];

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function readDemo() {
  return new URLSearchParams(window.location.search).get('demo') === 'true';
}

export function App() {
  const [selected, setSelected] = useState<ModuleId>(readModule);
  const [demo, setDemo] = useState(readDemo);
  const [record, setRecord] = useState(readRecord);
  const [pathname, setPathname] = useState(window.location.pathname);
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const healthPage = pathname.replace(/\/$/, '') === '/health';
  const module = fr.modules.find((entry) => entry.id === selected)!;

  const title = healthPage
    ? 'Santé de la plateforme'
    : selected === 'equipment' && record !== null
      ? 'Fiche de vie'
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

  const navigate = useCallback((id: string, withDemo = false) => {
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.hash = '';
    url.searchParams.set('module', id);
    url.searchParams.delete('fiche');
    if (withDemo) url.searchParams.set('demo', 'true');
    else url.searchParams.delete('demo');
    window.history.pushState({}, '', url);
    setSelected(id as ModuleId);
    setDemo(withDemo);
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
      {
        id: 'demo-record',
        label: 'Exemple fictif — fiche de vie et étiquette QR',
        detail: 'Ouvrir une fiche de vie de démonstration, sans API',
        group: 'Développement',
        icon: FlaskConical,
        run: () => openRecord(1, true),
      },
    ],
    [navigate, openRecord],
  );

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
          aria-label="Ouvrir la navigation"
          aria-expanded={navOpen}
          aria-controls="primary-navigation"
          onClick={() => setNavOpen(true)}
        >
          <Menu size={22} />
        </button>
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
        <button
          className="icon-button"
          type="button"
          aria-label="Ouvrir la palette de commandes"
          onClick={() => setPaletteOpen(true)}
        >
          <Search size={20} />
        </button>
      </header>

      {navOpen && (
        <button
          className="nav-scrim"
          type="button"
          aria-label="Fermer la navigation"
          onClick={() => setNavOpen(false)}
        />
      )}

      <aside className="sidebar" id="primary-navigation">
        <div className="sidebar-brand-row">
          <a
            className="brand"
            href="/?module=overview"
            title={collapsed ? fr.brand : undefined}
            onClick={(event) => {
              event.preventDefault();
              navigate('overview');
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <FlaskConical size={18} strokeWidth={2} />
            </span>
            <span className="brand-text">
              <strong>{fr.brand}</strong>
              <small>CAC · Université Cadi Ayyad</small>
            </span>
          </a>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label="Fermer la navigation"
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label={fr.navigation}>
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>
              {group.ids.map((id) => {
                const entry = fr.modules.find((item) => item.id === id)!;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    title={collapsed ? entry.name : undefined}
                    aria-current={
                      !healthPage && selected === entry.id ? 'page' : undefined
                    }
                    onClick={() => navigate(entry.id)}
                  >
                    <ModuleIcon name={entry.id} size={17} />
                    <span className="nav-text">{entry.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="nav-group">
            <p className="nav-label">Plateforme</p>
            <a
              href="/health"
              title={collapsed ? 'Santé de la plateforme' : undefined}
              aria-current={healthPage ? 'page' : undefined}
              onClick={() => setNavOpen(false)}
            >
              <ModuleIcon name="health" size={17} />
              <span className="nav-text">Santé de la plateforme</span>
            </a>
          </div>
        </nav>
        <button
          className="sidebar-toggle"
          type="button"
          aria-label={collapsed ? 'Déplier le menu' : 'Replier le menu'}
          aria-expanded={!collapsed}
          aria-controls="primary-navigation"
          title={`${collapsed ? 'Déplier' : 'Replier'} le menu (Ctrl+B)`}
          onClick={toggleCollapsed}
        >
          {collapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
          <span className="nav-text">Replier le menu</span>
        </button>
      </aside>

      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <nav className="breadcrumb" aria-label="Fil d’Ariane">
            <span>{fr.brand}</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong aria-current="page">{title}</strong>
          </nav>
          <div className="topbar-actions">
            <button
              className="palette-trigger"
              type="button"
              aria-label="Rechercher un module ou une action"
              onClick={() => setPaletteOpen(true)}
            >
              <Search size={15} />
              <span>Rechercher</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="environment">Développement</span>
            <span className="topbar-avatar" aria-hidden="true">
              CU
            </span>
          </div>
        </header>
        {healthPage ? (
          <div className="workspace" data-module="health">
            <HealthPage />
          </div>
        ) : selected === 'overview' ? (
          <div className="workspace workspace-home" data-module="overview">
            <OverviewPage onNavigate={navigate} />
          </div>
        ) : (
          <motion.div
            className="workspace"
            data-module={selected}
            key={selected}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {selected === 'dashboard' && (
              <DashboardPage
                demo={demo}
                onNavigate={(id) => navigate(id, demo)}
              />
            )}
            {selected === 'equipment' && record !== null && (
              <LifeRecordPage
                key={`${record}:${demo}`}
                id={record}
                demo={demo}
                onBack={() => navigate('equipment', demo)}
              />
            )}
            {selected === 'equipment' && record === null && (
              <>
                <PageHeader
                  eyebrow="MODULE · ÉQUIPEMENTS"
                  title={module.name}
                  description={module.detail}
                  icon={moduleIcons.equipment}
                  actions={
                    demo && (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => openRecord(1, true)}
                      >
                        Voir une fiche de vie d’exemple
                      </button>
                    )
                  }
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
                {demo ? (
                  <EquipmentSearch />
                ) : (
                  <EquipmentWorkspace onOpenRecord={openRecord} />
                )}
              </>
            )}
            {selected === 'maintenance' && <MaintenancePage />}
            {selected === 'calibration' && <CalibrationPage />}
            {selected === 'stock' && <StockPage />}
            {selected === 'document' && <DocumentsPage />}
            {selected === 'notification' && <NotificationsPage />}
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
