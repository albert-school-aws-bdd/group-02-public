import { dictChrome } from "./d-chrome";
import { dictTools } from "./d-tools";
import { dictCharts } from "./d-charts";
import { dictPanels } from "./d-panels";
import { dictManage } from "./d-manage";
import { dictData } from "./d-data";

export type Lang = "en" | "fr" | "es" | "it";
export const LANGS: { code: Lang; label: string; name: string; locale: string }[] = [
  { code: "en", label: "EN", name: "English", locale: "en-US" },
  { code: "fr", label: "FR", name: "Français", locale: "fr-FR" },
  { code: "es", label: "ES", name: "Español", locale: "es-ES" },
  { code: "it", label: "IT", name: "Italiano", locale: "it-IT" },
];
export const isLang = (v: unknown): v is Lang => v === "en" || v === "fr" || v === "es" || v === "it";
export const localeOf = (l: Lang) => LANGS.find((x) => x.code === l)!.locale;

/** Every interface string: the English text is the key, the three translations follow as [fr, es, it]. */
export const dict = { ...dictChrome, ...dictTools, ...dictCharts, ...dictPanels, ...dictManage, ...dictData } as const;
export type Key = keyof typeof dict;
export type Vars = Record<string, string | number>;
export type T = ((key: Key, vars?: Vars) => string) & {
  /** For English strings that come from data tables (category names, filter labels): translated when known, else unchanged. */
  d: (s: string, vars?: Vars) => string;
};

const IDX: Record<Exclude<Lang, "en">, number> = { fr: 0, es: 1, it: 2 };
const NB = " ";
const NNB = " ";

/** French typography: no-break space before : and inside « », narrow no-break space before ; ? ! and %. */
export function frenchTypo(s: string): string {
  return s
    .replace(/ ?«\s?/g, `«${NB}`)
    .replace(/\s?»/g, `${NB}»`)
    .replace(/ +:/g, `${NB}:`)
    .replace(/ +([;?!])/g, `${NNB}$1`)
    .replace(/(\d) ?%/g, `$1${NNB}%`);
}

const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

export function tFor(lang: Lang): T {
  const d = (key: string, vars?: Vars) => {
    if (lang === "en") return fill(key, vars);
    const entry = (dict as Record<string, readonly string[]>)[key];
    const out = fill(entry ? entry[IDX[lang]] ?? key : key, vars);
    return lang === "fr" ? frenchTypo(out) : out;
  };
  const t = ((key: Key, vars?: Vars) => d(key, vars)) as T;
  t.d = d;
  return t;
}
