import { CapturedEvidence } from '../types';

const DB_NAME = 'prova-campo-db';
const DB_VERSION = 2;
const STORE_NAME = 'evidences';
const AUDIT_STORE_NAME = 'audit_events';

interface EvidenceAuditEvent {
  id: string;
  evidenceId: string;
  action: 'created' | 'archived';
  occurredAt: string;
  manifestHashSha256?: string;
  reason?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('IndexedDB indisponível.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(AUDIT_STORE_NAME)) {
        const audit = db.createObjectStore(AUDIT_STORE_NAME, { keyPath: 'id' });
        audit.createIndex('evidenceId', 'evidenceId', { unique: false });
        audit.createIndex('occurredAt', 'occurredAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Falha ao abrir o armazenamento local.'));
  });
}

function getAllStored(db: IDBDatabase): Promise<CapturedEvidence[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as CapturedEvidence[]);
    request.onerror = () => reject(request.error || new Error('Falha ao ler evidências locais.'));
  });
}

export async function loadEvidences(): Promise<CapturedEvidence[]> {
  const db = await openDb();
  try {
    const result = await getAllStored(db);
    return result
      .filter((item) => !item.archivedAt)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } finally {
    db.close();
  }
}

export async function getLatestManifestHash(projectName?: string): Promise<string | null> {
  const db = await openDb();
  try {
    const result = await getAllStored(db);
    const latest = result
      .filter((item) => Boolean(item.manifestHashSha256) && (!projectName || item.project === projectName))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
    return latest?.manifestHashSha256 ?? null;
  } finally {
    db.close();
  }
}

export async function saveEvidence(evidence: CapturedEvidence): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, AUDIT_STORE_NAME], 'readwrite');
    tx.objectStore(STORE_NAME).put(evidence);
    const audit: EvidenceAuditEvent = {
      id: `audit-${evidence.id}-created`,
      evidenceId: evidence.id,
      action: 'created',
      occurredAt: new Date().toISOString(),
      manifestHashSha256: evidence.manifestHashSha256,
    };
    tx.objectStore(AUDIT_STORE_NAME).put(audit);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Falha ao salvar evidência local.')); };
  });
}

export async function archiveEvidenceInStore(id: string, reason = 'Arquivado pelo operador'): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, AUDIT_STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => {
      const evidence = request.result as CapturedEvidence | undefined;
      if (!evidence) {
        tx.abort();
        reject(new Error('Evidência não encontrada para arquivamento.'));
        return;
      }
      const archivedAt = new Date().toISOString();
      store.put({ ...evidence, archivedAt, archiveReason: reason });
      const audit: EvidenceAuditEvent = {
        id: `audit-${id}-archived-${Date.now()}`,
        evidenceId: id,
        action: 'archived',
        occurredAt: archivedAt,
        manifestHashSha256: evidence.manifestHashSha256,
        reason,
      };
      tx.objectStore(AUDIT_STORE_NAME).put(audit);
    };
    request.onerror = () => reject(request.error || new Error('Falha ao localizar evidência.'));
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Falha ao arquivar evidência local.')); };
  });
}

export async function updateEvidenceInStore(evidence: CapturedEvidence): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(evidence);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Falha ao atualizar evidência local.')); };
  });
}
