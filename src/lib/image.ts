/**
 * Prépare une image importée en data URL, en gardant une bonne qualité.
 * - Si l'image est raisonnable (≤ maxSize px et ≤ keepBytes), le fichier d'origine est gardé tel quel.
 * - Sinon elle est redimensionnée avec un lissage de haute qualité, puis encodée en WebP
 *   (ou JPEG si le navigateur ne sait pas faire de WebP).
 */
export async function fileToCompressedDataUrl(
  file: File,
  maxSize = 3200,
  quality = 0.92,
  keepBytes = 2.5 * 1024 * 1024,
): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = raw;
  });
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  if (longest <= maxSize && file.size <= keepBytes) return raw;

  const scale = Math.min(1, maxSize / longest);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return raw;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", quality);
  const out = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
  // Si la version réencodée n'est pas plus légère, on garde l'original.
  return out.length < raw.length ? out : raw;
}
