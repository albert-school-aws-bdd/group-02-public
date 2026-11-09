// Reads the text of a PDF in the browser (pdfjs-dist, legacy build, worker served from /pdf.worker.legacy.min.mjs).
// The file never leaves the computer.

export type PdfText = { pages: number; text: string; chars: number };

type Item = { str: string; hasEOL?: boolean; transform: number[]; height?: number };

export async function readPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<PdfText> {
  // legacy build: the standard build needs very recent JavaScript that Safari and older browsers lack
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.legacy.min.mjs";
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
