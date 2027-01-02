import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { ROLE_LABELS, ROLE_SUMMARIES, type Role } from './permissions';

import { t } from './i18n';
function initials(name: string) {
  const parts = name
    .replace(/[^\p{L}\p{N} -]/gu, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  const letters =
    parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

export function UserMenu({
  name,
  role,
  poles,
  demo = false,
  offline = false,
  onSignOut,
}: {
  name: string;
  role: Role | null;
  poles: string[];
  demo?: boolean;
  offline?: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const roleLabel = role ? ROLE_LABELS[role] : t('Sans rôle');

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={root}>
      <button
        ref={trigger}
        className="user-menu-trigger"
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t('Compte : {name}, {roleLabel}', {
          name: name,
          roleLabel: roleLabel,
        })}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="user-avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="user-menu-text" aria-hidden="true">
          <strong>{name}</strong>
          <small>
            {demo ? t('Démonstration') : offline ? t('Hors ligne') : roleLabel}
          </small>
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="user-menu-panel" id={menuId}>
          <div className="user-menu-identity">
            <span className="user-avatar user-avatar-large" aria-hidden="true">
              {initials(name)}
            </span>
            <div>
              <strong>{name}</strong>
              <span className="user-role-badge" data-role={role ?? undefined}>
                {roleLabel}
              </span>
            </div>
          </div>
          {role && <p className="user-menu-summary">{ROLE_SUMMARIES[role]}</p>}
          <dl className="user-menu-facts">
            <div>
              <dt>{t('Pôle')}</dt>
              <dd>
                {role === 'DIRECTEUR' || role === 'QUALITE'
                  ? t('Tous les pôles')
                  : poles.length > 0
                    ? poles.join(', ')
                    : t('Aucun pôle attribué')}
              </dd>
            </div>
          </dl>
          <button
            className="user-menu-signout"
            type="button"
            onClick={() => {
              setOpen(false);
              onSignOut();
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
    </div>
  );
}
