-- Ambagan: Supabase setup (version 2: owner PIN + group passcodes)
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again, and safe to run over version 1: it only adds what is missing
-- and replaces the functions.
--
-- How access works (no accounts):
--   * The tables are locked: the public key cannot read or write them directly.
--   * The OWNER (you) signs in with a PIN and can do everything: create, rename and
--     delete groups, change passcodes, and see every group.
--   * FRIENDS open a group link and type that group's passcode. They can see the
--     group, add and edit expenses and payments, and manage its people. Nothing else.
--   * PIN and passcodes are checked as bcrypt hashes. After 10 wrong tries a group
--     locks for 10 minutes; owner sign-in locks for 15 minutes.
--
-- After the first run, create your one-time owner setup code (see README):
--   insert into public.ambagan_owner (id, setup_hash)
--   values (1, extensions.crypt('YOUR-SETUP-CODE', extensions.gen_salt('bf', 8)))
--   on conflict (id) do update set setup_hash = excluded.setup_hash
--   where public.ambagan_owner.pin_hash is null;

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
-- The passcode as typed, so the owner can see it when sharing. Only owner functions return it.
alter table public.ambagan_groups add column if not exists pass_plain text;

create table if not exists public.ambagan_items (
  group_id   text not null references public.ambagan_groups(id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (group_id, id)
);

create table if not exists public.ambagan_owner (
  id           int primary key default 1 check (id = 1),
  pin_hash     text,
  setup_hash   text,
  fails        int not null default 0,
  locked_until timestamptz
);

alter table public.ambagan_groups enable row level security;
alter table public.ambagan_items  enable row level security;
alter table public.ambagan_owner  enable row level security;
revoke all on public.ambagan_groups from anon, authenticated;
revoke all on public.ambagan_items  from anon, authenticated;
revoke all on public.ambagan_owner  from anon, authenticated;

-- Version 1 functions that changed shape
drop function if exists public.ambagan_check(text, text);
drop function if exists public.ambagan_create(text, text, jsonb, jsonb);

-- Owner PIN check: 'ok', 'no_owner', 'locked' or 'bad_pin'. Returns instead of raising
-- so the failed-try counter is kept.
create or replace function public.ambagan_owner_check(p_pin text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare o record;
begin
  select pin_hash, fails, locked_until into o from ambagan_owner where id = 1 for update;
  if not found or o.pin_hash is null then return 'no_owner'; end if;
  if o.locked_until is not null and o.locked_until > now() then return 'locked'; end if;
  if o.pin_hash <> crypt(coalesce(p_pin, ''), o.pin_hash) then
    update ambagan_owner
       set fails = o.fails + 1,
           locked_until = case when o.fails + 1 >= 10 then now() + interval '15 minutes' else null end
     where id = 1;
    return 'bad_pin';
  end if;
  if o.fails > 0 or o.locked_until is not null then
    update ambagan_owner set fails = 0, locked_until = null where id = 1;
  end if;
  return 'ok';
end $$;

-- Who is asking about a group: 'owner', 'member', or an error code.
-- The owner sends 'owner:' followed by the PIN; friends send the group's passcode.
create or replace function public.ambagan_auth(p_id text, p_pass text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare g record; s text;
begin
  if left(coalesce(p_pass, ''), 6) = 'owner:' then
    s := ambagan_owner_check(substr(p_pass, 7));
    if s <> 'ok' then return s; end if;
    if not exists (select 1 from ambagan_groups where id = p_id) then return 'not_found'; end if;
    return 'owner';
  end if;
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
  return 'member';
end $$;

-- First-time owner setup with the one-time setup code.
create or replace function public.ambagan_owner_setup(p_code text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare o record;
begin
  if char_length(coalesce(p_pin, '')) < 4 or char_length(p_pin) > 64 then return jsonb_build_object('error', 'short_pin'); end if;
  select pin_hash, setup_hash, fails, locked_until into o from ambagan_owner where id = 1 for update;
  if not found or o.setup_hash is null then
    return jsonb_build_object('error', case when found and o.pin_hash is not null then 'already_set' else 'no_setup' end);
  end if;
  if o.pin_hash is not null then return jsonb_build_object('error', 'already_set'); end if;
  if o.locked_until is not null and o.locked_until > now() then return jsonb_build_object('error', 'locked'); end if;
  if o.setup_hash <> crypt(coalesce(p_code, ''), o.setup_hash) then
    update ambagan_owner
       set fails = o.fails + 1,
           locked_until = case when o.fails + 1 >= 10 then now() + interval '15 minutes' else null end
     where id = 1;
    return jsonb_build_object('error', 'bad_code');
  end if;
  update ambagan_owner set pin_hash = crypt(p_pin, gen_salt('bf', 8)), setup_hash = null, fails = 0, locked_until = null where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_owner_login(p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_owner_check(p_pin);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_owner_set_pin(p_pin text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_owner_check(p_pin);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  if char_length(coalesce(p_new, '')) < 4 or char_length(p_new) > 64 then return jsonb_build_object('error', 'short_pin'); end if;
  update ambagan_owner set pin_hash = crypt(p_new, gen_salt('bf', 8)) where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- Every group with its entries and passcode, for the owner.
create or replace function public.ambagan_owner_list(p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_owner_check(p_pin);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  return jsonb_build_object('ok', true, 'groups', coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'group', g.data, 'pass', g.pass_plain,
             'items', coalesce((select jsonb_agg(i.data) from ambagan_items i where i.group_id = g.id), '[]'::jsonb))
           order by g.created_at)
      from ambagan_groups g), '[]'::jsonb));
end $$;

create or replace function public.ambagan_create(p_pin text, p_id text, p_pass text, p_data jsonb, p_items jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_owner_check(p_pin);
  if s <> 'ok' then return jsonb_build_object('error', s); end if;
  if char_length(coalesce(p_pass, '')) < 4 or char_length(p_pass) > 64 then return jsonb_build_object('error', 'short_passcode'); end if;
  if octet_length(p_data::text) > 50000 then return jsonb_build_object('error', 'too_large'); end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 2000 then return jsonb_build_object('error', 'too_large'); end if;
  insert into ambagan_groups (id, pass_hash, pass_plain, data) values (p_id, crypt(p_pass, gen_salt('bf', 8)), p_pass, p_data);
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
  s := ambagan_auth(p_id, p_pass);
  if s not in ('owner', 'member') then return jsonb_build_object('error', s); end if;
  select jsonb_build_object('ok', true, 'role', s, 'group', g.data, 'updated', g.updated_at,
           'pass', case when s = 'owner' then g.pass_plain end,
           'items', coalesce((select jsonb_agg(i.data) from ambagan_items i where i.group_id = p_id), '[]'::jsonb))
    into r from ambagan_groups g where g.id = p_id;
  return r;
end $$;

-- Friends may only change the group's people; the owner may change anything.
create or replace function public.ambagan_put_group(p_id text, p_pass text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_auth(p_id, p_pass);
  if s not in ('owner', 'member') then return jsonb_build_object('error', s); end if;
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 50000 then return jsonb_build_object('error', 'too_large'); end if;
  if s = 'member' and exists (select 1 from jsonb_object_keys(p_data) k where k <> 'members') then
    return jsonb_build_object('error', 'owner_only');
  end if;
  if p_data ? 'members' and jsonb_typeof(p_data->'members') <> 'array' then return jsonb_build_object('error', 'bad_item'); end if;
  update ambagan_groups set data = data || p_data, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_put_item(p_id text, p_pass text, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_auth(p_id, p_pass);
  if s not in ('owner', 'member') then return jsonb_build_object('error', s); end if;
  if coalesce(p_item->>'id', '') = '' or octet_length(p_item::text) > 20000 then return jsonb_build_object('error', 'bad_item'); end if;
  if exists (select 1 from ambagan_groups where id = p_id and data ? 'archived') then return jsonb_build_object('error', 'archived'); end if;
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
  s := ambagan_auth(p_id, p_pass);
  if s not in ('owner', 'member') then return jsonb_build_object('error', s); end if;
  if exists (select 1 from ambagan_groups where id = p_id and data ? 'archived') then return jsonb_build_object('error', 'archived'); end if;
  delete from ambagan_items where group_id = p_id and id = p_item_id;
  update ambagan_groups set updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_del_group(p_id text, p_pass text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_auth(p_id, p_pass);
  if s = 'member' then return jsonb_build_object('error', 'owner_only'); end if;
  if s <> 'owner' then return jsonb_build_object('error', s); end if;
  delete from ambagan_groups where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ambagan_set_pass(p_id text, p_pass text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  s := ambagan_auth(p_id, p_pass);
  if s = 'member' then return jsonb_build_object('error', 'owner_only'); end if;
  if s <> 'owner' then return jsonb_build_object('error', s); end if;
  if char_length(coalesce(p_new, '')) < 4 or char_length(p_new) > 64 then return jsonb_build_object('error', 'short_passcode'); end if;
  update ambagan_groups set pass_hash = crypt(p_new, gen_salt('bf', 8)), pass_plain = p_new where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Archive a fully settled group (owner only): keeps only the totals and deletes the
-- detailed entries. Refuses if anyone still owes anything.
create or replace function public.ambagan_archive(p_id text, p_pass text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s text; unsettled int; total bigint; n int; d1 text; d2 text; summary jsonb;
begin
  s := ambagan_auth(p_id, p_pass);
  if s = 'member' then return jsonb_build_object('error', 'owner_only'); end if;
  if s <> 'owner' then return jsonb_build_object('error', s); end if;
  if exists (select 1 from ambagan_groups where id = p_id and data ? 'archived') then return jsonb_build_object('error', 'archived'); end if;
  select count(*) into unsettled from (
    select person, sum(amt) as bal from (
      select data->>'paidBy' as person, (data->>'amount')::bigint as amt from ambagan_items where group_id = p_id
      union all
      select sp.key, -(sp.value)::bigint from ambagan_items i, jsonb_each_text(coalesce(i.data->'split', '{}'::jsonb)) sp where i.group_id = p_id
    ) t group by person) b where bal <> 0;
  if unsettled > 0 then return jsonb_build_object('error', 'not_settled'); end if;
  select coalesce(sum((data->>'amount')::bigint), 0), count(*), min(data->>'date'), max(data->>'date')
    into total, n, d1, d2
    from ambagan_items where group_id = p_id and coalesce(data->>'kind', 'expense') <> 'payment';
  summary := jsonb_build_object('at', now(), 'total', total, 'count', n, 'from', d1, 'to', d2);
  delete from ambagan_items where group_id = p_id;
  update ambagan_groups set data = data || jsonb_build_object('archived', summary), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'archived', summary);
end $$;

-- Used by the receipt upload rule: uploads must go into the folder of a group that exists.
create or replace function public.ambagan_group_exists(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from ambagan_groups where id = split_part(p_path, '/', 1));
$$;

revoke execute on function public.ambagan_owner_check(text) from public, anon, authenticated;
revoke execute on function public.ambagan_auth(text, text)  from public, anon, authenticated;
grant execute on function public.ambagan_owner_setup(text, text)                 to anon, authenticated;
grant execute on function public.ambagan_owner_login(text)                       to anon, authenticated;
grant execute on function public.ambagan_owner_set_pin(text, text)               to anon, authenticated;
grant execute on function public.ambagan_owner_list(text)                        to anon, authenticated;
grant execute on function public.ambagan_create(text, text, text, jsonb, jsonb)  to anon, authenticated;
grant execute on function public.ambagan_peek(text)                              to anon, authenticated;
grant execute on function public.ambagan_get(text, text)                         to anon, authenticated;
grant execute on function public.ambagan_put_group(text, text, jsonb)            to anon, authenticated;
grant execute on function public.ambagan_put_item(text, text, jsonb)             to anon, authenticated;
grant execute on function public.ambagan_del_item(text, text, text)              to anon, authenticated;
grant execute on function public.ambagan_del_group(text, text)                   to anon, authenticated;
grant execute on function public.ambagan_set_pass(text, text, text)              to anon, authenticated;
grant execute on function public.ambagan_archive(text, text)                    to anon, authenticated;
grant execute on function public.ambagan_group_exists(text)                      to anon, authenticated;

-- Receipt photos: a public bucket. Files get long random names inside their group's
-- folder, and uploads are only accepted into the folder of a group that exists.
-- Images only, 5 MB max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ambagan-receipts', 'ambagan-receipts', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "ambagan receipts upload" on storage.objects;
create policy "ambagan receipts upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'ambagan-receipts' and public.ambagan_group_exists(name));
