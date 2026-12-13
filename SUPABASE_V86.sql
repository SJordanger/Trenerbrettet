-- Additive upgrade from the production v85 schema.
begin;

alter table public.teams add column archived_at timestamptz;
alter table public.team_invitations add column role text not null default 'coach'
  check (role in ('admin','coach','club'));
alter table public.tb_match_reports add column revision bigint not null default 1,
  add column deleted_at timestamptz;

create schema if not exists tb_private;
revoke all on schema tb_private from public, anon, authenticated;

-- Retain only the deleted ID so old devices cannot recreate a deleted team.
create table tb_private.deleted_teams (id uuid primary key);
alter table tb_private.deleted_teams enable row level security;

create function tb_private.lock_team(p_team_id uuid, p_roles text[], p_active boolean)
returns void language plpgsql security definer set search_path='' as $$
declare archived timestamptz;
begin
  if auth.uid() is null then raise exception 'Logg inn'; end if;
  select archived_at into archived from public.teams where id=p_team_id for update;
  if not found or not exists (
    select 1 from public.team_members where team_id=p_team_id and user_id=auth.uid()
      and role=any(p_roles)
  ) then raise exception 'Du har ikke tilgang til laget'; end if;
  if p_active and archived is not null then raise exception 'Laget er arkivert'; end if;
end; $$;

create function public.tb_team_admin(p_team_id uuid, p_action text, p_name text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_action='delete' then
    perform pg_advisory_xact_lock(hashtextextended(p_team_id::text,0));
  end if;
  perform tb_private.lock_team(p_team_id,array['admin'],false);
  case p_action
    when 'rename' then
      if char_length(trim(coalesce(p_name,''))) not between 1 and 80
        or lower(trim(p_name)) in ('mitt lag','nytt lag','__proto__','constructor','prototype') then
        raise exception 'Ugyldig lagnavn';
      end if;
      update public.teams set name=trim(p_name),roster_version=roster_version+1 where id=p_team_id;
    when 'archive' then
      update public.teams set archived_at=coalesce(archived_at,now()) where id=p_team_id;
      update public.tb_live_matches set active=false where team_id=p_team_id and active;
    when 'restore' then
      update public.teams set archived_at=null where id=p_team_id;
    when 'delete' then
      if not exists(select 1 from public.teams where id=p_team_id and archived_at is not null) then
        raise exception 'Arkiver laget før permanent sletting';
      end if;
      insert into tb_private.deleted_teams values (p_team_id);
      delete from public.tb_match_reports where team_id=p_team_id;
      delete from public.tb_live_matches where team_id=p_team_id;
      delete from public.teams where id=p_team_id;
    else raise exception 'Ugyldig laghandling';
  end case;
end; $$;

create function public.tb_invite_team_member(p_team_id uuid, p_email text, p_role text)
returns uuid language plpgsql security definer set search_path='' as $$
declare address text := lower(trim(coalesce(p_email,''))); invite uuid;
begin
  perform tb_private.lock_team(p_team_id,array['admin'],true);
  if p_role is null or p_role not in ('admin','coach','club') then raise exception 'Ugyldig rolle'; end if;
  if length(address)>254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Ugyldig e-postadresse';
  end if;
  if exists(select 1 from auth.users u join public.team_members m on m.user_id=u.id
            where m.team_id=p_team_id and lower(u.email)=address) then
    raise exception 'Kontoen er allerede medlem av laget';
  end if;
  insert into public.team_invitations(team_id,email,invited_by,role)
  values(p_team_id,address,auth.uid(),p_role)
  on conflict (team_id,email) do update set invited_by=excluded.invited_by,
    created_at=now(),role=excluded.role returning id into invite;
  return invite;
end; $$;

create or replace function public.tb_invite_team_coach(p_team_id uuid, p_email text)
returns uuid language sql security definer set search_path='' as $$
  select public.tb_invite_team_member(p_team_id,p_email,'coach');
$$;

create or replace function public.tb_accept_team_invite(p_invitation_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare address text; target_team uuid; invite_role text;
begin
  select lower(email) into address from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if address is null then raise exception 'Bekreft e-postadressen din'; end if;
  select team_id into target_team from public.team_invitations where id=p_invitation_id and email=address;
  if target_team is null then raise exception 'Invitasjonen er ikke tilgjengelig'; end if;
  perform 1 from public.teams where id=target_team and archived_at is null for update;
  if not found then raise exception 'Laget er ikke tilgjengelig'; end if;
  select role into invite_role from public.team_invitations where id=p_invitation_id and email=address for update;
  if not found then raise exception 'Invitasjonen er ikke tilgjengelig'; end if;
  insert into public.team_members(team_id,user_id,role) values(target_team,auth.uid(),invite_role)
    on conflict (team_id,user_id) do nothing;
  delete from public.team_invitations where id=p_invitation_id;
  return target_team;
end; $$;

create or replace function public.tb_cancel_team_invite(p_invitation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare target_team uuid;
begin
  select team_id into target_team from public.team_invitations where id=p_invitation_id;
  perform tb_private.lock_team(target_team,array['admin'],false);
  delete from public.team_invitations where id=p_invitation_id;
end; $$;

CREATE OR REPLACE FUNCTION public.tb_my_team_invitations()
 RETURNS TABLE(id uuid, team_id uuid, team_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_email text;
begin
  select lower(u.email) into v_email from auth.users u
  where u.id=auth.uid() and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'Bekreft e-postadressen din'; end if;
  return query select i.id,t.id,t.name from public.team_invitations i
    join public.teams t on t.id=i.team_id
    where i.email=v_email and t.archived_at is null and not exists(
      select 1 from public.team_members m where m.team_id=i.team_id and m.user_id=auth.uid())
    order by i.created_at desc;
end; $function$;

CREATE OR REPLACE FUNCTION public.tb_manage_member(p_team_id uuid, p_user_id uuid, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor text; target text;
begin
 if auth.uid() is null then raise exception 'Logg inn'; end if;
 perform 1 from public.teams where id=p_team_id for update;
 select role into actor from public.team_members where team_id=p_team_id and user_id=auth.uid();
 select role into target from public.team_members where team_id=p_team_id and user_id=p_user_id;
 if actor is null or target is null then raise exception 'Ingen tilgang'; end if;
 if actor <> 'admin' and (p_user_id is distinct from auth.uid() or p_role is not null) then raise exception 'Ingen tilgang'; end if;
 if p_role is not null and p_role not in ('admin','coach','club') then raise exception 'Ugyldig rolle'; end if;
 if target='admin' and p_role is distinct from 'admin' and not exists(select 1 from public.team_members where team_id=p_team_id and role='admin' and user_id<>p_user_id) then raise exception 'Laget må ha minst én administrator'; end if;
 if p_role is not null and exists(select 1 from public.teams where id=p_team_id and archived_at is not null) then
   raise exception 'Laget er arkivert';
 end if;
 if p_role is null then delete from public.team_members where team_id=p_team_id and user_id=p_user_id;
 else update public.team_members set role=p_role where team_id=p_team_id and user_id=p_user_id; end if;
end; $function$;

create or replace function public.tb_remove_team_coach(p_team_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform tb_private.lock_team(p_team_id,array['admin'],true);
  if not exists(select 1 from public.team_members where team_id=p_team_id and user_id=p_user_id and role='coach') then
    raise exception 'Treneren finnes ikke';
  end if;
  perform public.tb_manage_member(p_team_id,p_user_id,null);
end; $$;

CREATE OR REPLACE FUNCTION public.tb_team_access(p_team_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_is_admin boolean;v_result jsonb;
begin
  if not exists(select 1 from public.team_members m where m.team_id=p_team_id and m.user_id=auth.uid()) then
    raise exception 'Du har ikke tilgang til laget';
  end if;
  select (m.role='admin') into v_is_admin from public.team_members m
  where m.team_id=p_team_id and m.user_id=auth.uid();
  select jsonb_build_object(
    'is_admin',v_is_admin,
    'archived_at',(select archived_at from public.teams where id=p_team_id),
    'members',coalesce((select jsonb_agg(jsonb_build_object(
      'user_id',m.user_id,'email',case when v_is_admin or m.user_id=auth.uid() then u.email end,'name',p.display_name,'role',m.role) order by m.joined_at)
      from public.team_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id
      where m.team_id=p_team_id),'[]'::jsonb),
    'pending',case when v_is_admin then coalesce((select jsonb_agg(jsonb_build_object(
      'id',i.id,'email',i.email,'role',i.role) order by i.created_at)
      from public.team_invitations i where i.team_id=p_team_id),'[]'::jsonb)
      else '[]'::jsonb end
  ) into v_result;
  return v_result;
end; $function$;

CREATE OR REPLACE FUNCTION public.tb_save_team_roster(p_team_id uuid, p_name text, p_players jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_player jsonb;
  v_role text;
  v_number integer;
  v_player_id uuid;
  v_seen_numbers int[] := '{}';
  v_seen_ids uuid[] := '{}';
begin
  if v_uid is null then raise exception 'Logg inn forst'; end if;
  if p_team_id is null or char_length(trim(coalesce(p_name,''))) not between 1 and 80 then
    raise exception 'Ugyldig lag';
  end if;
  if jsonb_typeof(p_players) is distinct from 'array' or jsonb_array_length(p_players)>100 then
    raise exception 'Ugyldig spillerliste';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_team_id::text,0));
  if exists(select 1 from tb_private.deleted_teams where id=p_team_id) then
    raise exception 'Laget er slettet';
  end if;
  select created_by into v_owner from public.teams where id=p_team_id for update;
  if v_owner is null then
    insert into public.teams(id,name,created_by) values(p_team_id,trim(p_name),v_uid);
    insert into public.team_members(team_id,user_id,role) values(p_team_id,v_uid,'admin')
    on conflict (team_id,user_id) do nothing;
  else
    perform tb_private.lock_team(p_team_id,array['admin','coach'],true);
    select role into v_role from public.team_members where team_id=p_team_id and user_id=v_uid;
    if v_role is null or v_role not in ('admin','coach') then raise exception 'Du har ikke tilgang til laget'; end if;
    if v_role='admin' then
      update public.teams set name=trim(p_name) where id=p_team_id;
    elsif (select name from public.teams where id=p_team_id) is distinct from trim(p_name) then
      raise exception 'Bare administrator kan endre lagnavnet';
    end if;
  end if;
  -- Validate entire roster before writing any player rows (transactional).
  for v_player in select value from jsonb_array_elements(p_players) loop
    v_player_id := (v_player->>'id')::uuid;
    v_number := (v_player->>'number')::integer;
    if v_player_id is null or v_player_id=any(v_seen_ids)
       or v_number not between 1 and 99 or v_number=any(v_seen_numbers)
       or char_length(trim(coalesce(v_player->>'name',''))) not between 1 and 80 then
      raise exception 'Ugyldig eller duplisert spiller/nummer';
    end if;
    v_seen_ids := array_append(v_seen_ids,v_player_id);
    v_seen_numbers := array_append(v_seen_numbers,v_number);
  end loop;
  -- Remove old rows for this specific team before inserting the new roster.
  -- Only an admin can invoke this function; transaction rolls back on failure.
  delete from public.players where team_id=p_team_id;
  for v_player in select value from jsonb_array_elements(p_players) loop
    insert into public.players(id,team_id,name,shirt_number,active_by_default,preferred_roles)
    values ((v_player->>'id')::uuid,p_team_id,trim(v_player->>'name'),
      (v_player->>'number')::integer,
      coalesce((v_player->>'inSquad')::boolean,true),
      coalesce((select array_agg(s) from jsonb_array_elements_text(coalesce(v_player->'preferredRoles','[]'::jsonb)) as s
        where s in ('K','F','M','A')),'{}'));
  end loop;
  if v_owner is not null then
    update public.teams set roster_version=roster_version+1 where id=p_team_id;
  end if;
  return p_team_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.tb_sync_team_roster(p_team_id uuid, p_name text, p_players jsonb, p_expected_version bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_existing bigint;
  v_next bigint;
  v_player jsonb;
  v_number integer;
  v_player_id uuid;
  v_seen_numbers integer[] := '{}';
  v_seen_ids uuid[] := '{}';
begin
  if v_uid is null then raise exception 'Du maa vaere logget inn'; end if;
  if p_team_id is null or char_length(trim(coalesce(p_name,''))) not between 1 and 80 then
    raise exception 'Ugyldig lag';
  end if;
  if p_expected_version is null or p_expected_version < 0 then
    raise exception 'Ugyldig forventet versjon';
  end if;
  if jsonb_typeof(p_players) is distinct from 'array' or jsonb_array_length(p_players) > 100 then
    raise exception 'Ugyldig spillerliste';
  end if;

  -- Validate entire roster BEFORE any changes.
  for v_player in select value from jsonb_array_elements(p_players) loop
    v_player_id := (v_player->>'id')::uuid;
    v_number := (v_player->>'number')::integer;
    if v_player_id is null or v_player_id=any(v_seen_ids)
       or v_number not between 1 and 99 or v_number=any(v_seen_numbers)
       or char_length(trim(coalesce(v_player->>'name',''))) not between 1 and 80 then
      raise exception 'Ugyldig eller duplisert spiller/nummer';
    end if;
    v_seen_ids := array_append(v_seen_ids,v_player_id);
    v_seen_numbers := array_append(v_seen_numbers,v_number);
  end loop;

  -- Lock the team row. Only one update at a time can win.
  perform pg_advisory_xact_lock(hashtextextended(p_team_id::text,0));
  if exists(select 1 from tb_private.deleted_teams where id=p_team_id) then
    raise exception 'Laget er slettet';
  end if;
  select roster_version into v_existing from public.teams where id=p_team_id for update;
  if not found then
    if p_expected_version <> 0 then raise exception 'SYNC_CONFLICT: Laget finnes ikke'; end if;
    insert into public.teams(id,name,created_by,roster_version)
    values(p_team_id,trim(p_name),v_uid,1);
    insert into public.team_members(team_id,user_id,role)
    values(p_team_id,v_uid,'admin') on conflict (team_id,user_id) do nothing;
    v_next := 1;
  else
    perform tb_private.lock_team(p_team_id,array['admin','coach'],true);
    select role into v_role from public.team_members
    where team_id=p_team_id and user_id=v_uid;
    if v_role is distinct from 'admin' and v_role is distinct from 'coach' then
      raise exception 'Du har ikke tilgang til dette laget';
    end if;
    if v_existing <> p_expected_version then
      raise exception 'SYNC_CONFLICT: Laget er endret av en annen trener';
    end if;
    if v_role='coach' and (select name from public.teams where id=p_team_id) is distinct from trim(p_name) then
      raise exception 'Kun administrator kan endre lagnavnet';
    end if;
    v_next := v_existing+1;
    update public.teams set roster_version=v_next,
      name=case when v_role='admin' then trim(p_name) else name end
    where id=p_team_id;
  end if;

  delete from public.players where team_id=p_team_id;
  for v_player in select value from jsonb_array_elements(p_players) loop
    insert into public.players(id,team_id,name,shirt_number,active_by_default,preferred_roles)
    values ((v_player->>'id')::uuid,p_team_id,trim(v_player->>'name'),
      (v_player->>'number')::integer,
      coalesce((v_player->>'inSquad')::boolean,true),
      coalesce((select array_agg(s) from jsonb_array_elements_text(
          coalesce(v_player->'preferredRoles','[]'::jsonb)) as s
          where s in ('K','F','M','A')),'{}'));
  end loop;
  return v_next;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tb_live_create(p_team_id uuid, p_match_id text, p_show_names boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_token text;
begin
 if auth.uid() is null
    or p_team_id is null
    or length(coalesce(p_match_id,'')) not between 3 and 100
 then
   raise exception 'Innlogging og gyldig kamp/lag kreves';
 end if;

 if not exists (
   select 1
   from public.team_members
   where team_id = p_team_id
     and user_id = auth.uid()
     and role in ('admin','coach')
 ) then
   raise exception 'Du har ikke trenertilgang til laget';
 end if;

 perform tb_private.lock_team(p_team_id,array['admin','coach'],true);
 v_token = encode(extensions.gen_random_bytes(32), 'hex');

 insert into public.tb_live_matches(
   token, match_id, team_id, owner_id, payload
 )
 values(
   v_token,
   p_match_id,
   p_team_id,
   auth.uid(),
   jsonb_build_object('showNames', p_show_names)
 );

 return v_token;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tb_live_publish(p_token text, p_payload jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_team uuid;
begin
 select team_id into v_team from public.tb_live_matches where token=p_token and active=true and owner_id=auth.uid();
 if v_team is null or not exists(select 1 from public.team_members where team_id=v_team and user_id=auth.uid() and role in ('admin','coach')) then raise exception 'Ingen tilgang til livekamp';end if;
 perform tb_private.lock_team(v_team,array['admin','coach'],true);
 if pg_column_size(p_payload)>60000 or jsonb_typeof(p_payload->'events') is distinct from 'array' or jsonb_array_length(p_payload->'events')>200 then raise exception 'Ugyldige live-data';end if;
 update public.tb_live_matches
    set updated_at = case when payload is distinct from p_payload then now() else updated_at end,
        payload = p_payload
  where token=p_token and active=true;
end;$function$;

create or replace function public.tb_live_stop(p_token text)
returns void language plpgsql security definer set search_path='' as $$
declare target_team uuid;
begin
  select team_id into target_team from public.tb_live_matches where token=p_token and owner_id=auth.uid();
  if target_team is null then return; end if;
  perform tb_private.lock_team(target_team,array['admin','coach'],true);
  update public.tb_live_matches set active=false where token=p_token and owner_id=auth.uid();
end; $$;

-- RLS protects row operations. Table-level maintenance privileges must be revoked separately.
revoke truncate,references,trigger on public.teams,public.team_members,public.players,
  public.profiles,public.team_invitations,public.tb_live_matches,
  public.tb_push_deliveries,public.tb_push_subscriptions from public,anon,authenticated;

-- Existing clients can insert reports but cannot set server-controlled columns.
revoke insert,update,delete,truncate,references,trigger on public.tb_match_reports from public,anon,authenticated;
grant select on public.tb_match_reports to authenticated;
grant insert(team_id,match_id,report,created_by) on public.tb_match_reports to authenticated;
drop policy tb_reports_insert on public.tb_match_reports;
create policy tb_reports_insert on public.tb_match_reports for insert to authenticated
with check (created_by=(select auth.uid()) and exists (
  select 1 from public.team_members m join public.teams t on t.id=m.team_id
  where m.team_id=tb_match_reports.team_id and m.user_id=(select auth.uid())
    and m.role in ('admin','coach') and t.archived_at is null
));

create function tb_private.check_report_insert() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform tb_private.lock_team(new.team_id,array['admin','coach'],true);
  return new;
end; $$;
create trigger tb_report_insert before insert on public.tb_match_reports
for each row execute function tb_private.check_report_insert();

-- Compare the revision that the editor actually opened. Keep a tombstone on deletion.
create function public.tb_edit_match_report(p_team_id uuid, p_match_id text,
  p_revision bigint, p_review text, p_delete boolean default false)
returns bigint language plpgsql security definer set search_path='' as $$
declare next_revision bigint;
begin
  perform tb_private.lock_team(p_team_id,array['admin','coach'],true);
  if not coalesce(p_delete,false) and (p_review is null or length(p_review)>10000) then
    raise exception 'Evalueringen kan ha maks 10 000 tegn';
  end if;
  update public.tb_match_reports
     set revision=revision+1,
         report=case when p_delete then jsonb_build_object('id',match_id,'teamId',team_id)
                     else jsonb_set(report,'{review}',to_jsonb(p_review)) end,
         deleted_at=case when p_delete then now() end
   where team_id=p_team_id and match_id=p_match_id and revision=p_revision and deleted_at is null
   returning revision into next_revision;
  if not found then raise exception 'REPORT_CONFLICT: Rapporten er endret av en annen trener'; end if;
  return next_revision;
end; $$;

revoke all on function tb_private.lock_team(uuid,text[],boolean),
  tb_private.check_report_insert() from public,anon,authenticated;
revoke all on function public.tb_team_admin(uuid,text,text),
  public.tb_invite_team_member(uuid,text,text),
  public.tb_edit_match_report(uuid,text,bigint,text,boolean) from public,anon,authenticated;
grant execute on function public.tb_team_admin(uuid,text,text),
  public.tb_invite_team_member(uuid,text,text),
  public.tb_edit_match_report(uuid,text,bigint,text,boolean) to authenticated;

commit;
