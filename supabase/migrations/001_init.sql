-- 组队运动宠 MVP — 在 Supabase SQL Editor 执行整段，并创建 Storage bucket: workouts (private)

create extension if not exists "pgcrypto";

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null default '运动小队',
  daily_goal text not null default '每日 30 分钟中等强度运动',
  pet_growth int not null default 0 check (pet_growth >= 0 and pet_growth <= 28),
  feed_stock int not null default 0 check (feed_stock >= 0),
  pets_completed int not null default 0 check (pets_completed >= 0),
  created_at timestamptz not null default now()
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  joined_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create index team_members_team_id_idx on public.team_members (team_id);

create table public.daily_team_rewards (
  team_id uuid not null references public.teams (id) on delete cascade,
  day date not null,
  primary key (team_id, day)
);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  image_path text not null,
  created_at timestamptz not null default now(),
  unique (team_id, user_id, day)
);

create index check_ins_team_day_idx on public.check_ins (team_id, day);

create or replace function public.trg_after_check_in()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if (select count(*)::int from public.check_ins where team_id = new.team_id and day = new.day) < 4 then
    return new;
  end if;

  insert into public.daily_team_rewards (team_id, day)
  values (new.team_id, new.day)
  on conflict (team_id, day) do nothing;

  get diagnostics n = row_count;
  if n > 0 then
    update public.teams set feed_stock = feed_stock + 1 where id = new.team_id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_check_in_reward on public.check_ins;
create trigger on_check_in_reward
  after insert on public.check_ins
  for each row execute function public.trg_after_check_in();

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.check_ins enable row level security;
alter table public.daily_team_rewards enable row level security;

-- 辅助：当前用户是否在本队
create or replace function public.is_team_member(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members m
    where m.team_id = tid and m.user_id = auth.uid()
  );
$$;

-- teams
create policy teams_select_member on public.teams
  for select using (public.is_team_member(id));

create policy teams_insert_auth on public.teams
  for insert to authenticated with check (true);

create policy teams_update_member on public.teams
  for update using (public.is_team_member(id));

-- team_members
create policy members_select_same_team on public.team_members
  for select using (public.is_team_member(team_id));

create policy members_insert_join on public.team_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.teams t where t.id = team_id)
    and (select count(*)::int from public.team_members x where x.team_id = team_members.team_id) < 4
  );

-- check_ins
create policy checkins_select_team on public.check_ins
  for select using (public.is_team_member(team_id));

create policy checkins_insert_self on public.check_ins
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_team_member(team_id)
  );

-- rewards 只读（客户端可忽略）
create policy rewards_select_team on public.daily_team_rewards
  for select using (public.is_team_member(team_id));

-- 入队前预览队伍（不走 RLS 的 teams select）
create or replace function public.get_team_by_code(c text)
returns table (
  id uuid,
  code text,
  name text,
  daily_goal text,
  member_count int
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    t.code,
    t.name,
    t.daily_goal,
    (select count(*)::int from public.team_members m where m.team_id = t.id)
  from public.teams t
  where t.code = upper(trim(c))
  limit 1;
$$;

grant execute on function public.get_team_by_code(text) to anon, authenticated;

-- 排行榜（全站聚合，课程演示用；生产环境应脱敏并分页）
create or replace function public.leaderboard_teams()
returns table (
  team_id uuid,
  team_name text,
  pets_completed int,
  pet_growth int,
  member_count int
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    t.name,
    t.pets_completed,
    t.pet_growth,
    (select count(*)::int from public.team_members m where m.team_id = t.id)
  from public.teams t
  order by t.pets_completed desc, t.pet_growth desc, t.name asc
  limit 100;
$$;

grant execute on function public.leaderboard_teams() to anon, authenticated;

-- 公开读、登录可传的演示用桶（生产请改为私有桶 + 精细策略）
insert into storage.buckets (id, name, public)
values ('workouts', 'workouts', true)
on conflict (id) do update set public = excluded.public;

create policy "workouts_select_all" on storage.objects
  for select using (bucket_id = 'workouts');

create policy "workouts_insert_auth" on storage.objects
  for insert to authenticated with check (bucket_id = 'workouts');
