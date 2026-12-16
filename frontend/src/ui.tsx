/* eslint-disable react-refresh/only-export-components -- shared design-system primitives live with their components. */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FlaskConical,
  Lock,
  RefreshCw,
  X,
  type LucideIcon,
} from 'lucide-react';
import { subject } from './auth';
import { ApiError } from './gateway';

import { locale, t } from './i18n';
export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

const ACCOUNT_SUBJECT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * People are recorded by their Keycloak subject. Without a user directory
 * API, show "Vous" for the signed-in person and a short readable account
 * reference for others, never the raw identifier.
 */
export function formatPerson(value: string | null | undefined, empty = '—') {
  if (!value) return empty;
  if (!ACCOUNT_SUBJECT.test(value)) return value;
  if (value === subject()) return t('Vous');
  return t('Compte {slice}', { slice: value.slice(0, 8) });
}

export function formatNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(locale(), {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date =
    value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(locale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Page title banner. The module photo and colour come from the surrounding
 * `.workspace[data-module]` in CSS, so every page gets its identity without
 * passing images around. `eyebrow` is accepted for compatibility only.
 */
export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  meta,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        <div className="page-title-row">
          {Icon && (
            <span className="page-header-icon" aria-hidden="true">
              <Icon size={22} strokeWidth={1.8} />
            </span>
          )}
          <h1>{title}</h1>
        </div>
        <p className="page-description">{description}</p>
        {meta && <div className="page-meta">{meta}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export function StatusBadge({
  tone = 'neutral',
  children,
  dot = true,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span className={cx('status-badge', `status-${tone}`)}>
      {dot && <span className="status-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function CopyButton({
  value,
  label = t('Copier'),
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-button"
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText(value)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          })
          .catch(() => setCopied(false));
      }}
      aria-label={`${label} ${value}`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? t('Copié') : label}</span>
    </button>
  );
}

export function ProblemPanel({
  error,
  title,
  onRetry,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}) {
  const apiError = error instanceof ApiError ? error : undefined;
  const permission = apiError?.status === 403;
  const session = apiError?.status === 401;
  const message =
    error instanceof Error
      ? error.message
      : t('Le chargement a échoué. Réessayez dans quelques instants.');
  const heading =
    title ??
    (permission
      ? t('Accès non autorisé')
      : session
        ? t('Session expirée')
        : t('Impossible de charger les données'));
  const fieldErrors = Object.entries(apiError?.fieldErrors ?? {});
  return (
    <section
      className={cx('problem-panel', permission && 'problem-permission')}
      role="alert"
    >
      <span className="problem-icon" aria-hidden="true">
        {permission ? <Lock size={22} /> : <AlertTriangle size={22} />}
      </span>
      <div className="problem-copy">
        <h2>{heading}</h2>
        <p>{message}</p>
        {fieldErrors.length > 0 && (
          <ul className="problem-fields">
            {fieldErrors.map(([field, detail]) => (
              <li key={field}>
                <strong>{field}</strong> — <span>{detail}</span>
              </li>
            ))}
          </ul>
        )}
        {apiError?.traceId && (
          <p className="problem-trace">
            {t('Identifiant de requête')} <code>{apiError.traceId}</code>
            <CopyButton value={apiError.traceId} />
          </p>
        )}
        {(onRetry || session) && (
          <div className="problem-actions">
            {onRetry && (
              <button
                className="button button-secondary"
                type="button"
                onClick={onRetry}
              >
                <RefreshCw size={16} /> {t('Réessayer')}
              </button>
            )}
            {session && (
              <a className="button button-primary" href="/">
                {t('Recharger la session')}
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={26} strokeWidth={1.5} />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function SkeletonTable({
  columns = 6,
  rows = 5,
  label = t('Chargement des données…'),
}: {
  columns?: number;
  rows?: number;
  label?: string;
}) {
  return (
    <div className="skeleton-table" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      <div className="skeleton-head" aria-hidden="true">
        {Array.from({ length: columns }, (_, index) => (
          <span key={index} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div className="skeleton-row" aria-hidden="true" key={row}>
          {Array.from({ length: columns }, (_, column) => (
            <span
              key={column}
              style={{ inlineSize: `${52 + ((row + column) % 4) * 12}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  size,
  total,
  onPage,
  busy = false,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  busy?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <nav className="pagination" aria-label={t('Pagination des résultats')}>
      <p>
        <strong>{formatNumber(total)}</strong>{' '}
        {total > 1
          ? t('résultats · page {page} sur {pages}', { page, pages })
          : t('résultat · page {page} sur {pages}', { page, pages })}
      </p>
      <div className="pagination-actions">
        <button
          className="button button-secondary"
          type="button"
          disabled={busy || page <= 1}
          onClick={() => onPage(page - 1)}
        >
          {t('Précédent')}
        </button>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy || page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {t('Suivant')}
        </button>
      </div>
    </nav>
  );
}

export function MockBanner({
  module,
  detail,
}: {
  module: string;
  detail: string;
}) {
  return (
    <aside
      className="mock-banner"
      aria-label={t('Données fictives {module}', { module })}
    >
      <span className="mock-icon" aria-hidden="true">
        <FlaskConical size={20} />
      </span>
      <div>
        <strong>
          {t('{module} · maquette explicitement fictive', { module })}
        </strong>
        <p>{detail}</p>
      </div>
      <span className="mock-tag">MOCK</span>
    </aside>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <article className={cx('metric-card', `metric-${tone}`)}>
      <span className="metric-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !panel.current) return;
      const focusable = panel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className={cx('drawer', wide && 'drawer-wide')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        ref={panel}
      >
        <header className="drawer-header">
          <div>
            <h2 id="drawer-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            aria-label={t('Fermer le panneau')}
            ref={close}
          >
            <X size={20} />
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx('field', error && 'field-error')}>
      <span>{label}</span>
      {children}
      {hint && !error && <small>{hint}</small>}
      {error && <small role="alert">{error}</small>}
    </label>
  );
}

export function Toolbar({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-filters">{children}</div>
      {actions && <div className="toolbar-actions">{actions}</div>}
    </div>
  );
}

export function DataTable({
  caption,
  head,
  children,
}: {
  caption: string;
  head: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="data-table-wrap">
      <table className="data-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>{head}</thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-label={
            tab.count !== undefined ? `${tab.label} ${tab.count}` : tab.label
          }
          className={cx('tab', active === tab.id && 'tab-active')}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count !== undefined && <span>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function InlineNotice({
  tone = 'info',
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return <p className={cx('inline-notice', `notice-${tone}`)}>{children}</p>;
}

export function ProgressBar({
  value,
  max,
  tone = 'success',
  label,
}: {
  value: number;
  max: number;
  tone?: Tone;
  label: string;
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cx('progress', `progress-${tone}`)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <span style={{ inlineSize: `${percent}%` }} />
    </div>
  );
}

export const toneForLevel: Record<string, Tone> = {
  NORMAL: 'success',
  FAIBLE: 'warning',
  CRITIQUE: 'danger',
};

export const toneForInterventionStatus: Record<string, Tone> = {
  DECLAREE: 'info',
  PRISE_EN_CHARGE: 'warning',
  EN_COURS: 'warning',
  RESOLUE: 'info',
  VALIDEE: 'success',
  ANNULEE: 'neutral',
};

export const toneForCalibrationStatus: Record<string, Tone> = {
  BROUILLON: 'neutral',
  SAISI: 'info',
  EN_VALIDATION: 'warning',
  VALIDE: 'success',
  NON_CONFORME: 'danger',
};

export const toneForGravity: Record<string, Tone> = {
  MINEURE: 'info',
  MAJEURE: 'warning',
  CRITIQUE: 'danger',
};

export const toneForNcStatus: Record<string, Tone> = {
  OUVERTE: 'danger',
  EN_ANALYSE: 'warning',
  ACTIONS_EN_COURS: 'warning',
  VERIFICATION: 'info',
  CLOTUREE: 'success',
};

export type StyleWithSpotlight = CSSProperties & {
  '--spot-x'?: string;
  '--spot-y'?: string;
};
