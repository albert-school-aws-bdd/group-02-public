"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/react";

export type Opt = { value: string; label: string };

const SEARCH_FROM = 8; // lists longer than this get a filter box
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * The site's dropdown, instead of the browser's native <select>: black panel, hairline border, square corners.
 * Select-only combobox: the trigger is a combobox button, the list a listbox. Lists of more than 8 options get a filter box.
 * Keyboard: arrows, Home, End, Enter, Esc, type-ahead. Opens upward when there is no room below; a bottom sheet on a phone.
 */
export default function Select({
  value,
  options,
  onChange,
  label,
  className = "",
  mono,
}: {
  value: string;
  options: Opt[];
  onChange: (v: string) => void;
  /** Accessible name of the control. */
  label: string;
  className?: string;
  mono?: boolean;
}) {
  const t = useT();
  const id = useId();
  const listId = `${id}-list`;
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; max: number; up: boolean } | null>(null);
  const [sheet, setSheet] = useState(false);
  const typed = useRef({ s: "", t: 0 });

  const searchable = options.length > SEARCH_FROM;
  const shown = useMemo(() => {
    if (!q.trim()) return options;
    const k = fold(q.trim());
    return options.filter((o) => fold(o.label).includes(k));
  }, [options, q]);
  const cur = options.find((o) => o.value === value);

  const place = useCallback(() => {
    const b = trigger.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const want = Math.min(340, (pop.current?.scrollHeight ?? 340) + 2);
    const up = below < Math.min(want, 220) && above > below;
    const width = Math.min(vw - 16, Math.max(r.width, 280));
    const left = Math.max(8, Math.min(vw - width - 8, r.left));
    setPos(up ? { left, bottom: vh - r.top + 4, width, max: Math.min(340, above), up } : { left, top: r.bottom + 4, width, max: Math.min(340, below), up });
  }, []);

  const doOpen = useCallback(() => {
    const sh = window.matchMedia("(max-width: 700px)").matches;
    setSheet(sh);
    setQ("");
    const i = options.findIndex((o) => o.value === value);
    setActive(Math.max(0, i));
    setOpen(true);
  }, [options, value]);

  const doClose = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  }, []);

  const pick = useCallback(
    (o: Opt | undefined) => {
      if (!o) return;
      if (o.value !== value) onChange(o.value);
      doClose();
    },
    [value, onChange, doClose],
  );

  useLayoutEffect(() => {
    if (open && !sheet) place();
  }, [open, sheet, place, shown.length]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const n = e.target as Node;
      if (pop.current?.contains(n) || trigger.current?.contains(n)) return;
      doClose(false);
    };
    const onMove = () => !sheet && place();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        doClose();
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, sheet, place, doClose]);

  // focus the filter box (not on a phone: the keyboard would cover the sheet) and keep the active option in view
  useEffect(() => {
    if (open && searchable && !sheet) search.current?.focus({ preventScroll: true });
  }, [open, searchable, sheet]);
  useEffect(() => {
    if (!open) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, active, shown]);

  const move = (n: number) => setActive((a) => Math.max(0, Math.min(shown.length - 1, a + n)));
  const onListKey = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (k === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (k === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (k === "PageDown") {
      e.preventDefault();
      move(8);
    } else if (k === "PageUp") {
      e.preventDefault();
      move(-8);
    } else if (k === "Home" && !searchable) {
      e.preventDefault();
      setActive(0);
    } else if (k === "End" && !searchable) {
      e.preventDefault();
      setActive(shown.length - 1);
    } else if (k === "Enter" || (k === " " && !searchable)) {
      e.preventDefault();
      pick(shown[active]);
    } else if (k === "Tab") {
      doClose(false);
    } else if (!searchable && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // type-ahead: the first option that starts with what was typed
      const now = Date.now();
      typed.current.s = now - typed.current.t > 700 ? k : typed.current.s + k;
      typed.current.t = now;
      const s = fold(typed.current.s);
      const i = shown.findIndex((o) => fold(o.label).startsWith(s));
      if (i >= 0) setActive(i);
    }
  };

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (open) {
      onListKey(e);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      doOpen();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      doOpen();
    }
  };

  const activeId = open && shown[active] ? `${id}-o${active}` : undefined;
  const popup = open ? (
    <>
      {sheet ? <div className="sel-scrim" onPointerDown={() => doClose(false)} aria-hidden="true" /> : null}
      <div
        ref={pop}
        className={`sel-pop${sheet ? " is-sheet" : ""}${pos?.up ? " is-up" : ""}`}
        style={sheet ? undefined : pos ? { left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.max } : { left: -9999, top: 0, width: 220 }}
      >
        {searchable ? (
          <div className="sel-find">
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              aria-label={`${label}: ${t("Type to filter")}`}
              placeholder={t("Type to filter")}
              autoComplete="off"
              spellCheck={false}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={onListKey}
            />
          </div>
        ) : null}
        <ul ref={list} id={listId} className="sel-list" role="listbox" aria-label={label} tabIndex={-1}>
          {shown.map((o, i) => (
            <li
              key={o.value || "__all"}
              id={`${id}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={o.value === value}
              className={`sel-opt${i === active ? " is-active" : ""}${o.value === value ? " is-sel" : ""}`}
              onPointerMove={() => i !== active && setActive(i)}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              <span className="sel-ck" aria-hidden="true">
                {o.value === value ? "✓" : ""}
              </span>
              <span className="sel-ot">{o.label}</span>
            </li>
          ))}
          {!shown.length ? (
            <li className="sel-none" role="presentation">
              {t("No match")}
            </li>
          ) : null}
        </ul>
      </div>
    </>
  ) : null;

  return (
    <span className={`sel ${className}`}>
      <button
        ref={trigger}
        type="button"
        className={`sel-btn${mono ? " is-mono" : ""}${open ? " is-open" : ""}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={!searchable ? activeId : undefined}
        aria-label={`${label}: ${cur?.label ?? ""}`}
        onClick={() => (open ? doClose() : doOpen())}
        onKeyDown={onTriggerKey}
      >
        <span className="sel-v">{cur?.label ?? ""}</span>
        <svg className="sel-ch" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </button>
      {popup && typeof document !== "undefined" ? createPortal(popup, document.body) : null}
    </span>
  );
}
