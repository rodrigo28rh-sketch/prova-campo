import type { CapturedEvidence, ProjectWorkspace } from '../types';
import { blobToDataUrl, buildManifestV3, createIntegrityManifestHash, sha256Blob } from './integrity';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';
const SESSION_KEY = 'prova-campo-cloud-session-v1';
const BUCKET = 'prova-campo-evidences';

export interface CloudUser {
  id: string;
  email?: string;
}

export interface CloudSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: CloudUser;
}

export interface CloudEvidenceRestoreResult {
  evidences: CapturedEvidence[];
  failures: number;
}

function configured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

export function isCloudConfigured(): boolean {
  return configured();
}

function baseHeaders(session?: CloudSession): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    'content-type': 'application/json',
  };
  if (session?.access_token) headers.authorization = `Bearer ${session.access_token}`;
  return headers;
}

async function parseError(response: Response): Promise<Error> {
  let message = `HTTP ${response.status}`;
  try {
    const data = await response.json() as Record<string, unknown>;
    message = String(data.msg ?? data.message ?? data.error_description ?? data.error ?? message);
  } catch {
    try { message = (await response.text()).slice(0, 300) || message; } catch { /* noop */ }
  }
  return new Error(message);
}

function normalizeSession(data: Record<string, any>): CloudSession {
  const expiresIn = Number(data.expires_in ?? 3600);
  return {
    access_token: String(data.access_token),
    refresh_token: String(data.refresh_token),
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: { id: String(data.user?.id ?? ''), email: data.user?.email ? String(data.user.email) : undefined },
  };
}

export function loadCloudSession(): CloudSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as CloudSession;
    if (!session?.access_token || !session?.refresh_token || !session?.user?.id) return null;
    return session;
  } catch {
    return null;
  }
}

export function saveCloudSession(session: CloudSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) window.localStorage.removeItem(SESSION_KEY);
  else window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function signInWithPassword(email: string, password: string): Promise<CloudSession> {
  if (!configured()) throw new Error('Nuvem não configurada neste build.');
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!response.ok) throw await parseError(response);
  const session = normalizeSession(await response.json());
  saveCloudSession(session);
  return session;
}

export async function refreshCloudSession(session: CloudSession): Promise<CloudSession> {
  if (!configured()) throw new Error('Nuvem não configurada neste build.');
  if (session.expires_at - Math.floor(Date.now() / 1000) > 90) return session;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!response.ok) {
    saveCloudSession(null);
    throw await parseError(response);
  }
  const refreshed = normalizeSession(await response.json());
  saveCloudSession(refreshed);
  return refreshed;
}

export async function requestPasswordRecovery(email: string): Promise<void> {
  if (!configured()) throw new Error('Nuvem não configurada neste build.');
  const response = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ email: email.trim() }),
  });
  if (!response.ok) throw await parseError(response);
}

export async function signOutCloud(session?: CloudSession | null): Promise<void> {
  try {
    if (session?.access_token && configured()) {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: baseHeaders(session) });
    }
  } catch {
    // Encerramento local continua mesmo se a rede estiver indisponível.
  } finally {
    saveCloudSession(null);
  }
}

export async function validateSession(session: CloudSession): Promise<CloudSession> {
  const fresh = await refreshCloudSession(session);
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: baseHeaders(fresh) });
  if (!response.ok) throw await parseError(response);
  const user = await response.json() as Record<string, any>;
  const validated = { ...fresh, user: { id: String(user.id), email: user.email ? String(user.email) : undefined } };
  saveCloudSession(validated);
  return validated;
}

export async function createCloudProject(session: CloudSession, project: ProjectWorkspace): Promise<ProjectWorkspace> {
  const fresh = await refreshCloudSession(session);
  const response = await fetch(`${SUPABASE_URL}/rest/v1/pc_projects`, {
    method: 'POST',
    headers: { ...baseHeaders(fresh), prefer: 'return=representation' },
    body: JSON.stringify({
      owner_id: fresh.user.id,
      name: project.name,
      code: project.code,
      client: project.client,
      address: project.address,
    }),
  });
  if (!response.ok) {
    if (response.status === 409) {
      const existing = await findCloudProjectByCode(fresh, project.code);
      if (existing) return { ...project, cloudId: existing.id };
    }
    throw await parseError(response);
  }
  const rows = await response.json() as Array<{ id: string }>;
  if (!rows[0]?.id) throw new Error('Projeto criado sem ID retornado.');
  return { ...project, cloudId: rows[0].id };
}

async function findCloudProjectByCode(session: CloudSession, code: string): Promise<{ id: string } | null> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/pc_projects?select=id&code=eq.${encodeURIComponent(code)}&limit=1`, {
    headers: baseHeaders(session),
  });
  if (!response.ok) return null;
  const rows = await response.json() as Array<{ id: string }>;
  return rows[0] ?? null;
}

export async function listCloudProjects(session: CloudSession): Promise<ProjectWorkspace[]> {
  const fresh = await refreshCloudSession(session);
  const response = await fetch(`${SUPABASE_URL}/rest/v1/pc_projects?select=id,name,code,client,address,archived_at&archived_at=is.null&order=created_at.asc`, {
    headers: baseHeaders(fresh),
  });
  if (!response.ok) throw await parseError(response);
  const rows = await response.json() as Array<Record<string, any>>;
  return rows.map((row) => ({
    id: `cloud-${row.id}`,
    cloudId: String(row.id),
    name: String(row.name),
    code: String(row.code),
    defaultNiche: 'obra',
    client: String(row.client ?? 'Não informado'),
    address: String(row.address ?? ''),
    leadEngineer: 'Não informado',
    memberCount: 1,
    totalEvidences: 0,
  }));
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error('Falha ao ler imagem local para sincronização.');
  return response.blob();
}

function extensionFor(blob: Blob): string {
  if (blob.type === 'image/png') return 'png';
  if (blob.type === 'image/webp') return 'webp';
  return 'jpg';
}

async function uploadObject(session: CloudSession, path: string, blob: Blob): Promise<void> {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      authorization: `Bearer ${session.access_token}`,
      'content-type': blob.type || 'application/octet-stream',
      'x-upsert': 'false',
    },
    body: blob,
  });
  if (!response.ok) {
    const text = await response.text();
    if (response.status === 400 && /already exists/i.test(text)) return;
    throw new Error(text.slice(0, 300) || `Upload falhou (${response.status}).`);
  }
}

export async function syncEvidenceToCloud(
  session: CloudSession,
  project: ProjectWorkspace,
  evidence: CapturedEvidence,
): Promise<{ project: ProjectWorkspace; evidence: CapturedEvidence; session: CloudSession }> {
  if (!evidence.originalUrl || !evidence.originalHashSha256 || !evidence.stampedHashSha256 || !evidence.manifestHashSha256 || !evidence.captureSource) {
    throw new Error('Evidência local incompleta para sincronização.');
  }
  const fresh = await refreshCloudSession(session);
  const cloudProject = project.cloudId ? project : await createCloudProject(fresh, project);
  const projectId = cloudProject.cloudId!;
  const [originalBlob, stampedBlob] = await Promise.all([dataUrlToBlob(evidence.originalUrl), dataUrlToBlob(evidence.url)]);
  const originalPath = `${projectId}/${evidence.id}/original.${extensionFor(originalBlob)}`;
  const stampedPath = `${projectId}/${evidence.id}/stamped.${extensionFor(stampedBlob)}`;

  await uploadObject(fresh, originalPath, originalBlob);
  await uploadObject(fresh, stampedPath, stampedBlob);

  const manifest = buildManifestV3(evidence, evidence.originalHashSha256);
  const recomputedManifestHash = await createIntegrityManifestHash(manifest);
  if (recomputedManifestHash !== evidence.manifestHashSha256) throw new Error('Manifesto local divergiu antes do envio.');
  const [originalHash, stampedHash] = await Promise.all([sha256Blob(originalBlob), sha256Blob(stampedBlob)]);
  if (originalHash !== evidence.originalHashSha256 || stampedHash !== evidence.stampedHashSha256) {
    throw new Error('Imagem local divergiu do SHA-256 antes do envio.');
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/attest-evidence`, {
    method: 'POST',
    headers: baseHeaders(fresh),
    body: JSON.stringify({
      projectId,
      evidenceId: evidence.id,
      captureSource: evidence.captureSource,
      capturedAt: evidence.timestamp,
      operatorName: evidence.operatorName,
      originalPath,
      stampedPath,
      originalHashSha256: evidence.originalHashSha256,
      stampedHashSha256: evidence.stampedHashSha256,
      manifestHashSha256: evidence.manifestHashSha256,
      previousManifestHashSha256: evidence.previousManifestHashSha256 ?? null,
      manifest,
    }),
  });
  if (!response.ok) throw await parseError(response);
  const attestation = await response.json() as Record<string, any>;
  const updated: CapturedEvidence = {
    ...evidence,
    cloudProjectId: projectId,
    cloudOriginalPath: originalPath,
    cloudStampedPath: stampedPath,
    serverAttestation: {
      status: 'verified',
      signedAt: String(attestation.signedAt ?? ''),
      signer: String(attestation.signer ?? ''),
      signature: String(attestation.signature ?? ''),
    },
  };
  return { project: cloudProject, evidence: updated, session: fresh };
}

async function createSignedUrl(session: CloudSession, path: string): Promise<string> {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${BUCKET}/${path}`, {
    method: 'POST',
    headers: baseHeaders(session),
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  if (!response.ok) throw await parseError(response);
  const data = await response.json() as Record<string, any>;
  const signed = String(data.signedURL ?? data.signedUrl ?? '');
  if (!signed) throw new Error('Storage não retornou URL assinada.');
  return signed.startsWith('http') ? signed : `${SUPABASE_URL}/storage/v1${signed}`;
}

function dms(value: number, latitude: boolean): string {
  const absolute = Math.abs(value);
  const degrees = Math.floor(absolute);
  const minutesFloat = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = ((minutesFloat - minutes) * 60).toFixed(1);
  const direction = latitude ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E');
  return `${degrees}°${minutes}'${seconds}"${direction}`;
}

export async function restoreCloudEvidences(session: CloudSession): Promise<CloudEvidenceRestoreResult> {
  const fresh = await refreshCloudSession(session);
  const response = await fetch(`${SUPABASE_URL}/rest/v1/pc_evidences?select=*&archived_at=is.null&order=captured_at.desc`, {
    headers: baseHeaders(fresh),
  });
  if (!response.ok) throw await parseError(response);
  const rows = await response.json() as Array<Record<string, any>>;
  const evidences: CapturedEvidence[] = [];
  let failures = 0;
  for (const row of rows) {
    try {
      const [originalSignedUrl, stampedSignedUrl] = await Promise.all([
        createSignedUrl(fresh, String(row.original_path)),
        createSignedUrl(fresh, String(row.stamped_path)),
      ]);
      const [originalResponse, stampedResponse] = await Promise.all([fetch(originalSignedUrl), fetch(stampedSignedUrl)]);
      if (!originalResponse.ok || !stampedResponse.ok) throw new Error('Falha ao baixar evidência privada.');
      const [originalUrl, stampedUrl] = await Promise.all([
        blobToDataUrl(await originalResponse.blob()),
        blobToDataUrl(await stampedResponse.blob()),
      ]);
      const manifest = row.manifest as Record<string, any>;
      const coords = manifest.coordinates ?? {};
      const gpsVerified = Boolean(coords.gpsVerified);
      const latitude = gpsVerified ? Number(coords.latitude) : 0;
      const longitude = gpsVerified ? Number(coords.longitude) : 0;
      const capturedAt = String(row.captured_at);
      const date = new Date(capturedAt);
      const attResponse = await fetch(`${SUPABASE_URL}/rest/v1/pc_evidence_attestations?project_id=eq.${encodeURIComponent(String(row.project_id))}&evidence_id=eq.${encodeURIComponent(String(row.evidence_id))}&select=id,server_received_at,signer,signature&order=created_at.desc&limit=1`, { headers: baseHeaders(fresh) });
      const attRows = attResponse.ok ? await attResponse.json() as Array<Record<string, any>> : [];
      const att = attRows[0] ?? null;
      evidences.push({
        id: String(row.evidence_id),
        url: stampedUrl,
        originalUrl,
        timestamp: capturedAt,
        dateFormatted: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date).toUpperCase().replace(/ DE /g, ' '),
        timeFormatted: date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        niche: manifest.niche,
        project: String(manifest.project ?? 'Projeto'),
        address: String(manifest.address ?? ''),
        coordinates: {
          latitude, longitude,
          altitude: gpsVerified && coords.altitude != null ? Number(coords.altitude) : null,
          accuracy: gpsVerified && coords.accuracy != null ? Number(coords.accuracy) : 0,
          heading: gpsVerified && coords.heading != null ? Number(coords.heading) : null,
          formattedDec: gpsVerified ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` : 'GPS não associado à origem da imagem',
          formattedDms: gpsVerified ? `${dms(latitude, true)} ${dms(longitude, false)}` : 'GPS não associado à origem da imagem',
        },
        weather: manifest.weather ?? { condition: 'Não informado', temp: null, humidity: null, windSpeed: null },
        operatorName: String(manifest.operator?.name ?? row.operator_name ?? ''),
        operatorRole: String(manifest.operator?.role ?? 'Operador do registro'),
        note: String(manifest.note ?? ''),
        hashSha256: String(row.manifest_hash_sha256),
        originalHashSha256: String(row.original_hash_sha256),
        stampedHashSha256: String(row.stamped_hash_sha256),
        manifestHashSha256: String(row.manifest_hash_sha256),
        integrityVersion: '3',
        captureSource: row.capture_source,
        gpsVerified,
        gpsCapturedAt: gpsVerified ? String(coords.gpsCapturedAt ?? '') || null : null,
        timeSource: 'device',
        integrityStatus: 'local-sha256',
        previousManifestHashSha256: row.previous_manifest_hash_sha256 ? String(row.previous_manifest_hash_sha256) : null,
        nicheMetadata: manifest.nicheMetadata ?? {},
        cloudProjectId: String(row.project_id),
        cloudOriginalPath: String(row.original_path),
        cloudStampedPath: String(row.stamped_path),
        serverAttestation: att ? {
          status: 'verified', signedAt: String(att.server_received_at), signer: String(att.signer), signature: String(att.signature),
        } : { status: 'pending' },
      });
    } catch {
      failures += 1;
    }
  }
  return { evidences, failures };
}

export async function archiveCloudEvidence(session: CloudSession, projectId: string, evidenceId: string, reason: string): Promise<void> {
  const fresh = await refreshCloudSession(session);
  const response = await fetch(`${SUPABASE_URL}/functions/v1/archive-evidence`, {
    method: 'POST', headers: baseHeaders(fresh), body: JSON.stringify({ projectId, evidenceId, reason }),
  });
  if (!response.ok) throw await parseError(response);
}
