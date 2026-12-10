/**
 * The first page of a paper, rendered at build time.
 *
 * pdf.js runs in Node here, drawing onto @napi-rs/canvas (pdf.js's own
 * optional dependency, so nothing extra is installed), and sharp turns the
 * page into a small WebP that is inlined as a data URL. A research entry then
 * arrives with its page and page count already in the HTML: the browser loads
 * neither pdf.js (~1.7 MB) nor the PDF for it. Drawing these in the browser
 * made the thumbnails slow to appear and cost half a second of blocked main
 * thread mid-scroll on a slower machine.
 *
 * Returns null if the PDF can't be read or the renderer isn't available; the
 * entry then falls back to drawing in the browser (scripts/paper-thumbs.ts).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export interface PaperThumb {
  src: string;
  count: number;
}

/** CSS width of the slot (4.6rem ≈ 87px), drawn at 2× for sharp screens. */
const PIXELS = 192;

const cache = new Map<string, Promise<PaperThumb | null>>();

export function paperThumb(href: string): Promise<PaperThumb | null> {
  if (!cache.has(href)) cache.set(href, render(href));
  return cache.get(href)!;
}

// pdf.js uses Promise.withResolvers (Node 22+). CI builds on 22, but a build
// on Node 20 would otherwise lose every thumbnail to "is not a function".
const P = Promise as PromiseConstructor & { withResolvers?: unknown };
P.withResolvers ??= function <T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

async function render(href: string): Promise<PaperThumb | null> {
  if (!/^\/[^?#]+\.pdf$/i.test(href)) return null;
  try {
    const [{ getDocument }, { createCanvas }] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("@napi-rs/canvas"),
    ]);
    const data = new Uint8Array(await readFile(join(process.cwd(), "public", decodeURI(href))));
    const task = getDocument({ data, useSystemFonts: false });
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PIXELS / base.width });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    // pdf.js's types expect a DOM canvas; the napi canvas implements the same API.
    await page.render({ canvas: canvas as never, canvasContext: context as never, viewport }).promise;
    const webp = await sharp(canvas.toBuffer("image/png")).webp({ quality: 82 }).toBuffer();
    const count = doc.numPages;
    await task.destroy();
    return { src: `data:image/webp;base64,${webp.toString("base64")}`, count };
  } catch (error) {
    console.warn(`[paper-thumb] could not render ${href}:`, (error as Error).message);
    return null;
  }
}
