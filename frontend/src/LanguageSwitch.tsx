import { Languages } from 'lucide-react';
import { LANGS, getLang, setLang, t } from './i18n';

/** French / Arabic selector shown in the top bar (SCRUM-108). */
export function LanguageSwitch() {
  const current = getLang();
  return (
    <div className="language-switch" role="group" aria-label={t('Langue')}>
      <Languages size={15} aria-hidden="true" />
      {LANGS.map((lang) => (
        <button
          key={lang.code}
          type="button"
          lang={lang.code}
          title={lang.name}
          aria-label={lang.name}
          aria-pressed={current === lang.code}
          onClick={() => setLang(lang.code)}
        >
          {lang.label}
        </button>
      ))}
    </div>
  );
}
