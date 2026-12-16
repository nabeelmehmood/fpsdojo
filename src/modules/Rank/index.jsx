import { useEffect, useState } from 'react';
import { DIVISIONS } from '../../game/ranks';
import { useT } from '../../i18n';
import { playRankUp } from '../../sound';
import styles from './index.module.css';

// Shield in the tier colour, with one chevron for division III up to three for I.
function Shield({ color, division }) {
  return (
    <svg className={styles.shield} viewBox="0 0 24 28" aria-hidden="true">
      <path d="M12 1.5 22 5v8.5c0 6.2-4.3 10.6-10 13-5.7-2.4-10-6.8-10-13V5z" fill={color} />
      <path d="M12 1.5 22 5v8.5c0 6.2-4.3 10.6-10 13z" fill="#000" opacity="0.16" />
      {Array.from({ length: DIVISIONS.indexOf(division) + 1 }, (_, i) => (
        <path
          key={i}
          d={`M7 ${17 - i * 3.4} 12 ${13.6 - i * 3.4} 17 ${17 - i * 3.4}`}
          fill="none"
          stroke="#0d1017"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
      ))}
    </svg>
  );
}

// `rank` comes from rankFor() in game/ranks.js. `showNext` adds "120 to Gold II".
export default function RankBadge({ rank, showNext = false, size = 'normal' }) {
  const t = useT();
  if (!rank) return null;
  return (
    <span className={styles.rank} data-size={size} style={{ '--tier': rank.color }}>
      <Shield color={rank.color} division={rank.division} />
      <span className={styles.name}>{rank.label}</span>
      {showNext && rank.next && (
        <span className={styles.next}>{t('{points} to {rank}', { points: rank.next.toGo, rank: rank.next.label })}</span>
      )}
      {showNext && !rank.next && <span className={styles.next}>{t('Top rank')}</span>}
    </span>
  );
}

// Shown on the results screen instead of the plain badge when a run moves the player up. It waits for
// `delayMs` (the score counting up) before it lands with its sound.
export function RankUp({ promotion, delayMs, volume }) {
  const t = useT();
  const { rank, from, newTier } = promotion;
  const [landed, setLanded] = useState(delayMs === 0);
  // Fixed for this run: changing the volume afterwards shouldn't replay the sound.
  const [startVolume] = useState(volume);
  useEffect(() => {
    const timer = setTimeout(() => {
      setLanded(true);
      playRankUp(newTier, startVolume);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [delayMs, newTier, startVolume]);

  return (
    <div className={styles.rankUp} data-landed={landed} data-still={delayMs === 0} style={{ '--tier': rank.color }} role="status">
      <span className={styles.emblem}>
        {newTier && <span className={styles.ring} />}
        <Shield color={rank.color} division={rank.division} />
      </span>
      <span className={styles.rankUpText}>
        <span className={styles.rankUpTitle}>{!from ? t('Your first rank') : newTier ? t('New rank') : t('Promoted')}</span>
        <span className={styles.rankUpName}>{rank.label}</span>
        <span className={styles.next}>
          {from && t('Up from {rank}', { rank: from.label })}
          {from && rank.next && ' · '}
          {rank.next && t('{points} to {rank}', { points: rank.next.toGo, rank: rank.next.label })}
        </span>
      </span>
    </div>
  );
}
