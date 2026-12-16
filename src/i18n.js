import { createElement, Fragment, useSyncExternalStore } from 'react';
import { readStored, writeStored } from './storage';

// The English text is the key: t('Play again') returns its translation, or the English when there is
// none. Translations live in src/locales/<id>.json and load on demand. i18n.test.js fails when a text is
// missing from a language or no longer used, so add new texts to every file.
// Mode and rank names, the score card and the signs in the 3D scene stay in English on purpose.
export const LANGUAGES = [
  { id: 'en', name: 'English', tag: 'en', listTag: 'en-GB' },
  { id: 'zh', name: '简体中文', tag: 'zh-CN' },
  { id: 'es', name: 'Español', tag: 'es' },
  { id: 'pt', name: 'Português (Brasil)', tag: 'pt-BR' },
  { id: 'ja', name: '日本語', tag: 'ja' },
  { id: 'ko', name: '한국어', tag: 'ko' }
];

const LOADERS = {
  zh: () => import('./locales/zh.json'),
  es: () => import('./locales/es.json'),
  pt: () => import('./locales/pt.json'),
  ja: () => import('./locales/ja.json'),
  ko: () => import('./locales/ko.json')
};

const isLanguage = value => LANGUAGES.some(language => language.id === value);

// t('{count} to {rank}', { count: 120, rank: 'Gold II' }); t.list(['a', 'b']) joins with the language's "and".
export function createT(id, texts = {}) {
  const language = LANGUAGES.find(option => option.id === id);
  const list = new Intl.ListFormat(language.listTag ?? language.tag, { type: 'conjunction' });
  const t = (text, values = {}) =>
    (texts[text] ?? text).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole));
  t.language = id;
  t.list = items => list.format(items);
  return t;
}

export const english = createT('en');

// The first of the browser's languages we have. Traditional Chinese is skipped: these texts are Simplified.
export function detectLanguage(preferred) {
  for (const tag of preferred) {
    if (/^zh\b.*\b(hant|tw|hk|mo)\b/i.test(tag)) continue;
    const id = tag.toLowerCase().split('-')[0];
    if (isLanguage(id)) return id;
  }
  return 'en';
}

let current = english;
const listeners = new Set();

async function load(id) {
  const texts = id === 'en' ? {} : (await LOADERS[id]()).default;
  current = createT(id, texts);
  document.documentElement.lang = LANGUAGES.find(language => language.id === id).tag;
  listeners.forEach(listener => listener());
}

// Runs before the first render, so the menu never flashes in English. Offline, English will do.
export const startLanguage = () =>
  load(readStored('language', isLanguage, null) ?? detectLanguage(navigator.languages ?? [])).catch(() => {});

export async function setLanguage(id) {
  await load(id);
  writeStored('language', id);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useT = () => useSyncExternalStore(subscribe, () => current);

// Elements inside a translated text: rich(t('Top <b>{name}</b>', …), { b: text => <strong>{text}</strong> }).
export function rich(text, tags) {
  const parts = text.split(/(<\w+>.*?<\/\w+>)/).map(part => {
    const [, tag, inner] = part.match(/^<(\w+)>(.*)<\/\w+>$/) ?? [];
    return tag ? tags[tag](inner) : part;
  });
  return createElement(Fragment, null, ...parts);
}

// Messages from the server arrive in English, some with a score or name in them.
const SERVER_TEXTS = [
  [/^Your best of (?<best>\d+) still stands\.$/, 'Your best of {best} still stands.'],
  [/^Saved (?<score>\d+) for (?<name>\S+)\.$/, 'Saved {score} for {name}.'],
  [
    /^Saved (?<score>\d+) to this week's board\. Your all-time best of (?<best>\d+) still stands\.$/,
    "Saved {score} to this week's board. Your all-time best of {best} still stands."
  ]
];

// Every text the server or the save form can show: the patterns above and the fixed ones.
export const SERVER_MESSAGES = [
  ...SERVER_TEXTS.map(([, text]) => text),
  'Too many requests. Try again in a minute.',
  'Names are 3-16 characters: letters, numbers, dots, dashes or underscores.',
  'Please pick a different name.',
  'Invalid run.',
  'Only positive scores go on the leaderboard.',
  'This run was already submitted or is unknown.',
  'This run is too old to submit.',
  'Run finished too quickly.',
  'Could not save your score. Please try again.'
];

export function serverText(t, message) {
  for (const [pattern, text] of SERVER_TEXTS) {
    const match = message.match(pattern);
    if (match) return t(text, match.groups);
  }
  return t(message);
}
