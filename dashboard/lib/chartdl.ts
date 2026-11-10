"use client";
// Download a chart as SVG or PNG, built by hand (no library).
// The chart's DOM is cloned with its computed styles written inline (including ::before / ::after), wrapped in a
// self-contained SVG (foreignObject) on a black background with the chart title and the source line, and with the
// site fonts embedded. PNG draws that SVG on a canvas at 2x.

const PROPS = [
  "display", "position", "top", "right", "bottom", "left", "width", "height", "min-width", "min-height", "max-width", "max-height",
  "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style",
  "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "outline-width", "outline-style", "outline-color", "outline-offset",
  "background-color", "background-image", "background-size", "background-position", "background-repeat", "color", "opacity", "box-shadow", "box-sizing",
  "font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "line-height", "letter-spacing", "text-align", "text-transform", "text-decoration-line", "text-decoration-color", "text-underline-offset",
  "text-overflow", "white-space", "overflow-wrap", "word-break", "overflow-x", "overflow-y", "vertical-align", "writing-mode",
  "-webkit-line-clamp", "-webkit-box-orient",
  "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "align-items", "align-self", "justify-content", "justify-self", "order", "gap", "row-gap", "column-gap",
  "grid-template-columns", "grid-template-rows", "grid-template-areas", "grid-column-start", "grid-column-end", "grid-row-start", "grid-row-end", "grid-area",
  "transform", "transform-origin", "list-style-type", "visibility", "z-index", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "fill-opacity", "stroke-opacity", "filter", "clip-path",
];
// Properties that are useless (or wrong) once the element sits in a static image.
const SVG_TAGS = new Set(["path", "circle", "line", "rect", "g", "text", "svg", "polyline", "polygon", "defs", "pattern", "ellipse"]);

function inline(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  let css = "";
  for (const p of PROPS) {
    const v = cs.getPropertyValue(p);
    if (v) css += `${p}:${v};`;
  }
  (dst as HTMLElement).setAttribute("style", css + ((dst as HTMLElement).getAttribute("style") || "").replace(/transition[^;]*;?/g, ""));
  dst.removeAttribute("class");
  for (const a of ["data-tip", "tabindex", "role", "aria-label", "title", "aria-hidden", "aria-pressed", "aria-live"]) dst.removeAttribute(a);
}

/** Pseudo-elements that draw something (the hatching of the partial year) become real children. */
function pseudo(src: Element, dst: Element, which: "::before" | "::after") {
  if (SVG_TAGS.has(src.tagName.toLowerCase())) return;
  const ps = getComputedStyle(src, which);
  const c = ps.getPropertyValue("content");
  if (!c || c === "none" || c === "normal") return;
  const span = document.createElement("span");
  let pcss = "";
  for (const p of PROPS) {
    const v = ps.getPropertyValue(p);
    if (v) pcss += `${p}:${v};`;
  }
  span.setAttribute("style", pcss);
  const txt = c.replace(/^["']|["']$/g, "");
  if (txt) span.textContent = txt;
  if (which === "::before") dst.insertBefore(span, dst.firstChild);
  else dst.appendChild(span);
}

function cloneStyled(src: Element): Element {
  const dst = src.cloneNode(false) as Element;
  inline(src, dst);
  pseudo(src, dst, "::before");
  for (const k of Array.from(src.childNodes)) {
    if (k.nodeType === 1) {
      const el = k as Element;
      if (el.hasAttribute("data-nodl")) continue;
      dst.appendChild(cloneStyled(el));
    } else if (k.nodeType === 3) dst.appendChild(k.cloneNode(true));
  }
  pseudo(src, dst, "::after");
  return dst;
}

let fontCss: Promise<string> | null = null;
/** @font-face rules of the site with their font files embedded as data URIs (best effort). */
function embeddedFonts(): Promise<string> {
  return (fontCss ??= (async () => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const r of Array.from(rules)) {
        if (!(r instanceof CSSFontFaceRule)) continue;
        const src = r.style.getPropertyValue("src");
        const m = /url\(["']?([^"')]+)["']?\)/.exec(src);
        if (!m) continue;
        const url = new URL(m[1], sheet.href || location.href).href;
        if (seen.has(url)) continue;
        seen.add(url);
        try {
          const buf = await (await fetch(url)).arrayBuffer();
          let bin = "";
          const bytes = new Uint8Array(buf);
          for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          const fam = r.style.getPropertyValue("font-family");
          out.push(`@font-face{font-family:${fam};font-weight:${r.style.getPropertyValue("font-weight") || "400"};font-style:${r.style.getPropertyValue("font-style") || "normal"};src:url(data:font/woff2;base64,${btoa(bin)}) format("woff2");}`);
        } catch {
          /* a font that cannot be fetched falls back to the system font */
        }
      }
    }
    return out.join("\n");
  })());
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const PAD = 28;

export type ChartInfo = { title: string; source: string; filters: string };

export async function chartSvg(node: HTMLElement, info: ChartInfo): Promise<{ svg: string; w: number; h: number }> {
  const rect = node.getBoundingClientRect();
  const cw = Math.ceil(rect.width);
  const ch = Math.ceil(rect.height);
  const clone = cloneStyled(node) as HTMLElement;
  clone.style.margin = "0";
  clone.style.width = `${cw}px`;
  clone.style.height = `${ch}px`;
  const bodyFont = getComputedStyle(document.body).fontFamily;
  const monoFont = getComputedStyle(document.documentElement).getPropertyValue("--font-mono") || "monospace";
  const w = Math.max(cw + PAD * 2, 640);
  const titleY = PAD + 16;
  const filtersY = titleY + 24;
  const top = filtersY + 22;
  const h = top + ch + 20 + 26 + PAD / 2;
  const fonts = await embeddedFonts().catch(() => "");
  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<style>${fonts}</style>` +
    `<rect width="${w}" height="${h}" fill="#000"/>` +
    `<text x="${PAD}" y="${titleY}" fill="#fff" font-family='${esc(bodyFont)}' font-weight="500" font-size="18">${esc(info.title)}</text>` +
    `<text x="${PAD}" y="${filtersY}" fill="#a3a3a3" font-family='${esc(bodyFont)}' font-size="12">${esc(info.filters)}</text>` +
    `<foreignObject x="${PAD}" y="${top}" width="${cw}" height="${ch}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${cw}px;height:${ch}px;background:#000;color:#fff;">${xhtml}</div></foreignObject>` +
    `<text x="${PAD}" y="${h - PAD / 2 - 4}" fill="#a3a3a3" font-family='${esc(monoFont)}, monospace' font-size="11">${esc(info.source)}</text>` +
    `</svg>`;
  return { svg, w, h };
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const fileName = (screen: string, ext: "png" | "svg", part?: string) => {
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `cloud-footprint-${slug(screen)}${part ? `-${slug(part)}` : ""}-${iso}.${ext}`;
};

export async function downloadChart(node: HTMLElement, info: ChartInfo, screen: string, format: "png" | "svg"): Promise<void> {
  const { svg, w, h } = await chartSvg(node, info);
  const part = info.title;
  if (format === "svg") {
    save(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: "image/svg+xml;charset=utf-8" }), fileName(screen, "svg", part));
    return;
  }
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => {
      img.onload = () => ok();
      img.onerror = () => bad(new Error("image"));
      img.src = url;
    });
    const scale = 2;
    const cv = document.createElement("canvas");
    cv.width = w * scale;
    cv.height = h * scale;
    const g = cv.getContext("2d");
    if (!g) throw new Error("canvas");
    g.fillStyle = "#000";
    g.fillRect(0, 0, cv.width, cv.height);
    g.scale(scale, scale);
    g.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/png"));
    if (!blob) throw new Error("blob");
    save(blob, fileName(screen, "png", part));
  } finally {
    /* nothing to release: the image comes from a data URL */
  }
}

/**
 * A DOM node (the share card) as a PNG, drawn the same way as the charts: styled clone inside a self-contained SVG
 * (foreignObject) on a black margin, then a canvas at 2x. `tweak` can adjust the clone before it is serialised.
 */
export async function nodeToPng(node: HTMLElement, opts: { pad?: number; scale?: number; tweak?: (clone: HTMLElement) => void } = {}): Promise<Blob> {
  const pad = opts.pad ?? 32;
  const scale = opts.scale ?? 2;
  const rect = node.getBoundingClientRect();
  const cw = Math.ceil(rect.width);
  const ch = Math.ceil(rect.height);
  const clone = cloneStyled(node) as HTMLElement;
  clone.style.margin = "0";
  clone.style.width = `${cw}px`;
  clone.style.height = `${ch}px`;
  clone.style.transform = "none";
  clone.style.opacity = "1";
  opts.tweak?.(clone);
  const w = cw + pad * 2;
  const h = ch + pad * 2;
  const fonts = await embeddedFonts().catch(() => "");
  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<style>${fonts}</style>` +
    `<rect width="${w}" height="${h}" fill="#000"/>` +
    `<foreignObject x="${pad}" y="${pad}" width="${cw}" height="${ch}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${cw}px;height:${ch}px;">${xhtml}</div></foreignObject>` +
    `</svg>`;
  const img = new Image();
  await new Promise<void>((ok, bad) => {
    img.onload = () => ok();
    img.onerror = () => bad(new Error("image"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const cv = document.createElement("canvas");
  cv.width = w * scale;
  cv.height = h * scale;
  const g = cv.getContext("2d");
  if (!g) throw new Error("canvas");
  g.fillStyle = "#000";
  g.fillRect(0, 0, cv.width, cv.height);
  g.scale(scale, scale);
  g.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/png"));
  if (!blob) throw new Error("blob");
  return blob;
}

export async function downloadNodePng(node: HTMLElement, screen: string, part: string, opts?: Parameters<typeof nodeToPng>[1]): Promise<void> {
  save(await nodeToPng(node, opts), fileName(screen, "png", part));
}
