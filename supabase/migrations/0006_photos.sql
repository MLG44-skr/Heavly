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
