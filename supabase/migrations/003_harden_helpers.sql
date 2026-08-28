begin;

create schema if not exists pc_private;
revoke all on schema pc_private from public, anon, authenticated;

create or replace function pc_private.is_project_member(target_project uuid)
returns boolean
language sql
stable
security definer
set search_path=public,pc_private
as $$
  select exists(
    select 1 from public.pc_project_members
    where project_id=target_project and user_id=auth.uid()
  );
$$;
revoke all on function pc_private.is_project_member(uuid) from public,anon;
grant usage on schema pc_private to authenticated;
grant execute on function pc_private.is_project_member(uuid) to authenticated;

revoke all on function public.pc_add_owner_membership() from public,anon,authenticated;

drop policy if exists pc_projects_select_member on public.pc_projects;
drop policy if exists pc_members_select_member on public.pc_project_members;
drop policy if exists pc_evidences_select_member on public.pc_evidences;
drop policy if exists pc_attestations_select_member on public.pc_evidence_attestations;
drop policy if exists pc_audit_select_member on public.pc_audit_events;
create policy pc_projects_select_member on public.pc_projects for select to authenticated using(pc_private.is_project_member(id));
create policy pc_members_select_member on public.pc_project_members for select to authenticated using(pc_private.is_project_member(project_id));
create policy pc_evidences_select_member on public.pc_evidences for select to authenticated using(pc_private.is_project_member(project_id));
create policy pc_attestations_select_member on public.pc_evidence_attestations for select to authenticated using(pc_private.is_project_member(project_id));
create policy pc_audit_select_member on public.pc_audit_events for select to authenticated using(pc_private.is_project_member(project_id));

drop policy if exists pc_storage_select_member on storage.objects;
drop policy if exists pc_storage_insert_member on storage.objects;
create policy pc_storage_select_member on storage.objects for select to authenticated using(
  bucket_id='prova-campo-evidences'
  and array_length(storage.foldername(name),1)>=2
  and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and pc_private.is_project_member(((storage.foldername(name))[1])::uuid)
);
create policy pc_storage_insert_member on storage.objects for insert to authenticated with check(
  bucket_id='prova-campo-evidences'
  and array_length(storage.foldername(name),1)>=2
  and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and pc_private.is_project_member(((storage.foldername(name))[1])::uuid)
);

-- Helpers expostos no schema public nao sao necessarios no cliente.
drop function if exists public.pc_is_project_member(uuid);
drop function if exists public.pc_archive_evidence(uuid,text,text);

commit;
