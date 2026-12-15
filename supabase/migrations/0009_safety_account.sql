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
