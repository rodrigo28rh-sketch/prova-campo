import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BUCKET = "prova-campo-evidences";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const JSON_HEADERS = { ...CORS, "content-type": "application/json; charset=utf-8" };

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
async function sha256(bytes: ArrayBuffer): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", bytes));
}
function sortObject(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObject);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, sortObject(item)]));
  }
  return value;
}
function stableStringify(value: unknown): string { return JSON.stringify(sortObject(value)); }
function validHash(value: unknown): value is string { return typeof value === "string" && /^[0-9a-f]{64}$/.test(value); }
function validUuid(value: unknown): value is string { return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: JSON_HEADERS });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("authorization");
  if (!supabaseUrl || !serviceRole || !authorization) return new Response(JSON.stringify({ error: "server_not_configured" }), { status: 503, headers: JSON_HEADERS });

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: serviceRole, authorization } });
  if (!userResponse.ok) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: JSON_HEADERS });
  const user = await userResponse.json();

  let body: Record<string, any>;
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: JSON_HEADERS }); }
  const projectId = body.projectId;
  const evidenceId = String(body.evidenceId ?? "");
  const originalPath = String(body.originalPath ?? "");
  const stampedPath = String(body.stampedPath ?? "");
  const manifest = body.manifest;
  const manifestHash = body.manifestHashSha256;
  const originalHash = body.originalHashSha256;
  const stampedHash = body.stampedHashSha256;
  const previousHash = body.previousManifestHashSha256 == null ? null : String(body.previousManifestHashSha256);

  if (!validUuid(projectId) || !/^[A-Za-z0-9._-]{1,180}$/.test(evidenceId) || !validHash(manifestHash) || !validHash(originalHash) || !validHash(stampedHash) || (previousHash !== null && !validHash(previousHash)) || !manifest || typeof manifest !== "object") {
    return new Response(JSON.stringify({ error: "invalid_payload" }), { status: 400, headers: JSON_HEADERS });
  }
  const prefix = `${projectId}/${evidenceId}/`;
  if (!originalPath.startsWith(prefix) || !stampedPath.startsWith(prefix)) return new Response(JSON.stringify({ error: "invalid_storage_path" }), { status: 400, headers: JSON_HEADERS });

  const serviceHeaders = { apikey: serviceRole, authorization: `Bearer ${serviceRole}` };
  const membership = await fetch(`${supabaseUrl}/rest/v1/pc_project_members?project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(user.id)}&select=role&limit=1`, { headers: serviceHeaders });
  const membershipRows = membership.ok ? await membership.json() : [];
  if (!Array.isArray(membershipRows) || membershipRows.length === 0) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: JSON_HEADERS });

  const latestResponse = await fetch(`${supabaseUrl}/rest/v1/pc_evidences?project_id=eq.${encodeURIComponent(projectId)}&select=manifest_hash_sha256&order=server_received_at.desc&limit=1`, { headers: serviceHeaders });
  const latestRows = latestResponse.ok ? await latestResponse.json() : [];
  const expectedPrevious = Array.isArray(latestRows) && latestRows[0]?.manifest_hash_sha256 ? String(latestRows[0].manifest_hash_sha256) : null;
  if (expectedPrevious !== previousHash) return new Response(JSON.stringify({ error: "chain_mismatch", expectedPrevious }), { status: 409, headers: JSON_HEADERS });

  const download = async (path: string) => {
    const response = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${path}`, { headers: serviceHeaders });
    if (!response.ok) throw new Error(`storage_${response.status}`);
    return response.arrayBuffer();
  };
  try {
    const [originalBytes, stampedBytes] = await Promise.all([download(originalPath), download(stampedPath)]);
    const [serverOriginalHash, serverStampedHash] = await Promise.all([sha256(originalBytes), sha256(stampedBytes)]);
    if (serverOriginalHash !== originalHash || serverStampedHash !== stampedHash) return new Response(JSON.stringify({ error: "file_hash_mismatch" }), { status: 409, headers: JSON_HEADERS });
    const encodedManifest = new TextEncoder().encode(stableStringify(manifest));
    const serverManifestHash = await sha256(encodedManifest.buffer);
    if (serverManifestHash !== manifestHash) return new Response(JSON.stringify({ error: "manifest_hash_mismatch" }), { status: 409, headers: JSON_HEADERS });
  } catch (error) {
    return new Response(JSON.stringify({ error: "storage_verification_failed", detail: error instanceof Error ? error.message : "unknown" }), { status: 409, headers: JSON_HEADERS });
  }

  const rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/pc_commit_evidence_service`, {
    method: "POST", headers: { ...serviceHeaders, "content-type": "application/json" }, body: JSON.stringify({ payload: { ...body, userId: user.id } }),
  });
  if (!rpcResponse.ok) {
    const detail = await rpcResponse.text();
    console.error("commit failed", rpcResponse.status, detail.slice(0, 500));
    return new Response(JSON.stringify({ error: "commit_failed" }), { status: 500, headers: JSON_HEADERS });
  }
  return new Response(JSON.stringify(await rpcResponse.json()), { status: 200, headers: JSON_HEADERS });
});
