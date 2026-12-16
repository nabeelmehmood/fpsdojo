import { useId, useRef, useState } from 'react';
import { hexToHsv, hsvToHex, parseHex } from '../../color';
import { useT } from '../../i18n';
import styles from './index.module.css';

const clamp = value => Math.min(1, Math.max(0, value));

// The round + at the end of a colour row, and the picker it opens on its own line below (the row wraps).
// Filled with the colour while a custom one is in use. `outline` is the rim shown on the preview ball.
export default function CustomColor({ value, active, outline, open, onToggle, onChange }) {
  const t = useT();
  const panelId = useId();
  const button = useRef(null);
  const close = event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onToggle(false);
    button.current.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`${styles.trigger} ${active ? styles.active : ''} ${open ? styles.open : ''}`}
        style={active ? { background: value } : undefined}
        title={t('Custom colour')}
        aria-label={active ? t('Custom colour, in use: {color}', { color: value }) : t('Custom colour')}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onToggle(!open)}
      />
      {open && (
        <div id={panelId} className={styles.panel} role="group" aria-label={t('Custom colour')} onKeyDown={close}>
          <Picker value={value.toLowerCase()} outline={outline} onChange={onChange} />
        </div>
      )}
    </>
  );
}

function Picker({ value, outline, onChange }) {
  const t = useT();
  // Kept apart from the hex, which forgets the hue of greys and the saturation of black.
  const [picked, setPicked] = useState(() => hexToHsv(value));
  const hsv = hsvToHex(picked) === value ? picked : hexToHsv(value);
  // What is being typed; null shows the current colour.
  const [draft, setDraft] = useState(null);

  const pick = patch => {
    const next = { ...hsv, ...patch };
    setPicked(next);
    setDraft(null);
    onChange(hsvToHex(next));
  };
  const pickAt = event => {
    const box = event.currentTarget.getBoundingClientRect();
    pick({ s: clamp((event.clientX - box.left) / box.width), v: clamp(1 - (event.clientY - box.top) / box.height) });
  };
  const startDrag = event => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pickAt(event);
  };
  const drag = event => event.currentTarget.hasPointerCapture(event.pointerId) && pickAt(event);
  const nudge = event => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const moves = { ArrowLeft: ['s', -step], ArrowRight: ['s', step], ArrowUp: ['v', step], ArrowDown: ['v', -step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    pick({ [move[0]]: clamp(hsv[move[0]] + move[1]) });
  };
  const type = event => {
    const text = event.target.value;
    setDraft(text);
    // The short form only counts once typing is done, or #ff0 would win on the way to #ff0080.
    const hex = text.replace('#', '').trim().length === 6 ? parseHex(text) : null;
    if (hex) onChange(hex);
  };
  const finishTyping = () => {
    const hex = draft === null ? null : parseHex(draft);
    if (hex) onChange(hex);
    setDraft(null);
  };
  const invalid = draft !== null && draft.replace('#', '').trim().length >= 6 && !parseHex(draft);

  return (
    <>
      <div
        className={styles.area}
        style={{ '--hue': `hsl(${hsv.h} 100% 50%)` }}
        role="slider"
        tabIndex={0}
        aria-label={t('Saturation and brightness, arrow keys to adjust')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={t('Saturation {saturation}%, brightness {brightness}%', {
          saturation: Math.round(hsv.s * 100),
          brightness: Math.round(hsv.v * 100)
        })}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onKeyDown={nudge}
      >
        <span className={styles.thumb} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }} />
      </div>
      <input
        type="range"
        className={styles.hue}
        min={0}
        max={359}
        step={1}
        value={Math.min(359, Math.round(hsv.h))}
        aria-label={t('Hue')}
        style={{ '--hue': `hsl(${hsv.h} 100% 50%)` }}
        onChange={event => pick({ h: Number(event.target.value) })}
      />
      <div className={styles.footer}>
        <span className={styles.ball} style={{ '--ball': value, '--rim': outline ?? 'transparent' }} aria-hidden="true" />
        <input
          type="text"
          className={styles.hex}
          value={draft ?? value}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-label={t('Hex colour')}
          aria-invalid={invalid}
          onChange={type}
          onFocus={event => event.target.select()}
          onBlur={finishTyping}
          onKeyDown={event => event.key === 'Enter' && finishTyping()}
        />
      </div>
    </>
  );
}
