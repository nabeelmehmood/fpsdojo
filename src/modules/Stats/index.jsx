import { useState } from 'react';
import { formatAccuracy } from '../../game/scoring';
import { MODES } from '../../game/modes';
import { describePattern } from '../../game/missMap';
import { rich, useT } from '../../i18n';
import { rankFor } from '../../game/ranks';
import RankBadge from '../Rank';
import { useGame } from '../Context';
import styles from './index.module.css';

const RECENT = 10;
const TREND = 5;

const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;

// Recent form for one mode: tiles, a chart of the kept runs against the best, and the trend.
export default function StatsPanel({ mode }) {
  const t = useT();
  const { game } = useGame();
  const history = game.history[mode];
  const runs = history?.runs ?? [];
  const bestRun = game.bestRuns[mode];

  if (runs.length === 0) {
    return (
      <p className={styles.empty}>
        {t('No finished {mode} runs yet. Finish one and your stats show up here.', { mode: MODES[mode].name })}
      </p>
    );
  }

  const recent = runs.slice(-RECENT);
  const best = Math.max(bestRun?.score ?? -Infinity, ...runs.map(run => run.score));
  const hits = recent.reduce((sum, run) => sum + run.hits, 0);
  const clicks = recent.reduce((sum, run) => sum + run.clicks, 0);
  // Runs from before hit timing was recorded have no avgHitMs.
  const timed = recent.map(run => run.avgHitMs).filter(Number.isFinite);

  return (
    <div className={styles.stats}>
      <p className={styles.rankLine}>
        {t('Your rank')} <RankBadge rank={rankFor(mode, best)} showNext />
      </p>
      <dl className={styles.tiles}>
        <Tile label={t('Best')} value={best} />
        <Tile label={t('Average')} value={Math.round(average(recent.map(run => run.score)))} />
        <Tile label={t('Accuracy')} value={formatAccuracy(hits, clicks)} />
        <Tile label={t('Time per hit')} value={timed.length ? `${Math.round(average(timed))}ms` : '–'} />
        <Tile label={t('Best streak')} value={Math.max(0, ...runs.map(run => run.bestStreak ?? 0))} />
        <Tile label={t('Runs')} value={history.count} />
      </dl>
      <UsualMiss runs={recent} />
      <ScoreChart key={mode} runs={runs} best={best} />
      <Trend scores={runs.map(run => run.score)} />
      <p className={styles.note}>
        {t('Average, accuracy and time per hit cover your last {count} runs. Stats stay in this browser.', {
          count: recent.length
        })}
      </p>
    </div>
  );
}

// The miss pattern that shows up most across recent runs, when it's a real habit (3+ runs).
function UsualMiss({ runs }) {
  const t = useT();
  const counts = new Map();
  for (const { missPattern } of runs) {
    if (missPattern && !['none', 'few', 'even'].includes(missPattern)) counts.set(missPattern, (counts.get(missPattern) ?? 0) + 1);
  }
  const [pattern, times] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!pattern || times < 3) return null;
  return (
    <p className={styles.usualMiss}>
      {rich(
        t('Usual miss: <b>{pattern}</b> ({times} of your last {count} runs)', {
          pattern: describePattern(pattern, t),
          times,
          count: runs.length
        }),
        { b: text => <strong>{text}</strong> }
      )}
    </p>
  );
}

function Tile({ label, value }) {
  return (
    <div className={styles.tile}>
      <dt className={styles.tileLabel}>{label}</dt>
      <dd className={styles.tileValue}>{value}</dd>
    </div>
  );
}

const WIDTH = 400;
const HEIGHT = 130;
const PAD = { top: 12, right: 10, bottom: 18, left: 36 };

function ScoreChart({ runs, best }) {
  const t = useT();
  // `entry` changes each time the pointer arrives, so the marker appears at that run and only glides after.
  const [hover, setHover] = useState({ index: 0, on: false, entry: 0 });
  const scores = runs.map(run => run.score);
  const low = Math.min(0, ...scores);
  const high = Math.max(best, ...scores, 1);
  const x = index =>
    PAD.left + (scores.length === 1 ? 0.5 : index / (scores.length - 1)) * (WIDTH - PAD.left - PAD.right);
  const y = value => PAD.top + (1 - (value - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const points = scores.map((score, index) => `${x(index).toFixed(1)},${y(score).toFixed(1)}`);
  const last = scores.length - 1;
  const base = y(low);
  const run = runs[hover.index];

  const followPointer = event => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    const along = (at - PAD.left) / (WIDTH - PAD.left - PAD.right);
    const index = Math.round(Math.min(1, Math.max(0, along)) * last);
    setHover(current => {
      if (current.on && current.index === index) return current;
      return { index, on: true, entry: current.on ? current.entry : current.entry + 1 };
    });
  };
  const endHover = () => setHover(current => ({ ...current, on: false }));

  return (
    <figure className={styles.chart} data-hover={hover.on}>
      <div className={styles.plot} onPointerMove={followPointer} onPointerDown={followPointer} onPointerLeave={endHover}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={t('Scores of your last {count} runs', { count: scores.length })}>
          <defs>
            <linearGradient id="score-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--accent)" stopOpacity="0.3" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {scores.length > 1 && (
            <polygon
              className={styles.area}
              fill="url(#score-area)"
              points={`${x(0)},${base} ${points.join(' ')} ${x(last)},${base}`}
            />
          )}
          <line className={styles.axis} x1={PAD.left} x2={WIDTH - PAD.right} y1={y(low)} y2={y(low)} />
          <line className={styles.bestLine} x1={PAD.left} x2={WIDTH - PAD.right} y1={y(best)} y2={y(best)} />
          <text className={styles.axisLabel} x={PAD.left - 6} y={y(best) + 4} textAnchor="end">
            {best}
          </text>
          <text className={styles.axisLabel} x={PAD.left - 6} y={y(low) + 4} textAnchor="end">
            {low}
          </text>
          {scores.length > 1 && <polyline className={styles.line} pathLength={1} points={points.join(' ')} />}
          {hover.entry > 0 && (
            <g
              key={hover.entry}
              className={styles.guide}
              style={{ transform: `translateX(${x(hover.index)}px)` }}
            >
              <line className={styles.guideLine} y1={PAD.top} y2={base} />
              <circle className={styles.halo} r={10} style={{ transform: `translateY(${y(run.score)}px)` }} />
            </g>
          )}
          {scores.map((score, index) => (
            <circle
              key={index}
              className={index === last ? styles.lastPoint : styles.point}
              data-active={hover.on && index === hover.index}
              cx={x(index)}
              cy={y(score)}
              r={index === last ? 4.5 : 2.5}
            />
          ))}
        </svg>
        {hover.entry > 0 && (
          <div
            key={hover.entry}
            className={styles.tip}
            // Shifted by how far along it is, so it never runs past either edge.
            style={{
              left: `${(x(hover.index) / WIDTH) * 100}%`,
              top: `${(y(run.score) / HEIGHT) * 100}%`,
              '--shift': `${(-x(hover.index) / WIDTH) * 100}%`
            }}
            aria-hidden="true"
          >
            <span className={styles.tipScore}>{run.score}</span>
            <span>{run.score === best ? t('Your best') : t('{points} below your best', { points: best - run.score })}</span>
            <span>
              {hover.index === last
                ? t('Latest run')
                : last - hover.index === 1
                  ? t('1 run ago')
                  : t('{count} runs ago', { count: last - hover.index })}{' '}
              ·{' '}
              {formatAccuracy(run.hits, run.clicks)}
            </span>
          </div>
        )}
      </div>
      <figcaption className={styles.caption}>
        {scores.length === 1
          ? t('Your only run so far · dashed line is your best')
          : t('Last {count} runs, oldest on the left · dashed line is your best', { count: scores.length })}
      </figcaption>
    </figure>
  );
}

// Last TREND runs against the TREND before them.
function Trend({ scores }) {
  const t = useT();
  if (scores.length < TREND * 2) {
    return <p className={styles.trend}>{t('Play {count} more to see your trend.', { count: TREND * 2 - scores.length })}</p>;
  }
  const now = average(scores.slice(-TREND));
  const before = average(scores.slice(-TREND * 2, -TREND));
  const change = before === 0 ? 0 : Math.round(((now - before) / Math.abs(before)) * 100);
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  return (
    <p className={styles.trend} data-direction={direction}>
      {direction === 'flat'
        ? t('Level with your previous {count} runs.', { count: TREND })
        : change > 0
          ? t('Up {percent}% on your previous {count} runs.', { percent: change, count: TREND })
          : t('Down {percent}% on your previous {count} runs.', { percent: -change, count: TREND })}
    </p>
  );
}
