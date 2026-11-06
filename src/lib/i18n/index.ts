import { useStore } from '../store';
import type { Language } from '../types';
import { en } from './en';
import { ka, type Dictionary } from './ka';

const dictionaries: Record<Language, Dictionary> = { ka, en };

type Leaves<T, P extends string = ''> = T extends string
  ? P
  : T extends readonly unknown[]
    ? never
    : { [K in keyof T & string]: Leaves<T[K], P extends '' ? K : `${P}.${K}`> }[keyof T & string];

export type TKey = Leaves<Dictionary>;

function lookup(dict: Dictionary, key: string): string {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in node) node = (node as Record<string, unknown>)[part];
    else return key;
  }
  return typeof node === 'string' ? node : key;
}

export function translate(lang: Language, key: TKey, params?: Record<string, string | number>): string {
  let text = lookup(dictionaries[lang], key);
  if (params) for (const [k, v] of Object.entries(params)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

export function dict(lang: Language): Dictionary {
  return dictionaries[lang];
}

export function useI18n() {
  const lang = useStore((s) => s.settings.language);
  const d = dictionaries[lang];
  const t = (key: TKey, params?: Record<string, string | number>) => translate(lang, key, params);
  const fmtDate = (key: string, withWeekday = false) => {
    const [y, m, day] = key.split('-').map(Number);
    const date = new Date(y, m - 1, day);
    const wd = d.weekdays[(date.getDay() + 6) % 7];
    const base = lang === 'ka' ? `${day} ${d.months[m - 1]}` : `${d.months[m - 1]} ${day}`;
    return withWeekday ? `${wd}, ${base}` : base;
  };
  const fmtShortDate = (key: string) => {
    const [, m, day] = key.split('-').map(Number);
    return lang === 'ka' ? `${day} ${d.monthsShort[m - 1]}` : `${d.monthsShort[m - 1]} ${day}`;
  };
  const fmtMin = (total: number) => {
    const m = Math.max(0, Math.round(total));
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (h === 0) return `${r} ${d.common.minShort}`;
    return r === 0 ? `${h} ${d.common.hourShort}` : `${h} ${d.common.hourShort} ${r} ${d.common.minShort}`;
  };
  const fmtMonth = (month: string) => {
    const [y, m] = month.split('-').map(Number);
    return `${d.months[m - 1]} ${y}`;
  };
  return { t, d, lang, fmtDate, fmtShortDate, fmtMin, fmtMonth };
}
