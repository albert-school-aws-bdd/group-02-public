"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isLang, localeOf, tFor, type Lang, type T } from "./index";
import { setLocaleTag } from "./locale";

const STORE = "cf-lang";
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: T };
const LangCtx = createContext<Ctx>({ lang: "en", setLang: () => undefined, t: tFor("en") });

export const useLang = () => useContext(LangCtx);
export const useT = () => useContext(LangCtx).t;

/** Picks the language (?lang= first, then the saved choice), sets <html lang> and the number format, and remounts the page when it changes. */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  setLocaleTag(localeOf(lang));

  useEffect(() => {
    let l: Lang = "en";
    try {
      const q = new URLSearchParams(window.location.search).get("lang");
      if (isLang(q)) l = q;
      else {
        const s = window.localStorage.getItem(STORE);
        if (isLang(s)) l = s;
      }
    } catch {
      /* storage blocked */
    }
    setLangState(l);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(STORE, l);
    } catch {
      /* storage blocked */
    }
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("lang") || l !== "en") {
        if (l === "en") u.searchParams.delete("lang");
        else u.searchParams.set("lang", l);
        window.history.replaceState(window.history.state, "", u.toString());
      }
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: tFor(lang) }), [lang, setLang]);
  return (
    <LangCtx.Provider value={value}>
      <Fragment key={lang}>{children}</Fragment>
    </LangCtx.Provider>
  );
}

/** For server components: a text with its four versions, shown in the chosen language. */
export function Multi({ v }: { v: Record<Lang, string> }) {
  return <>{v[useLang().lang]}</>;
}
