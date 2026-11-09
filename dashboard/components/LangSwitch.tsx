"use client";

import { LANGS } from "@/lib/i18n";
import { useLang } from "@/lib/i18n/react";

/** EN FR ES IT: the choice is kept in this browser and in ?lang= . */
export default function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  return (
    <div className={`lang ${className}`} role="group" aria-label={t("Language")}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} title={l.name} aria-label={l.name} onClick={() => setLang(l.code)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}
