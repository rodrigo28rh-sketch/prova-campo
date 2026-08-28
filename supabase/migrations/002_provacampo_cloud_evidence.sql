-- Prova Campo cloud backend v2
-- Projeto atual: infraestrutura Supabase reaproveitada e dedicada ao Prova Campo.

create extension if not exists pgcrypto;
create schema if not exists pc_private;
revoke all on schema pc_private from public, anon, authenticated;

create table if not exists pc_private.signing_keys (
  id text primary key,
  secret bytea not null,
  created_at timestamptz not null default now()
);
revoke all on pc_private.signing_keys from public, anon, authenticated;
insert into pc_private.signing_keys(id, secret)
values ('evidence-hmac-v1', gen_random_bytes(32)) on conflict (id) do nothing;

create table if not exists public.pc_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  code text not null check (char_length(code) between 1 and 60),
  client text not null default 'Não informado' check (char_length(client) <= 160),
  address text not null default '' check (char_length(address) <= 240),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (owner_id, code)
);

create table if not exists public.pc_project_members (
  project_id uuid not null references public.pc_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'operator' check (role in ('owner','engineer','operator','viewer')),
  created_at timestamptz not null default now(),
  primary key(project_id,user_id)
);

create table if not exists public.pc_evidences (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.pc_projects(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  evidence_id text not null check (char_length(evidence_id) between 1 and 180),
  capture_source text not null check (capture_source in ('camera','imported')),
  captured_at timestamptz not null,
  operator_name text not null check (char_length(operator_name) between 1 and 120),
  original_path text not null,
  stamped_path text not null,
  original_hash_sha256 text not null check (original_hash_sha256 ~ '^[0-9a-f]{64}$'),
  stamped_hash_sha256 text not null check (stamped_hash_sha256 ~ '^[0-9a-f]{64}$'),
  manifest_hash_sha256 text not null check (manifest_hash_sha256 ~ '^[0-9a-f]{64}$'),
  previous_manifest_hash_sha256 text check (previous_manifest_hash_sha256 is null or previous_manifest_hash_sha256 ~ '^[0-9a-f]{64}$'),
  manifest jsonb not null,
  server_received_at timestamptz not null,
  archived_at timestamptz,
  archive_reason text,
  created_at timestamptz not null default now(),
  unique(project_id,evidence_id)
);

create table if not exists public.pc_evidence_attestations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.pc_projects(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  evidence_id text not null,
  manifest_hash_sha256 text not null check (manifest_hash_sha256 ~ '^[0-9a-f]{64}$'),
  original_hash_sha256 text not null check (original_hash_sha256 ~ '^[0-9a-f]{64}$'),
  stamped_hash_sha256 text not null check (stamped_hash_sha256 ~ '^[0-9a-f]{64}$'),
  previous_manifest_hash_sha256 text check (previous_manifest_hash_sha256 is null or previous_manifest_hash_sha256 ~ '^[0-9a-f]{64}$'),
  server_received_at timestamptz not null,
  signer text not null,
  signature text not null check (signature ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique(project_id,evidence_id,manifest_hash_sha256)
);

create table if not exists public.pc_audit_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.pc_projects(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  evidence_id text,
  action text not null check (action in ('project_created','attestation_created','evidence_archived','sync_failed')),
  occurred_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

create or replace function public.pc_is_project_member(target_project uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.pc_project_members where project_id=target_project and user_id=auth.uid());
$$;
revoke all on function public.pc_is_project_member(uuid) from public;
grant execute on function public.pc_is_project_member(uuid) to authenticated;

create or replace function public.pc_add_owner_membership()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.pc_project_members(project_id,user_id,role) values(new.id,new.owner_id,'owner') on conflict do nothing;
  insert into public.pc_audit_events(project_id,user_id,action) values(new.id,new.owner_id,'project_created');
  return new;
end;
$$;
drop trigger if exists pc_projects_owner_membership on public.pc_projects;
create trigger pc_projects_owner_membership after insert on public.pc_projects for each row execute function public.pc_add_owner_membership();

alter table public.pc_projects enable row level security;
alter table public.pc_project_members enable row level security;
alter table public.pc_evidences enable row level security;
alter table public.pc_evidence_attestations enable row level security;
alter table public.pc_audit_events enable row level security;

revoke all on public.pc_projects, public.pc_project_members, public.pc_evidences, public.pc_evidence_attestations, public.pc_audit_events from anon, authenticated;
grant select,insert,update on public.pc_projects to authenticated;
grant select,insert,update,delete on public.pc_project_members to authenticated;
grant select on public.pc_evidences, public.pc_evidence_attestations, public.pc_audit_events to authenticated;
-- Atestação é append-only para cliente:
revoke insert, update, delete on public.pc_evidence_attestations from anon, authenticated;

create policy pc_projects_select_member on public.pc_projects for select to authenticated using(public.pc_is_project_member(id));
create policy pc_projects_insert_owner on public.pc_projects for insert to authenticated with check(owner_id=auth.uid());
create policy pc_projects_update_owner on public.pc_projects for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy pc_members_select_member on public.pc_project_members for select to authenticated using(public.pc_is_project_member(project_id));
create policy pc_members_manage_owner on public.pc_project_members for all to authenticated
using(exists(select 1 from public.pc_projects p where p.id=project_id and p.owner_id=auth.uid()))
with check(exists(select 1 from public.pc_projects p where p.id=project_id and p.owner_id=auth.uid()));
create policy pc_evidences_select_member on public.pc_evidences for select to authenticated using(public.pc_is_project_member(project_id));
create policy pc_attestations_select_member on public.pc_evidence_attestations for select to authenticated using(public.pc_is_project_member(project_id));
create policy pc_audit_select_member on public.pc_audit_events for select to authenticated using(public.pc_is_project_member(project_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prova-campo-evidences','prova-campo-evidences',false,15728640,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=15728640,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy pc_storage_select_member on storage.objects for select to authenticated using(
  bucket_id='prova-campo-evidences' and array_length(storage.foldername(name),1)>=2 and
  (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.pc_is_project_member(((storage.foldername(name))[1])::uuid)
);
create policy pc_storage_insert_member on storage.objects for insert to authenticated with check(
  bucket_id='prova-campo-evidences' and array_length(storage.foldername(name),1)>=2 and
  (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.pc_is_project_member(((storage.foldername(name))[1])::uuid)
);
revoke update, delete on storage.objects from authenticated;

-- Função chamada apenas pela Edge Function com service_role.
create or replace function public.pc_commit_evidence_service(payload jsonb)
returns jsonb language plpgsql security definer set search_path=public,pc_private as $$
declare
  v_project_id uuid := (payload->>'projectId')::uuid;
  v_user_id uuid := (payload->>'userId')::uuid;
  v_evidence_id text := left(payload->>'evidenceId',180);
  v_server timestamptz := clock_timestamp();
  v_att uuid := gen_random_uuid();
  v_secret bytea;
  v_canonical text;
  v_signature text;
begin
  if not exists(select 1 from public.pc_project_members where project_id=v_project_id and user_id=v_user_id) then raise exception 'not_project_member' using errcode='42501'; end if;
  insert into public.pc_evidences(project_id,user_id,evidence_id,capture_source,captured_at,operator_name,original_path,stamped_path,original_hash_sha256,stamped_hash_sha256,manifest_hash_sha256,previous_manifest_hash_sha256,manifest,server_received_at)
  values(v_project_id,v_user_id,v_evidence_id,payload->>'captureSource',(payload->>'capturedAt')::timestamptz,left(payload->>'operatorName',120),payload->>'originalPath',payload->>'stampedPath',lower(payload->>'originalHashSha256'),lower(payload->>'stampedHashSha256'),lower(payload->>'manifestHashSha256'),nullif(lower(payload->>'previousManifestHashSha256'),''),payload->'manifest',v_server)
  on conflict(project_id,evidence_id) do nothing;
  if not found then return (select jsonb_build_object('id',id,'status','verified','signedAt',server_received_at,'signer',signer,'signature',signature) from public.pc_evidence_attestations where project_id=v_project_id and evidence_id=v_evidence_id order by created_at desc limit 1); end if;
  select secret into v_secret from pc_private.signing_keys where id='evidence-hmac-v1';
  v_canonical:=jsonb_build_object('attestationId',v_att,'userId',v_user_id,'projectId',v_project_id,'evidenceId',v_evidence_id,'manifestHashSha256',lower(payload->>'manifestHashSha256'),'originalHashSha256',lower(payload->>'originalHashSha256'),'stampedHashSha256',lower(payload->>'stampedHashSha256'),'previousManifestHashSha256',nullif(lower(payload->>'previousManifestHashSha256'),''),'serverReceivedAt',v_server)::text;
  v_signature:=encode(hmac(convert_to(v_canonical,'UTF8'),v_secret,'sha256'),'hex');
  insert into public.pc_evidence_attestations(id,project_id,user_id,evidence_id,manifest_hash_sha256,original_hash_sha256,stamped_hash_sha256,previous_manifest_hash_sha256,server_received_at,signer,signature)
  values(v_att,v_project_id,v_user_id,v_evidence_id,lower(payload->>'manifestHashSha256'),lower(payload->>'originalHashSha256'),lower(payload->>'stampedHashSha256'),nullif(lower(payload->>'previousManifestHashSha256'),''),v_server,'r7-db-hmac-sha256-v1',v_signature);
  insert into public.pc_audit_events(project_id,user_id,evidence_id,action,payload) values(v_project_id,v_user_id,v_evidence_id,'attestation_created',jsonb_build_object('manifestHashSha256',lower(payload->>'manifestHashSha256'),'attestationId',v_att));
  return jsonb_build_object('id',v_att,'status','verified','signedAt',v_server,'signer','r7-db-hmac-sha256-v1','signature',v_signature);
end;
$$;
revoke all on function public.pc_commit_evidence_service(jsonb) from public, anon, authenticated;
grant execute on function public.pc_commit_evidence_service(jsonb) to service_role;

create or replace function public.pc_archive_evidence(target_project uuid,target_evidence text,reason text default 'Arquivado pelo operador')
returns boolean language plpgsql security definer set search_path=public as $$
declare v_user uuid:=auth.uid(); v_role text;
begin
  select role into v_role from public.pc_project_members where project_id=target_project and user_id=v_user;
  if v_user is null or v_role is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not exists(select 1 from public.pc_evidences where project_id=target_project and evidence_id=target_evidence and (user_id=v_user or v_role in('owner','engineer'))) then raise exception 'forbidden' using errcode='42501'; end if;
  update public.pc_evidences set archived_at=coalesce(archived_at,clock_timestamp()),archive_reason=left(coalesce(reason,'Arquivado'),240) where project_id=target_project and evidence_id=target_evidence;
  insert into public.pc_audit_events(project_id,user_id,evidence_id,action,payload) values(target_project,v_user,target_evidence,'evidence_archived',jsonb_build_object('reason',left(coalesce(reason,'Arquivado'),240)));
  return found;
end;
$$;
revoke all on function public.pc_archive_evidence(uuid,text,text) from public,anon;
grant execute on function public.pc_archive_evidence(uuid,text,text) to authenticated;
