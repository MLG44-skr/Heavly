-- Heavly: wszystkie migracje (dla NOWEJ bazy).

-- ═════ supabase/migrations/0001_init.sql ═════
-- PROOF – schemat bazy. Uruchom w Supabase: SQL Editor -> wklej -> Run.
-- Zasada: każda tabela ma RLS. Waga i płeć są prywatne (tylko właściciel).

create extension if not exists pgcrypto;

-- ───────────── Profile ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null unique check (char_length(nickname) between 2 and 24),
  color text not null default '#f5b84b',
  created_at timestamptz not null default now()
);

create table public.body_stats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  weight_kg numeric(5,1) check (weight_kg between 30 and 300),
  sex text check (sex in ('male','female')),
  updated_at timestamptz not null default now()
);

-- ───────────── Melanże i drinki ─────────────
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Melanż',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index sessions_user_started on public.sessions(user_id, started_at desc);
-- maks. jedna aktywna sesja na użytkownika
create unique index one_active_session on public.sessions(user_id) where ended_at is null;

create table public.drinks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text,
  type text not null default 'other',
  volume_ml numeric(7,1) not null check (volume_ml > 0 and volume_ml <= 5000),
  abv numeric(4,1) not null check (abv >= 0 and abv <= 96),
  qty int not null default 1 check (qty between 1 and 50),
  price numeric(8,2) check (price >= 0),
  note text,
  barcode text,
  consumed_at timestamptz not null default now()
);
create index drinks_user_time on public.drinks(user_id, consumed_at desc);
create index drinks_session on public.drinks(session_id);

-- Wspólna baza produktów (uzupełniana przez użytkowników, gdy OpenFoodFacts nie ma ABV)
create table public.products (
  barcode text primary key,
  name text not null,
  brand text,
  abv numeric(4,1) not null check (abv >= 0 and abv <= 96),
  volume_ml numeric(7,1) not null check (volume_ml > 0),
  type text not null default 'other',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ───────────── Znajomi ─────────────
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  unique (requester, addressee),
  check (requester <> addressee)
);

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from friendships
    where status = 'accepted'
      and ((requester = a and addressee = b) or (requester = b and addressee = a))
  );
$$;

-- ───────────── Lokalizacje ─────────────
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m real,
  note text check (char_length(note) <= 140),
  created_at timestamptz not null default now()
);
create index locations_user_time on public.locations(user_id, created_at desc);

-- ───────────── Wyzwania ─────────────
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 60),
  metric text not null check (metric in ('most_units','least_units','sober_days')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  tz text not null default 'Europe/Warsaw',
  invite_code text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create or replace function public.is_challenge_member(cid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from challenge_members where challenge_id = cid and user_id = uid);
$$;

-- twórca automatycznie dołącza do własnego wyzwania
create or replace function public.add_creator_as_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into challenge_members(challenge_id, user_id) values (new.id, new.creator);
  return new;
end $$;
create trigger challenges_add_creator after insert on public.challenges
  for each row execute function public.add_creator_as_member();

-- dołączanie kodem zaproszenia (RLS nie pozwala zobaczyć wyzwania przed dołączeniem)
create or replace function public.join_challenge(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select id into cid from challenges where invite_code = lower(trim(code));
  if cid is null then raise exception 'Nie ma takiego wyzwania'; end if;
  insert into challenge_members(challenge_id, user_id) values (cid, auth.uid())
    on conflict do nothing;
  return cid;
end $$;

-- ranking: liczony po stronie bazy, bo nie wolno czytać cudzych drinków bezpośrednio
create or replace function public.challenge_leaderboard(p_challenge uuid)
returns table (user_id uuid, nickname text, color text, units numeric, drink_days int, sober_days int)
language plpgsql stable security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = p_challenge;
  if c.id is null or not is_challenge_member(p_challenge, auth.uid()) then
    raise exception 'Brak dostępu';
  end if;
  return query
  with window_days as (
    select count(*)::int as total
    from generate_series(
      (c.starts_at at time zone c.tz)::date,
      (least(c.ends_at, now()) at time zone c.tz)::date,
      interval '1 day')
  ),
  agg as (
    select m.user_id,
      coalesce(sum(d.volume_ml * d.abv / 1000 * d.qty), 0) as units,
      count(distinct case when d.id is not null then (s.started_at at time zone c.tz)::date end) as drink_days
    from challenge_members m
    left join sessions s on s.user_id = m.user_id
      and s.started_at >= c.starts_at and s.started_at <= least(c.ends_at, now())
    left join drinks d on d.session_id = s.id
    where m.challenge_id = p_challenge
    group by m.user_id
  )
  select a.user_id, p.nickname, p.color, round(a.units, 2),
         a.drink_days::int,
         greatest(w.total - a.drink_days::int, 0)
  from agg a join profiles p on p.id = a.user_id cross join window_days w;
end $$;

-- ───────────── Nowy użytkownik -> profil ─────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare base text; nick text;
begin
  base := left(coalesce(nullif(trim(new.raw_user_meta_data->>'nickname'), ''), split_part(new.email, '@', 1)), 20);
  if char_length(base) < 2 then base := base || 'xx'; end if;
  nick := base;
  while exists (select 1 from profiles where lower(nickname) = lower(nick)) loop
    nick := base || floor(random() * 900 + 100)::int;
  end loop;
  insert into profiles(id, nickname) values (new.id, nick);
  insert into body_stats(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── RLS ─────────────
alter table public.profiles enable row level security;
alter table public.body_stats enable row level security;
alter table public.sessions enable row level security;
alter table public.drinks enable row level security;
alter table public.products enable row level security;
alter table public.friendships enable row level security;
alter table public.locations enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;

-- profiles: nick i kolor widoczne dla zalogowanych (wyszukiwanie znajomych), edycja tylko własnego
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- body_stats: tylko właściciel
create policy body_all on public.body_stats for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- sessions / drinks: tylko właściciel
create policy sessions_all on public.sessions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy drinks_all on public.drinks for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from sessions s where s.id = session_id and s.user_id = auth.uid()));

-- products: czytają wszyscy zalogowani, dopisywać można własne wpisy
create policy products_read on public.products for select to authenticated using (true);
create policy products_insert on public.products for insert to authenticated
  with check (created_by = auth.uid());

-- friendships
create policy friends_read on public.friendships for select to authenticated
  using (requester = auth.uid() or addressee = auth.uid());
create policy friends_insert on public.friendships for insert to authenticated
  with check (requester = auth.uid() and status = 'pending');
create policy friends_accept on public.friendships for update to authenticated
  using (addressee = auth.uid()) with check (addressee = auth.uid());
create policy friends_delete on public.friendships for delete to authenticated
  using (requester = auth.uid() or addressee = auth.uid());

-- locations: własne zawsze, cudze tylko od znajomych i tylko z ostatnich 3 godzin
create policy loc_read on public.locations for select to authenticated
  using (user_id = auth.uid()
    or (public.are_friends(auth.uid(), user_id) and created_at > now() - interval '3 hours'));
create policy loc_insert on public.locations for insert to authenticated
  with check (user_id = auth.uid());
create policy loc_delete on public.locations for delete to authenticated
  using (user_id = auth.uid());

-- challenges
create policy ch_read on public.challenges for select to authenticated
  using (creator = auth.uid() or public.is_challenge_member(id, auth.uid()));
create policy ch_insert on public.challenges for insert to authenticated
  with check (creator = auth.uid());
create policy ch_delete on public.challenges for delete to authenticated
  using (creator = auth.uid());
create policy chm_read on public.challenge_members for select to authenticated
  using (public.is_challenge_member(challenge_id, auth.uid()));
create policy chm_leave on public.challenge_members for delete to authenticated
  using (user_id = auth.uid());

grant execute on function public.join_challenge(text) to authenticated;
grant execute on function public.challenge_leaderboard(uuid) to authenticated;

-- ═════ supabase/migrations/0002_avatars.sql ═════
-- Awatary: kolumna w profilu + publiczny bucket (ścieżka: <user_id>/avatar.jpg)
alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 512000, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- odczyt publiczny (bucket public), zapis tylko we własnym folderze
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- upsert (ponowne wgranie zdjęcia) wymaga też SELECT na własnym folderze
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ═════ supabase/migrations/0003_profile_heal.sql ═════
-- Konta założone zanim istniał trigger handle_new_user nie mają profilu → apka "wisiała".
-- 1) pozwól użytkownikowi dorobić własny profil, 2) uzupełnij brakujące profile wstecz.
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());

insert into public.profiles (id, nickname)
select u.id,
       left(coalesce(nullif(trim(u.raw_user_meta_data->>'nickname'), ''), split_part(u.email, '@', 1)), 20)
         || case when exists (select 1 from public.profiles p where lower(p.nickname) = lower(left(coalesce(nullif(trim(u.raw_user_meta_data->>'nickname'), ''), split_part(u.email, '@', 1)), 20)))
                 then floor(random() * 900 + 100)::int::text else '' end
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

insert into public.body_stats (user_id)
select p.id from public.profiles p
where not exists (select 1 from public.body_stats b where b.user_id = p.id);

-- ═════ supabase/migrations/0004_friends_stats.sql ═════
alter table public.profiles add column if not exists share_stats boolean not null default true;

-- Statystyki ekipy. Znajomi widzą tylko zagregowane liczby (nie pojedyncze drinki),
-- i tylko jeśli właściciel zostawił włączone "share_stats". Własne dane widzisz zawsze.

create or replace function public.friends_stats()
returns table (
  user_id uuid, nickname text, color text, avatar_url text, is_me boolean,
  units_7d numeric, units_30d numeric, units_total numeric,
  sessions_total int, drink_streak int, record_streak int, sober_days_30 int
)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id),
  today as (select (now() at time zone 'Europe/Warsaw')::date as d),
  people as (
    select id from me
    union
    select case when f.requester = (select id from me) then f.addressee else f.requester end
    from friendships f
    where f.status = 'accepted' and (select id from me) in (f.requester, f.addressee)
  ),
  visible as (
    select p.* from profiles p join people x on x.id = p.id
    where p.id = (select id from me) or p.share_stats
  ),
  d as (
    select s.user_id, s.id as sid,
           (s.started_at at time zone 'Europe/Warsaw')::date as day,
           dr.volume_ml * dr.abv / 1000 * dr.qty as units
    from sessions s join drinks dr on dr.session_id = s.id
    where s.user_id in (select id from visible)
  ),
  days as (select distinct user_id, day from d),
  runs as (
    select user_id, max(day) as last_day, count(*)::int as n
    from (select user_id, day, day - (row_number() over (partition by user_id order by day))::int as g from days) t
    group by user_id, g
  ),
  agg as (
    select user_id,
      sum(units) filter (where day >= (select d from today) - 6) as u7,
      sum(units) filter (where day >= (select d from today) - 29) as u30,
      sum(units) as utot,
      count(distinct sid)::int as sess,
      count(distinct day) filter (where day >= (select d from today) - 29)::int as dd30
    from d group by user_id
  )
  select v.id, v.nickname, v.color, v.avatar_url, v.id = (select id from me),
    round(coalesce(a.u7, 0), 1), round(coalesce(a.u30, 0), 1), round(coalesce(a.utot, 0), 1),
    coalesce(a.sess, 0),
    coalesce((select r.n from runs r where r.user_id = v.id and r.last_day >= (select d from today) - 1), 0),
    coalesce((select max(r.n) from runs r where r.user_id = v.id), 0),
    30 - coalesce(a.dd30, 0)
  from visible v left join agg a on a.user_id = v.id;
$$;

grant execute on function public.friends_stats() to authenticated;

-- ═════ supabase/migrations/0005_parties.sql ═════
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

-- ═════ supabase/migrations/0006_photos.sql ═════
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete cascade,
  party_id uuid references public.parties(id) on delete set null,
  path text not null unique,
  caption text check (char_length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index if not exists photos_session on public.photos(session_id, created_at);
create index if not exists photos_party on public.photos(party_id, created_at);
alter table public.photos enable row level security;
drop policy if exists photos_read on public.photos;
create policy photos_read on public.photos for select to authenticated
  using (user_id = auth.uid() or (party_id is not null and public.is_party_member(party_id, auth.uid())));
drop policy if exists photos_insert on public.photos;
create policy photos_insert on public.photos for insert to authenticated
  with check (user_id = auth.uid() and (session_id is null or exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())) and (party_id is null or public.is_party_member(party_id, auth.uid())));
drop policy if exists photos_delete on public.photos;
create policy photos_delete on public.photos for delete to authenticated
  using (user_id = auth.uid());
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists photos_obj_insert on storage.objects;
create policy photos_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists photos_obj_read on storage.objects;
create policy photos_obj_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or exists (select 1 from public.photos p where p.path = name and p.party_id is not null and public.is_party_member(p.party_id, auth.uid()))));
drop policy if exists photos_obj_delete on storage.objects;
create policy photos_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- koniec

-- ═════ supabase/migrations/0007_photo_sharing_qr.sql ═════
alter table public.photos add column if not exists private boolean not null default false;
create or replace function public.photo_sync_party()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if new.session_id is not null then
    if new.private then
      new.party_id := null;
    else
      select party_id into pid from sessions where id = new.session_id;
      if pid is not null and is_party_member(pid, new.user_id) then new.party_id := pid; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists photos_sync_party on public.photos;
create trigger photos_sync_party before insert or update of private on public.photos
  for each row execute function public.photo_sync_party();
create or replace function public.sessions_sync_photos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.party_id is distinct from old.party_id then
    update photos set party_id = case
      when private then null
      when new.party_id is not null and is_party_member(new.party_id, new.user_id) then new.party_id
      else null end
    where session_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists sessions_sync_photos on public.sessions;
create trigger sessions_sync_photos after update of party_id on public.sessions
  for each row execute function public.sessions_sync_photos();
drop policy if exists photos_update on public.photos;
create policy photos_update on public.photos for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (party_id is null or public.is_party_member(party_id, auth.uid())));
update public.photos p set party_id = s.party_id
  from public.sessions s
  where p.session_id = s.id and not p.private and s.party_id is not null
    and public.is_party_member(s.party_id, p.user_id) and p.party_id is distinct from s.party_id;
create or replace function public.party_add_friend(p_party uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_party_member(p_party, auth.uid()) then raise exception 'Brak dostępu'; end if;
  if not are_friends(auth.uid(), p_user) then raise exception 'To nie jest ktoś z Twojej ekipy'; end if;
  if exists (select 1 from parties where id = p_party and ended_at is not null) then raise exception 'Impreza już się skończyła'; end if;
  insert into party_members(party_id, user_id) values (p_party, p_user) on conflict do nothing;
end $$;
grant execute on function public.party_add_friend(uuid, uuid) to authenticated;
-- koniec

-- ═════ supabase/migrations/0008_premium.sql ═════
alter table public.sessions add column if not exists hangover smallint check (hangover between 1 and 5);
alter table public.locations add column if not exists live boolean not null default false;
create unique index if not exists locations_one_live on public.locations(user_id) where live;
create or replace function public.push_live_location(p_lat double precision, p_lng double precision, p_acc real)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Brak sesji'; end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Zła pozycja'; end if;
  insert into locations(user_id, lat, lng, accuracy_m, live) values (auth.uid(), p_lat, p_lng, p_acc, true)
  on conflict (user_id) where live do update set lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m, created_at = now();
end $$;
create or replace function public.stop_live_location()
returns void language sql security definer set search_path = public as $$
  update locations set live = false where user_id = auth.uid() and live;
$$;
grant execute on function public.push_live_location(double precision, double precision, real) to authenticated;
grant execute on function public.stop_live_location() to authenticated;
-- koniec

-- ═════ supabase/migrations/0009_safety_account.sql ═════
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('user','photo','party')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 2 and 300),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (reporter = auth.uid());
drop policy if exists reports_read on public.reports;
create policy reports_read on public.reports for select to authenticated using (reporter = auth.uid());
create table if not exists public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
drop policy if exists blocks_own on public.blocks;
create policy blocks_own on public.blocks for all to authenticated
  using (blocker = auth.uid()) with check (blocker = auth.uid());
create or replace function public.block_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_user = auth.uid() then raise exception 'Nie można'; end if;
  insert into blocks(blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  delete from friendships
    where (requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid());
end $$;
grant execute on function public.block_user(uuid) to authenticated;
create or replace function public.has_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where blocker = a and blocked = b);
$$;
drop policy if exists friends_insert on public.friendships;
create policy friends_insert on public.friendships for insert to authenticated
  with check (requester = auth.uid() and status = 'pending'
    and not public.has_blocked(addressee, auth.uid()));
drop policy if exists photos_read on public.photos;
create policy photos_read on public.photos for select to authenticated
  using (user_id = auth.uid() or (party_id is not null and public.is_party_member(party_id, auth.uid())
    and not exists (select 1 from public.blocks b where b.blocker = auth.uid() and b.blocked = photos.user_id)));
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Brak sesji'; end if;
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.delete_my_account() to authenticated;
-- koniec
