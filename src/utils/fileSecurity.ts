const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 50_000_000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface ImageValidationResult {
  width: number;
  height: number;
  mimeType: string;
}

function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return 'image/png';
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  ) return 'image/webp';
  return null;
}

async function imageDimensions(file: File): Promise<{ width: number; height: number }> {
  if ('createImageBitmap' in globalThis) {
    const bitmap = await createImageBitmap(file);
    try {
      return { width: bitmap.width, height: bitmap.height };
    } finally {
      bitmap.close();
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('A imagem não pôde ser decodificada com segurança.'));
    };
    image.src = url;
  });
}

export async function validateImageFile(file: File): Promise<ImageValidationResult> {
  if (file.size <= 0) throw new Error('O arquivo de imagem está vazio.');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Imagem excede o limite de 15 MB.');
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Formato não permitido. Use JPEG, PNG ou WebP.');
  }

  const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const detectedMime = detectImageMime(signature);
  if (!detectedMime || detectedMime !== file.type) {
    throw new Error('Tipo real do arquivo não corresponde ao formato declarado.');
  }

  const { width, height } = await imageDimensions(file);
  if (!width || !height || width * height > MAX_IMAGE_PIXELS) {
    throw new Error('Imagem excede o limite de 50 megapixels.');
  }

  return { width, height, mimeType: detectedMime };
}

export function fitRenderDimensions(width: number, height: number, maxDimension = 4096, maxPixels = 16_000_000) {
  let scale = Math.min(1, maxDimension / Math.max(width, height));
  const scaledPixels = width * height * scale * scale;
  if (scaledPixels > maxPixels) {
    scale *= Math.sqrt(maxPixels / scaledPixels);
  }
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
