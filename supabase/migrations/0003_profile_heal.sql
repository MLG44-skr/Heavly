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
