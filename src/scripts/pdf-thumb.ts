/**
 * First pages of a PDF, drawn small, for the hover preview (previews.ts).
 *
 * pdf.js is imported only when a reader first hovers a PDF link, so pages that
 * never do so pay nothing for it. With auto-fetch and streaming off, pdf.js
 * asks the server for byte ranges, so a 10 MB portfolio costs roughly its
 * first page, not the whole file.
 */
type PdfLib = typeof import("pdfjs-dist");

let lib: Promise<PdfLib> | null = null;

function load(): Promise<PdfLib> {
  lib ??= Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  return lib;
}

export interface PdfThumbs {
  /** Total pages in the document. */
  count: number;
  /** The document's own title from its metadata, if it set one. */
  title?: string;
  /** Page 1 as an image URL; ready when this object is. */
  first: string;
  /** Pages 2 and 3, drawn after the first is on screen. */
  rest: Promise<string[]>;
}

const WIDTH = 300; // CSS pixels; the preview is about this wide.

export async function pdfThumbs(href: string, more = 2, width = WIDTH): Promise<PdfThumbs> {
  const pdfjs = await load();
  const doc = await pdfjs.getDocument({ url: href, disableAutoFetch: true, disableStream: true })
    .promise;

  const draw = async (n: number) => {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = (width * Math.min(window.devicePixelRatio || 1, 2)) / base.width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/webp", 0.85);
  };

  const meta = await doc.getMetadata().catch(() => null);
  const info = meta?.info as { Title?: string } | undefined;
  const first = await draw(1);
  const rest = (async () => {
    const out: string[] = [];
    for (let n = 2; n <= Math.min(1 + more, doc.numPages); n++) out.push(await draw(n));
    return out;
  })().catch(() => []);
  return { count: doc.numPages, title: info?.Title?.trim() || undefined, first, rest };
}
