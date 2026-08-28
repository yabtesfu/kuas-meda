// ---------------------------------------------------------------------------
// Client side image preparation, the way the big photo apps do it: scale to a
// sane resolution in halving steps with high quality resampling, then encode
// WebP. One oversized phone photo becomes a small, sharp upload instead of a
// heavy original the browser later squeezes badly.
//
// Halving matters: a single drawImage from 4000px to 500px lets the sampler
// skip pixels, which is exactly the mush the small avatars showed. Stepping
// down by factors of two keeps every pixel in play at each stage.
// ---------------------------------------------------------------------------

const WEBP_QUALITY = 0.88;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to the tag based decode */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Draw `src` onto a fresh canvas of the given size with the good sampler on. */
function draw(
  src: CanvasImageSource,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, sw, sh, 0, 0, dw, dh);
  return canvas;
}

/** Halve repeatedly until one more halving would undershoot the target. */
export function stepDown(
  src: CanvasImageSource,
  width: number,
  height: number,
  targetW: number,
  targetH: number,
): HTMLCanvasElement {
  let stage: CanvasImageSource = src;
  let w = width;
  let h = height;
  while (w / 2 >= targetW && h / 2 >= targetH) {
    stage = draw(stage, w, h, Math.round(w / 2), Math.round(h / 2));
    w = Math.round(w / 2);
    h = Math.round(h / 2);
  }
  return draw(stage, w, h, targetW, targetH);
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

/**
 * Shrink a picked image so its longest edge is at most `maxEdge`, encoded as
 * WebP. Anything that is not a still image (or that cannot be decoded) comes
 * back untouched, and so does a file the shrink would actually make bigger.
 */
export async function shrinkImage(
  file: File,
  maxEdge: number,
  quality: number = WEBP_QUALITY,
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    return file;
  }

  const w = "naturalWidth" in source ? source.naturalWidth : source.width;
  const h = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!w || !h) return file;

  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));

  try {
    const canvas = scale < 1 ? stepDown(source, w, h, dw, dh) : draw(source, w, h, w, h);
    const blob = await encode(canvas, quality);
    if (!blob) return file;
    if (scale === 1 && blob.size >= file.size) return file;
    const stem = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${stem}.webp`, { type: "image/webp" });
  } catch {
    return file;
  } finally {
    if ("close" in source) source.close();
  }
}
