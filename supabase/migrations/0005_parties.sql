alter table public.body_stats add column if not exists emergency_phone text check (char_length(emergency_phone) <= 20);

-- Wspólny melanż: impreza z kodem, do której dołączają znajomi (nie muszą być w ekipie).
create table public.parties (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 60),
  invite_code text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 6),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table public.party_members (
  party_id uuid not null references public.parties(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);

alter table public.sessions add column if not exists party_id uuid references public.parties(id) on delete set null;
create index if not exists sessions_party on public.sessions(party_id);

create or replace function public.is_party_member(pid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from party_members where party_id = pid and user_id = uid);
$$;

create or replace function public.add_host_to_party()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into party_members(party_id, user_id) values (new.id, new.host);
  return new;
end $$;
create trigger parties_add_host after insert on public.parties
  for each row execute function public.add_host_to_party();

create or replace function public.join_party(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select id into pid from parties where invite_code = lower(trim(code)) and ended_at is null;
  if pid is null then raise exception 'Nie ma takiej imprezy (albo już się skończyła)'; end if;
  insert into party_members(party_id, user_id) values (pid, auth.uid()) on conflict do nothing;
  return pid;
end $$;

-- Live ranking imprezy: tylko sumy z sesji podpiętych do imprezy, tylko dla uczestników.
create or replace function public.party_board(p_party uuid)
returns table (user_id uuid, nickname text, color text, avatar_url text,
               units numeric, drinks int, last_drink timestamptz, live boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_party_member(p_party, auth.uid()) then raise exception 'Brak dostępu'; end if;
  return query
  select m.user_id, p.nickname, p.color, p.avatar_url,
         round(coalesce(sum(d.volume_ml * d.abv / 1000 * d.qty), 0), 1),
         coalesce(sum(d.qty), 0)::int,
         max(d.consumed_at),
         coalesce(bool_or(s.ended_at is null), false)
  from party_members m
  join profiles p on p.id = m.user_id
  left join sessions s on s.user_id = m.user_id and s.party_id = p_party
  left join drinks d on d.session_id = s.id
  where m.party_id = p_party
  group by m.user_id, p.nickname, p.color, p.avatar_url;
end $$;

alter table public.parties enable row level security;
alter table public.party_members enable row level security;

create policy parties_read on public.parties for select to authenticated
  using (host = auth.uid() or public.is_party_member(id, auth.uid()));
create policy parties_insert on public.parties for insert to authenticated
  with check (host = auth.uid());
create policy parties_update on public.parties for update to authenticated
  using (host = auth.uid()) with check (host = auth.uid());
create policy parties_delete on public.parties for delete to authenticated
  using (host = auth.uid());
create policy pm_read on public.party_members for select to authenticated
  using (public.is_party_member(party_id, auth.uid()));
create policy pm_leave on public.party_members for delete to authenticated
  using (user_id = auth.uid());

grant execute on function public.join_party(text) to authenticated;
grant execute on function public.party_board(uuid) to authenticated;
