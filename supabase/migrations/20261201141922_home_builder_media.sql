-- Apply after supabase/app_visual_profiles.sql. Does not change profile policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'appearance-media', 'appearance-media', false, 6291456,
  array['image/png', 'image/jpeg', 'image/webp', 'font/woff', 'font/woff2', 'video/mp4', 'video/webm']
)
on conflict (id) do nothing;

drop policy if exists "Editors upload their own appearance media" on storage.objects;
create policy "Editors upload their own appearance media" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'appearance-media'
  and owner_id = (select auth.uid())::text
  and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-[a-z0-9][a-z0-9-]{0,62}\.(png|jpe?g|webp|woff2?|mp4|webm)$'
);

drop policy if exists "Editors read their own appearance media" on storage.objects;
create policy "Editors read their own appearance media" on storage.objects
for select to authenticated
using (
  bucket_id = 'appearance-media'
  and owner_id = (select auth.uid())::text
  and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
);

drop policy if exists "Visitors read media in the published appearance" on storage.objects;
create policy "Visitors read media in the published appearance" on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'appearance-media' and exists (
    select 1 from public.app_visual_profiles as profile
    where profile.status = 'published'
      and (
        profile.settings #>> '{home,builder,font}' = storage.objects.name
        or profile.settings #>> '{home,builder,background,image}' = storage.objects.name
        or profile.settings #>> '{home,builder,background,video}' = storage.objects.name
        or (profile.settings #> '{home,builder,blocks}') @> jsonb_build_array(jsonb_build_object('image', storage.objects.name))
        or (profile.settings #> '{home,builder,blocks}') @> jsonb_build_array(jsonb_build_object('font', storage.objects.name))
      )
  )
);
