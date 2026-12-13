-- Shared training plan. Apply after SUPABASE_V86.sql.
begin;

create table public.tb_training_years (
  team_id uuid not null references public.teams(id) on delete cascade,
  season integer not null check (season between 2000 and 2100),
  plan jsonb not null check (
    jsonb_typeof(plan)='object' and octet_length(plan::text)<=900000
    and coalesce(jsonb_typeof(plan->'months')='array',false)
    and coalesce(jsonb_typeof(plan->'sessions')='array',false)
    and coalesce(jsonb_typeof(plan->'slots')='array',false)
  ),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (team_id,season)
);

alter table public.tb_training_years enable row level security;
revoke all on public.tb_training_years from public,anon,authenticated;
grant select on public.tb_training_years to authenticated;
grant insert(team_id,season,plan), update(plan) on public.tb_training_years to authenticated;

create policy training_year_select on public.tb_training_years for select to authenticated
using (exists (
  select 1 from public.team_members m
  where m.team_id=tb_training_years.team_id and m.user_id=(select auth.uid())
    and m.role in ('admin','coach','club')
));

create policy training_year_insert on public.tb_training_years for insert to authenticated
with check (exists (
  select 1 from public.team_members m join public.teams t on t.id=m.team_id
  where m.team_id=tb_training_years.team_id and m.user_id=(select auth.uid())
    and m.role in ('admin','coach') and t.archived_at is null
));

create policy training_year_update on public.tb_training_years for update to authenticated
using (exists (
  select 1 from public.team_members m join public.teams t on t.id=m.team_id
  where m.team_id=tb_training_years.team_id and m.user_id=(select auth.uid())
    and m.role in ('admin','coach') and t.archived_at is null
))
with check (exists (
  select 1 from public.team_members m join public.teams t on t.id=m.team_id
  where m.team_id=tb_training_years.team_id and m.user_id=(select auth.uid())
    and m.role in ('admin','coach') and t.archived_at is null
));

create function public.tb_training_year_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  new.revision=old.revision+1;
  new.updated_at=now();
  new.updated_by=auth.uid();
  return new;
end;
$$;
revoke all on function public.tb_training_year_revision() from public,anon,authenticated;

create trigger training_year_revision before update on public.tb_training_years
for each row when (old.plan is distinct from new.plan)
execute function public.tb_training_year_revision();
commit;
