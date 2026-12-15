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
