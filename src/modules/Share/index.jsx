import { useState } from 'react';
import { track } from '../../analytics';
import { promptInstall, useCanInstall } from '../../install';
import { useT } from '../../i18n';
import { MODES } from '../../game/modes';
import { GAMES } from '../../game/sensitivity';
import { THEMES } from '../../themes';
import { useGame } from '../Context';
import styles from './index.module.css';

export const SITE_URL = 'https://nabeelmehmood.github.io/fpsdojo/';

// Google Form for feedback and bug reports.
const FEEDBACK_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSe3uEpQ_sHsJWA7uowx9UGIr7JD-C52MNJv8ZMP3jkJn3-rYA/viewform';
// Entry ids from the form's "Get pre-filled link". Game info gets the player's mode, theme and browser;
// the topic must match one of the "What's it about?" options exactly.
const FEEDBACK_GAME_INFO_ENTRY = 'entry.961657182';
const FEEDBACK_TOPIC_ENTRY = 'entry.1327230019';
const BUG_TOPIC = 'Bug';

function browserSummary() {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /OPR\//.test(agent)
      ? 'Opera'
      : /Firefox\//.test(agent)
        ? 'Firefox'
        : /Chrome\//.test(agent)
          ? 'Chrome'
          : /Safari\//.test(agent)
            ? 'Safari'
            : 'Other';
  const platform = /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'macOS' : /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Linux/.test(agent) ? 'Linux' : 'Other';
  return `${browser} on ${platform}, ${window.innerWidth}×${window.innerHeight}`;
}

function feedbackUrl(gameInfo, topic) {
  const params = new URLSearchParams({ usp: 'pp_url', [FEEDBACK_GAME_INFO_ENTRY]: gameInfo });
  if (topic) params.set(FEEDBACK_TOPIC_ENTRY, topic);
  return `${FEEDBACK_FORM_URL}?${params}`;
}

const canNativeShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

function shareLinks(text) {
  const url = encodeURIComponent(SITE_URL);
  const message = encodeURIComponent(text);
  return [
    { label: 'X', href: `https://twitter.com/intent/tweet?text=${message}&url=${url}` },
    { label: 'Reddit', href: `https://www.reddit.com/submit?url=${url}&title=${message}` },
    { label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${text} ${SITE_URL}`)}` },
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${url}` }
  ];
}

// `where` is the part of the page a copy or share came from: menu, results or phone.
export function useCopyLink(where) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    track('copy_link', { where });
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return [copied, copy];
}

// Dismissing the share sheet rejects; nothing to report.
export function nativeShare(text, where) {
  track('share', { where, network: 'native' });
  return navigator.share({ title: 'FPS Dojo – Free Aim Trainer', text, url: SITE_URL }).catch(() => {});
}

// Row of share targets. `text` is the message posted with the link (a score, or the default pitch).
export function ShareButtons({ text, where = 'menu' }) {
  const t = useT();
  const message = text ?? t('FPS Dojo is a free browser aim trainer for FPS warmups. 8 modes, 9 themes and leaderboards.');
  const [copied, copy] = useCopyLink(where);
  return (
    <div className={styles.shareRow}>
      {canNativeShare() && (
        <button type="button" className={styles.pill} onClick={() => nativeShare(message, where)}>
          {t('Share…')}
        </button>
      )}
      {shareLinks(message).map(({ label, href }) => (
        <a
          key={label}
          className={styles.pill}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('share', { where, network: label.toLowerCase() })}
        >
          {label}
        </a>
      ))}
      <button type="button" className={styles.pill} onClick={copy}>
        {copied ? t('Copied') : t('Copy link')}
      </button>
    </div>
  );
}

export function scoreShareText(t, score, modeName) {
  return t('I scored {score} in FPS Dojo ({mode}). Can you beat it?', { score, mode: modeName });
}

// Plain links, so search engines can follow them to the game pages too.
export function GameLinks() {
  const t = useT();
  return (
    <section aria-labelledby="games-title" className={styles.section}>
      <h3 id="games-title" className={styles.heading}>
        {t('Train for your game')}
      </h3>
      <p className={styles.text}>{t('Convert your sensitivity and get a short warmup for the game you play.')}</p>
      <div className={styles.shareRow}>
        {GAMES.map(({ id, slug, short }) => (
          <a
            key={id}
            className={styles.pill}
            href={`${import.meta.env.BASE_URL}${slug}/`}
            onClick={() => track('game_page_open', { game: id })}
          >
            {short}
          </a>
        ))}
      </div>
      <p className={styles.text}>{t('Unofficial: not affiliated with these games or their publishers.')}</p>
    </section>
  );
}

// Feedback form link, filled in with what the player is looking at.
export function useFeedbackUrl(topic) {
  const { game, settings } = useGame();
  const { language } = useT();
  return feedbackUrl(`${MODES[game.mode].name} · ${THEMES[settings.theme].name} · ${browserSummary()} · ${language}`, topic);
}

export function ShareAndFeedback() {
  const t = useT();
  const feedback = useFeedbackUrl();
  const bugReport = useFeedbackUrl(BUG_TOPIC);
  const canInstall = useCanInstall();
  return (
    <div className={styles.shareAndFeedback}>
      <section aria-labelledby="share-title" className={styles.section}>
        <h3 id="share-title" className={styles.heading}>
          {t('Share FPS Dojo')}
</h3>
        <ShareButtons />
      </section>
      {canInstall && (
        <section aria-labelledby="install-title" className={styles.section}>
          <h3 id="install-title" className={styles.heading}>
            {t('Install FPS Dojo')}
</h3>
          <p className={styles.text}>{t('Open it from your desktop or taskbar, in its own window, before a session.')}</p>
          <div className={styles.shareRow}>
            <button type="button" className={`${styles.pill} ${styles.primary}`} onClick={promptInstall}>
              {t('Install app')}
            </button>
          </div>
        </section>
      )}
      <section aria-labelledby="feedback-title" className={styles.section}>
        <h3 id="feedback-title" className={styles.heading}>
          {t('Feedback')}
        </h3>
        <p className={styles.text}>
          {t("Ideas, a mode you'd like, or found a bug? I read everything, so get in touch.")}
        </p>
        <div className={styles.shareRow}>
          <a
            className={`${styles.pill} ${styles.primary}`}
            href={feedback}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('feedback_open', { topic: 'feedback' })}
          >
            {t('Send feedback')}
          </a>
          <a
            className={styles.pill}
            href={bugReport}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('feedback_open', { topic: 'bug' })}
          >
            {t('Report a bug')}
          </a>
        </div>
        <p className={styles.privacy}>{t('Visits are counted anonymously with Umami: no cookies, nothing personal.')}</p>
      </section>
    </div>
  );
}
