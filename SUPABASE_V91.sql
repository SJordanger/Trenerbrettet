-- Team-level head coach for the training planner. Apply after V90.
begin;

alter table public.teams add column training_head_coach uuid;

create function public.tb_set_training_head_coach(p_team_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform tb_private.lock_team(p_team_id,array['admin'],true);
  if p_user_id is not null and not exists (
    select 1 from public.team_members where team_id=p_team_id and user_id=p_user_id and role in ('admin','coach')
  ) then raise exception 'Velg en administrator eller trener på laget'; end if;
  update public.teams set training_head_coach=p_user_id where id=p_team_id;
end; $$;
revoke all on function public.tb_set_training_head_coach(uuid,uuid) from public,anon,authenticated;
grant execute on function public.tb_set_training_head_coach(uuid,uuid) to authenticated;

create function tb_private.clear_ineligible_training_head()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if new.role in ('admin','coach') then return null; end if;
  end if;
  update public.teams set training_head_coach=null
    where id=old.team_id and training_head_coach=old.user_id;
  return null;
end; $$;
revoke all on function tb_private.clear_ineligible_training_head() from public,anon,authenticated;
create trigger clear_ineligible_training_head
after update of role or delete on public.team_members
for each row execute function tb_private.clear_ineligible_training_head();

CREATE OR REPLACE FUNCTION public.tb_team_access(p_team_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_is_admin boolean;v_role text;v_result jsonb;
begin
  if not exists(select 1 from public.team_members m where m.team_id=p_team_id and m.user_id=auth.uid()) then
    raise exception 'Du har ikke tilgang til laget';
  end if;
  select m.role into v_role from public.team_members m
  where m.team_id=p_team_id and m.user_id=auth.uid();
  v_is_admin := v_role='admin';
  select jsonb_build_object(
    'is_admin',v_is_admin,
    'archived_at',(select archived_at from public.teams where id=p_team_id),
    'training_head_coach',(select t.training_head_coach from public.teams t
      join public.team_members h on h.team_id=t.id and h.user_id=t.training_head_coach
      where t.id=p_team_id and h.role in ('admin','coach')),
    'members',coalesce((select jsonb_agg(jsonb_build_object(
      'user_id',m.user_id,'email',case when v_is_admin or m.user_id=auth.uid() then u.email end,'name',p.display_name,'role',m.role,
      'training_label',case when m.role in ('admin','coach') then
        coalesce(nullif(trim(p.display_name),''),case when v_role in ('admin','coach') then nullif(split_part(u.email,'@',1),'') end) end)
      order by m.joined_at,m.user_id)
      from public.team_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id
      where m.team_id=p_team_id),'[]'::jsonb),
    'pending',case when v_is_admin then coalesce((select jsonb_agg(jsonb_build_object(
      'id',i.id,'email',i.email,'role',i.role) order by i.created_at)
      from public.team_invitations i where i.team_id=p_team_id),'[]'::jsonb)
      else '[]'::jsonb end
  ) into v_result;
  return v_result;
end; $function$;

commit;
