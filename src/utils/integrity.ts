import type { CapturedEvidence, CaptureSource, IndustryNiche, WeatherData } from '../types';

type NicheMetadata = CapturedEvidence['nicheMetadata'];

interface ManifestCoordinatesV2 {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number;
  heading: number | null;
  gpsCapturedAt: string | null;
  gpsVerified: boolean;
}

interface IntegrityManifestV2 {
  integrityVersion: '2';
  capturedAt: string;
  captureSource: CaptureSource;
  project: string;
  operator: string;
  note: string;
  address: string;
  coordinates: ManifestCoordinatesV2;
  originalHashSha256: string;
}

export interface IntegrityManifest {
  integrityVersion: '3';
  capturedAt: string;
  timeSource: 'device';
  captureSource: CaptureSource;
  niche: IndustryNiche;
  project: string;
  operator: {
    name: string;
    role: string;
  };
  note: string;
  address: string;
  weather: WeatherData;
  coordinates: {
    latitude: number | null;
    longitude: number | null;
    altitude: number | null;
    accuracy: number | null;
    heading: number | null;
    gpsCapturedAt: string | null;
    gpsVerified: boolean;
  };
  nicheMetadata: NicheMetadata;
  originalHashSha256: string;
  previousManifestHashSha256: string | null;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/jpeg',
  quality = 0.94
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Não foi possível codificar a imagem.'));
    }, type, quality);
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Falha ao converter a imagem para Data URL.'));
    reader.onerror = () => reject(reader.error || new Error('Falha ao ler a imagem.'));
    reader.readAsDataURL(blob);
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256ArrayBuffer(buffer: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API indisponível. SHA-256 não pode ser calculado com segurança neste ambiente.');
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256Blob(blob: Blob): Promise<string> {
  return sha256ArrayBuffer(await blob.arrayBuffer());
}

export async function sha256Text(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const copied = new Uint8Array(bytes.byteLength);
  copied.set(bytes);
  return sha256ArrayBuffer(copied.buffer);
}

function sortObject(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObject);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, sortObject(item)])
    );
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(sortObject(value));
}

export async function createIntegrityManifestHash(manifest: IntegrityManifest | IntegrityManifestV2): Promise<string> {
  return sha256Text(stableStringify(manifest));
}

export interface IntegrityVerificationResult {
  supported: boolean;
  originalMatches: boolean;
  manifestMatches: boolean;
  stampedMatches: boolean;
  allMatch: boolean;
  details?: string;
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error('Não foi possível ler a imagem armazenada.');
  return response.blob();
}

function buildManifestV2(evidence: CapturedEvidence, originalHash: string): IntegrityManifestV2 {
  return {
    integrityVersion: '2',
    capturedAt: evidence.timestamp,
    captureSource: evidence.captureSource!,
    project: evidence.project,
    operator: evidence.operatorName,
    note: evidence.note,
    address: evidence.address,
    coordinates: {
      latitude: evidence.gpsVerified ? evidence.coordinates.latitude : 0,
      longitude: evidence.gpsVerified ? evidence.coordinates.longitude : 0,
      altitude: evidence.gpsVerified ? evidence.coordinates.altitude : null,
      accuracy: evidence.gpsVerified ? evidence.coordinates.accuracy : 0,
      heading: evidence.gpsVerified ? evidence.coordinates.heading : null,
      gpsCapturedAt: evidence.gpsVerified ? (evidence.gpsCapturedAt ?? null) : null,
      gpsVerified: Boolean(evidence.gpsVerified),
    },
    originalHashSha256: originalHash,
  };
}

export function buildManifestV3(evidence: CapturedEvidence, originalHash: string): IntegrityManifest {
  const gpsVerified = Boolean(evidence.gpsVerified);
  return {
    integrityVersion: '3',
    capturedAt: evidence.timestamp,
    timeSource: 'device',
    captureSource: evidence.captureSource!,
    niche: evidence.niche,
    project: evidence.project,
    operator: {
      name: evidence.operatorName,
      role: evidence.operatorRole,
    },
    note: evidence.note,
    address: evidence.address,
    weather: { ...evidence.weather },
    coordinates: {
      latitude: gpsVerified ? evidence.coordinates.latitude : null,
      longitude: gpsVerified ? evidence.coordinates.longitude : null,
      altitude: gpsVerified ? evidence.coordinates.altitude : null,
      accuracy: gpsVerified ? evidence.coordinates.accuracy : null,
      heading: gpsVerified ? evidence.coordinates.heading : null,
      gpsCapturedAt: gpsVerified ? (evidence.gpsCapturedAt ?? null) : null,
      gpsVerified,
    },
    nicheMetadata: { ...evidence.nicheMetadata },
    originalHashSha256: originalHash,
    previousManifestHashSha256: evidence.previousManifestHashSha256 ?? null,
  };
}

export async function verifyEvidenceIntegrity(evidence: CapturedEvidence): Promise<IntegrityVerificationResult> {
  if (
    (evidence.integrityVersion !== '2' && evidence.integrityVersion !== '3') ||
    evidence.integrityStatus !== 'local-sha256' ||
    !evidence.originalUrl ||
    !evidence.originalHashSha256 ||
    !evidence.manifestHashSha256 ||
    !evidence.stampedHashSha256 ||
    !evidence.captureSource
  ) {
    return {
      supported: false,
      originalMatches: false,
      manifestMatches: false,
      stampedMatches: false,
      allMatch: false,
      details: 'Registro legado sem cadeia de integridade completa.',
    };
  }

  const [originalHash, stampedHash] = await Promise.all([
    sha256Blob(await dataUrlToBlob(evidence.originalUrl)),
    sha256Blob(await dataUrlToBlob(evidence.url)),
  ]);

  const manifest = evidence.integrityVersion === '3'
    ? buildManifestV3(evidence, originalHash)
    : buildManifestV2(evidence, originalHash);
  const manifestHash = await createIntegrityManifestHash(manifest);

  const originalMatches = originalHash === evidence.originalHashSha256;
  const manifestMatches = manifestHash === evidence.manifestHashSha256;
  const stampedMatches = stampedHash === evidence.stampedHashSha256;

  return {
    supported: true,
    originalMatches,
    manifestMatches,
    stampedMatches,
    allMatch: originalMatches && manifestMatches && stampedMatches,
  };
}
