import { track } from '../../analytics';
import { LANGUAGES, setLanguage, useT } from '../../i18n';
import { useFeedbackUrl } from '../Share';
import styles from './index.module.css';

export default function LanguagePicker() {
  const t = useT();
  const feedback = useFeedbackUrl();
  const choose = id => {
    track('language_select', { language: id });
    // Offline the file can't load; the menu just stays in the current language.
    setLanguage(id).catch(() => {});
  };
  return (
    <div className={styles.language}>
      <div className={styles.row}>
        <svg className={styles.globe} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <ellipse cx="12" cy="12" rx="4" ry="9.5" />
          <path d="M2.5 12h19" />
        </svg>
        <label htmlFor="language">{t('Language')}</label>
        <select id="language" value={t.language} onChange={event => choose(event.target.value)}>
          {LANGUAGES.map(({ id, name, tag }) => (
            <option key={id} value={id} lang={tag}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {t.language !== 'en' && (
        <p className={styles.note}>
          {t('This is an automatic translation. Something reads wrong?')}{' '}
          <a
            href={feedback}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('feedback_open', { topic: 'translation' })}
          >
            {t('Tell me')}
          </a>
        </p>
      )}
    </div>
  );
}
