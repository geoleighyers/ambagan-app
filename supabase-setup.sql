-- Ambagan: one-time Supabase setup
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it only creates what is missing and replaces the functions.
--
-- How access works (no accounts):
--   * The tables are locked: the public key cannot read or write them directly.
--   * The app goes through the functions below, and every one checks the group's
--     passcode first. Passcodes are stored as bcrypt hashes, never as plain text.
--   * After 10 wrong passcodes in a row, a group locks for 10 minutes.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.ambagan_groups (
  id           text primary key check (id ~ '^[a-z0-9]{16,40}$'),
  pass_hash    text not null,
  data         jsonb not null,
  fails        int  not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.ambagan_items (
  group_id   text not null references public.ambagan_groups(id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (group_id, id)
);

alter table public.ambagan_groups enable row level security;
alter table public.ambagan_items  enable row level security;
revoke all on public.ambagan_groups from anon, authenticated;
revoke all on public.ambagan_items  from anon, authenticated;

-- Passcode check. Returns 'ok', 'not_found', 'locked' or 'bad_passcode'.
-- It returns instead of raising so that the failed-attempt counter is kept.
create or replace function public.ambagan_check(p_id text, p_pass text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare g record;
begin
  select pass_hash, fails, locked_until into g from ambagan_groups where id = p_id for update;
  if not found then return 'not_found'; end if;
  if g.locked_until is not null and g.locked_until > now() then return 'locked'; end if;
  if g.pass_hash <> crypt(coalesce(p_pass, ''), g.pass_hash) then
    update ambagan_groups
       set fails = g.fails + 1,
           locked_until = case when g.fails + 1 >= 10 then now() + interval '10 minutes' else null end
     where id = p_id;
    return 'bad_passcode';
  end if;
  if g.fails > 0 or g.locked_until is not null then
    update ambagan_groups set fails = 0, locked_until = null where id = p_id;
  end if;
  return 'ok';
end $$;

create or replace function public.ambagan_create(p_id text, p_pass text, p_data jsonb, p_items jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if char_length(coalesce(p_pass, '')) < 4 or char_length(p_pass) > 64 then return jsonb_build_object('error', 'short_passcode'); end if;
  if octet_length(p_data::text) > 50000 then return jsonb_build_object('error', 'too_large'); end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 2000 then return jsonb_build_object('error', 'too_large'); end if;
  insert into ambagan_groups (id, pass_hash, data) values (p_id, crypt(p_pass, gen_salt('bf', 8)), p_data);
  insert into ambagan_items (group_id, id, data)
    select p_id, x->>'id', x from jsonb_array_elements(p_items) x where coalesce(x->>'id', '') <> '';
  return jsonb_build_object('ok', true);
exception when unique_violation then
  return jsonb_build_object('error', 'exists');
end $$;

-- Lets the join screen show the group's name and cover before the passcode is typed.
create or replace function public.ambagan_peek(p_id text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(
    (select jsonb_build_object('ok', true, 'name', data->>'name', 'cover', data->>'cover') from ambagan_groups where id = p_id),
    jsonb_build_object('error', 'not_found'));
$$;

create or replace function public.ambagan_get(p_id text, p_pass text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text; r jsonb;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  select jsonb_build_object('ok', true, 'group', g.data, 'updated', g.updated_at,
           'items', coalesce((select jsonb_agg(i.data) from ambagan_items i where i.group_id = p_id), '[]'::jsonb))
    into r from ambagan_groups g where g.id = p_id;
  return r;
end $$;

create or replace function public.ambagan_put_group(p_id text, p_pass text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 50000 then return jsonb_build_object('error', 'too_large'); end if;
  update ambagan_groups set data = data || p_data, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_put_item(p_id text, p_pass text, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  if coalesce(p_item->>'id', '') = '' or octet_length(p_item::text) > 20000 then return jsonb_build_object('error', 'bad_item'); end if;
  if (select count(*) from ambagan_items where group_id = p_id) >= 5000
     and not exists (select 1 from ambagan_items where group_id = p_id and id = p_item->>'id') then
    return jsonb_build_object('error', 'too_many');
  end if;
  insert into ambagan_items (group_id, id, data) values (p_id, p_item->>'id', p_item)
    on conflict (group_id, id) do update set data = excluded.data, updated_at = now();
  update ambagan_groups set updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_del_item(p_id text, p_pass text, p_item_id text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  delete from ambagan_items where group_id = p_id and id = p_item_id;
  update ambagan_groups set updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_del_group(p_id text, p_pass text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  delete from ambagan_groups where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_set_pass(p_id text, p_pass text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_check(p_id, p_pass);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  if char_length(coalesce(p_new, '')) < 4 or char_length(p_new) > 64 then return jsonb_build_object('error', 'short_passcode'); end if;
  update ambagan_groups set pass_hash = crypt(p_new, gen_salt('bf', 8)) where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.ambagan_check(text, text) from public, anon, authenticated;
grant execute on function public.ambagan_create(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.ambagan_peek(text)                         to anon, authenticated;
grant execute on function public.ambagan_get(text, text)                    to anon, authenticated;
grant execute on function public.ambagan_put_group(text, text, jsonb)       to anon, authenticated;
grant execute on function public.ambagan_put_item(text, text, jsonb)        to anon, authenticated;
grant execute on function public.ambagan_del_item(text, text, text)         to anon, authenticated;
grant execute on function public.ambagan_del_group(text, text)              to anon, authenticated;
grant execute on function public.ambagan_set_pass(text, text, text)         to anon, authenticated;

-- Receipt photos: a public bucket. Files get long random names inside the group's
-- folder, so only people who have a group's data can find them. Images only, 5 MB max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ambagan-receipts', 'ambagan-receipts', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "ambagan receipts upload" on storage.objects;
create policy "ambagan receipts upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'ambagan-receipts');
