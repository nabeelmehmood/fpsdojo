import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEAN_WORDS } from './game/missMap';
import { MODES } from './game/modes';
import { USERNAME_HINT } from './game/username';
import { createT, detectLanguage, LANGUAGES, SERVER_MESSAGES, serverText } from './i18n';
import { CROSSHAIR_STYLES } from './modules/Crosshair';
import { TARGET_COLORS, THEMES } from './themes';

const sources = readdirSync('src', { recursive: true })
  .filter(file => /\.jsx?$/.test(file) && !/i18n|\.test\./.test(file))
  .map(file => readFileSync(join('src', file), 'utf8'))
  .join('\n');

// Every text in a t('…') call, plus the ones kept in lists and passed to t() from there.
const used = new Set([
  ...[...sources.matchAll(/\bt\(\s*(?:'([^']+)'|"([^"]+)")/g)].map(match => match[1] ?? match[2]),
  ...Object.values(MODES).flatMap(mode => [mode.description, mode.expiredLabel ?? []].flat()),
  ...Object.values(THEMES).flatMap(theme => [theme.name, theme.description]),
  ...[...TARGET_COLORS, ...CROSSHAIR_STYLES].map(option => option.label),
  ...[...sources.matchAll(/title: '([^']+)', format:/g)].map(match => match[1]),
  ...Object.values(LEAN_WORDS),
  ...SERVER_MESSAGES,
  USERNAME_HINT
]);
const marks = text => (text.match(/\{\w+\}|<\w+>|<\/\w+>/g) ?? []).sort();
const textsOf = id => JSON.parse(readFileSync(`src/locales/${id}.json`, 'utf8'));
const translated = LANGUAGES.filter(language => language.id !== 'en').map(language => language.id);

describe('translations', () => {
  it.each(translated)('%s has every text, nothing old, and the same placeholders', id => {
    const texts = textsOf(id);
    expect([...used].filter(text => !texts[text])).toEqual([]);
    expect(Object.keys(texts).filter(text => !used.has(text))).toEqual([]);
    expect(Object.keys(texts).filter(text => `${marks(text)}` !== `${marks(texts[text])}`)).toEqual([]);
  });

  it('fills in values, and falls back to English', () => {
    const t = createT('es', { 'Saved {score} for {name}.': '{name}: {score} guardados.' });
    expect(serverText(t, 'Saved 1200 for neo.')).toBe('neo: 1200 guardados.');
    expect(serverText(t, 'Something new from the server.')).toBe('Something new from the server.');
  });

  it("picks the first of the browser's languages we have", () => {
    expect(detectLanguage(['fr-FR', 'pt-PT', 'en'])).toBe('pt');
    expect(detectLanguage(['zh-CN'])).toBe('zh');
    expect(detectLanguage(['zh-TW', 'zh', 'en'])).toBe('zh');
    expect(detectLanguage(['zh-Hant-HK', 'en'])).toBe('en');
    expect(detectLanguage(['fr'])).toBe('en');
  });
});
