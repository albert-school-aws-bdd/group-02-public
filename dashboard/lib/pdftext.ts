// Reads the text of a PDF in the browser (pdfjs-dist, legacy build, worker served from /pdf.worker.legacy.min.mjs).
// The file never leaves the computer.

export type PdfText = { pages: number; text: string; chars: number };

type Item = { str: string; hasEOL?: boolean; transform: number[]; height?: number };

// Safari (even 26) cannot iterate a ReadableStream with "for await", which pdf.js uses to stream text.
function polyfillStreamIteration() {
  const RS = (globalThis as unknown as { ReadableStream?: { prototype: Record<symbol, unknown> } }).ReadableStream;
  if (!RS || RS.prototype[Symbol.asyncIterator]) return;
  const iter = async function* (this: ReadableStream) {
    const reader = this.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
  };
  Object.defineProperty(RS.prototype, Symbol.asyncIterator, { value: iter, writable: true, configurable: true });
  if (!RS.prototype["values" as unknown as symbol]) Object.defineProperty(RS.prototype, "values", { value: iter, writable: true, configurable: true });
}

export async function readPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<PdfText> {
  polyfillStreamIteration();
  // legacy build: the standard build needs very recent JavaScript that Safari and older browsers lack
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.compat.mjs"; // adds the Safari fix, then loads the legacy worker
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  let text = "";
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let line = "";
      let lastY: number | null = null;
      let lastH = 10;
      for (const raw of content.items) {
        const it = raw as Item;
        if (typeof it.str !== "string") continue;
        const y = it.transform ? it.transform[5] : 0;
        const h = it.height || lastH || 10;
        if (lastY !== null && Math.abs(y - lastY) > h * 0.6 && line) {
          text += line + "\n";
          line = "";
        }
        line += it.str;
        lastY = y;
        lastH = h;
        if (it.hasEOL) {
          text += line + "\n";
          line = "";
          lastY = null;
        }
      }
      if (line) text += line + "\n";
      text += "\n";
      page.cleanup();
      onProgress?.(n, doc.numPages);
    }
  } finally {
    await task.destroy();
  }
  return { pages: doc.numPages, text, chars: text.replace(/\s+/g, "").length };
}
