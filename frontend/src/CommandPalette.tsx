import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Search, type LucideIcon } from 'lucide-react';
import { cx } from './ui';

import { t } from './i18n';
export type CommandItem = {
  id: string;
  label: string;
  detail: string;
  group: string;
  icon: LucideIcon;
  run: () => void;
};

export function CommandPalette({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: CommandItem[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const filtered = items.filter((item) =>
    `${item.label} ${item.detail} ${item.group}`
      .toLocaleLowerCase('fr')
      .includes(query.toLocaleLowerCase('fr')),
  );

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setActive(0);
    }
  }

  useEffect(() => {
    if (!open) return;
    const dialogElement = dialog.current;
    restoreFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const timer = window.setTimeout(() => input.current?.focus(), 30);
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogElement?.querySelectorAll<HTMLElement>(
        'input, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;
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
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        dialogElement?.contains(active)
      ) {
        restoreFocus.current?.focus();
      }
    };
  }, [onClose, open]);

  function choose(index: number) {
    const item = filtered[index];
    if (!item) return;
    item.run();
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialog}
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label={t('Palette de commandes')}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="palette-search">
              <Search size={18} aria-hidden="true" />
              <input
                ref={input}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setActive((value) =>
                      Math.min(value + 1, filtered.length - 1),
                    );
                  }
                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActive((value) => Math.max(value - 1, 0));
                  }
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    choose(active);
                  }
                }}
                placeholder={t('Rechercher un module ou une action…')}
                aria-label={t('Rechercher un module ou une action')}
                aria-controls="palette-results"
                aria-activedescendant={
                  filtered[active]
                    ? `palette-${filtered[active].id}`
                    : undefined
                }
              />
              <kbd>{t('Échap')}</kbd>
            </div>
            <div
              className="palette-results"
              id="palette-results"
              role="listbox"
            >
              {filtered.length === 0 && (
                <p className="palette-empty">
                  {t(
                    'Aucun résultat pour « {query} ». Essayez « stock », « étalonnage » ou « santé ».',
                    { query },
                  )}
                </p>
              )}
              {filtered.map((item, index) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    id={`palette-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    className={cx(
                      'palette-item',
                      index === active && 'palette-item-active',
                    )}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(index)}
                  >
                    <span className="palette-icon">
                      <Icon size={18} />
                    </span>
                    <span className="palette-copy">
                      <strong>{item.label}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <span className="palette-group">{item.group}</span>
                    {index === active && (
                      <CornerDownLeft className="flip-rtl" size={15} />
                    )}
                  </button>
                );
              })}
            </div>
            <footer className="palette-footer">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> {t('naviguer')}
              </span>
              <span>
                <kbd>↵</kbd> {t('ouvrir')}
              </span>
              <span>
                <kbd>⌘</kbd>
                <kbd>K</kbd> {t('palette')}
              </span>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
