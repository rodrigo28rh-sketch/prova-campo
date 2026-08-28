import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const HEADERS = { ...CORS, "content-type": "application/json; charset=utf-8" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: HEADERS });
  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("authorization");
  if (!url || !service || !authorization) return new Response(JSON.stringify({ error: "server_not_configured" }), { status: 503, headers: HEADERS });
  const userRes = await fetch(`${url}/auth/v1/user`, { headers: { apikey: service, authorization } });
  if (!userRes.ok) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: HEADERS });
  const user = await userRes.json();
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: HEADERS }); }
  const projectId = String(body.projectId ?? "");
  const evidenceId = String(body.evidenceId ?? "");
  const reason = String(body.reason ?? "Arquivado pelo operador").slice(0, 240);
  if (!/^[0-9a-f-]{36}$/i.test(projectId) || !/^[A-Za-z0-9._-]{1,180}$/.test(evidenceId)) return new Response(JSON.stringify({ error: "invalid_payload" }), { status: 400, headers: HEADERS });
  const sh = { apikey: service, authorization: `Bearer ${service}`, "content-type": "application/json" };
  const memberRes = await fetch(`${url}/rest/v1/pc_project_members?project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(user.id)}&select=role&limit=1`, { headers: sh });
  const members = memberRes.ok ? await memberRes.json() : [];
  if (!Array.isArray(members) || !members[0]?.role) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: HEADERS });
  const role = String(members[0].role);
  const evidenceRes = await fetch(`${url}/rest/v1/pc_evidences?project_id=eq.${encodeURIComponent(projectId)}&evidence_id=eq.${encodeURIComponent(evidenceId)}&select=user_id&limit=1`, { headers: sh });
  const evidences = evidenceRes.ok ? await evidenceRes.json() : [];
  if (!Array.isArray(evidences) || !evidences[0]) return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers: HEADERS });
  if (String(evidences[0].user_id) !== String(user.id) && !["owner", "engineer"].includes(role)) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: HEADERS });
  const patchRes = await fetch(`${url}/rest/v1/pc_evidences?project_id=eq.${encodeURIComponent(projectId)}&evidence_id=eq.${encodeURIComponent(evidenceId)}`, {
    method: "PATCH", headers: { ...sh, prefer: "return=minimal" }, body: JSON.stringify({ archived_at: new Date().toISOString(), archive_reason: reason }),
  });
  if (!patchRes.ok) return new Response(JSON.stringify({ error: "archive_failed" }), { status: 500, headers: HEADERS });
  await fetch(`${url}/rest/v1/pc_audit_events`, { method: "POST", headers: sh, body: JSON.stringify({ project_id: projectId, user_id: user.id, evidence_id: evidenceId, action: "evidence_archived", payload: { reason } }) });
  return new Response(JSON.stringify({ status: "archived" }), { status: 200, headers: HEADERS });
});
