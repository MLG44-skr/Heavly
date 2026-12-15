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
