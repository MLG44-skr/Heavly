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
