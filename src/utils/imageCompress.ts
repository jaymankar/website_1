export async function compressImageToObjectUrl(
  file: File,
  maxDimension = 1400,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(tempUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(tempUrl);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Image compression failed'));
              return;
            }
            resolve(URL.createObjectURL(blob));
          },
          'image/jpeg',
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(tempUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('Could not read image'));
    };

    img.src = tempUrl;
  });
}

/**
 * Compresses an uploaded image to a compact JPEG data URL suitable for
 * persisting in localStorage and sharing cleanly between creator preview and guest view.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 960,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(tempUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(tempUrl);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (err) {
        URL.revokeObjectURL(tempUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('Could not read image'));
    };

    img.src = tempUrl;
  });
}

/**
 * Resizes an uploaded PNG/WebP image while strictly preserving alpha transparency.
 * Returns a PNG data URL so settings persist cleanly in preview and saved configuration.
 */
export async function processTransparentPngDataUrl(
  file: File,
  maxDimension = 380
): Promise<string> {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const srcW = Math.max(1, img.width);
        const srcH = Math.max(1, img.height);
        const scratch = document.createElement('canvas');
        scratch.width = srcW;
        scratch.height = srcH;
        const sctx = scratch.getContext('2d');
        if (!sctx) {
          URL.revokeObjectURL(tempUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        sctx.clearRect(0, 0, srcW, srcH);
        sctx.drawImage(img, 0, 0, srcW, srcH);

        // Trim excessive empty transparent padding so uploaded stickers render large & crisp
        let cropX = 0;
        let cropY = 0;
        let cropW = srcW;
        let cropH = srcH;
        try {
          const pixels = sctx.getImageData(0, 0, srcW, srcH).data;
          let minX = srcW;
          let minY = srcH;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < srcH; y += 1) {
            for (let x = 0; x < srcW; x += 1) {
              const alpha = pixels[(y * srcW + x) * 4 + 3];
              if (alpha > 10) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX >= minX && maxY >= minY) {
            const pad = Math.max(2, Math.round(Math.max(maxX - minX, maxY - minY) * 0.03));
            cropX = Math.max(0, minX - pad);
            cropY = Math.max(0, minY - pad);
            cropW = Math.min(srcW - cropX, maxX - minX + 1 + pad * 2);
            cropH = Math.min(srcH - cropY, maxY - minY + 1 + pad * 2);
          }
        } catch {
          // If pixel read fails, fall back cleanly to original bounds
        }

        let width = cropW;
        let height = cropH;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(tempUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(scratch, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(tempUrl);

        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        URL.revokeObjectURL(tempUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('Could not read PNG image'));
    };

    img.src = tempUrl;
  });
}

export function formatDaysTogether(dateIso: string): number {
  if (!dateIso) return 0;
  const start = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 0;
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatPrettyDate(dateIso: string): string {
  if (!dateIso) return 'today';
  const d = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
