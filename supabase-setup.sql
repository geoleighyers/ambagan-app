-- Ambagan: Supabase setup (version 3: accounts with Google sign-in + invite codes)
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again, and safe to run over versions 1 and 2.
--
-- How access works:
--   * The tables are locked: the public key cannot read or write them directly.
--   * People sign in with Google (Supabase Auth). A new account can't do anything
--     until it redeems a one-time invite code from an admin.
--   * Each group belongs to the account that created it. Only that account can
--     rename, delete or archive it and change its passcode. Admins hand out invite
--     codes but cannot open other people's groups.
--   * FRIENDS still need no account: they open a group link and type that group's
--     passcode, and can then see it, add and edit expenses and payments, and manage
--     its people. Passcodes are checked as bcrypt hashes; 10 wrong tries lock the
--     group for 10 minutes.
--
-- After your first Google sign-in, make yourself the admin (see README):
--   insert into public.ambagan_profiles (user_id, email, approved, is_admin)
--   select id, email, true, true from auth.users where email = 'YOU@gmail.com'
--   on conflict (user_id) do update set approved = true, is_admin = true;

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

alter table public.ambagan_groups add column if not exists owner_id uuid;
create index if not exists ambagan_groups_owner_idx on public.ambagan_groups (owner_id);

create table if not exists public.ambagan_profiles (
  user_id      uuid primary key,
  email        text,
  name         text,
  approved     boolean not null default false,
  is_admin     boolean not null default false,
  fails        int not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.ambagan_invites (
  code       text primary key,
  created_by uuid,
  created_at timestamptz not null default now(),
  used_by    uuid,
  used_at    timestamptz
);

alter table public.ambagan_groups enable row level security;
alter table public.ambagan_items  enable row level security;
alter table public.ambagan_profiles enable row level security;
alter table public.ambagan_invites  enable row level security;
revoke all on public.ambagan_groups from anon, authenticated;
revoke all on public.ambagan_items  from anon, authenticated;
revoke all on public.ambagan_profiles from anon, authenticated;
revoke all on public.ambagan_invites  from anon, authenticated;

-- Functions from versions 1 and 2 that are replaced
drop function if exists public.ambagan_check(text, text);
drop function if exists public.ambagan_create(text, text, jsonb, jsonb);
drop function if exists public.ambagan_create(text, text, text, jsonb, jsonb);
drop function if exists public.ambagan_owner_setup(text, text);
drop function if exists public.ambagan_owner_login(text);
drop function if exists public.ambagan_owner_set_pin(text, text);
drop function if exists public.ambagan_owner_list(text);
drop function if exists public.ambagan_owner_check(text);
drop table if exists public.ambagan_owner;

-- The signed-in account's profile (created on first call). Returns approved / admin.
create or replace function public.ambagan_me()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); p record;
begin
  if uid is null then return jsonb_build_object('error', 'signed_out'); end if;
  insert into ambagan_profiles (user_id, email, name)
    select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1))
      from auth.users u where u.id = uid
  on conflict (user_id) do update set email = excluded.email, name = excluded.name;
  select approved, is_admin, email, name into p from ambagan_profiles where user_id = uid;
  if not found then return jsonb_build_object('error', 'signed_out'); end if;
  return jsonb_build_object('ok', true, 'approved', p.approved, 'is_admin', p.is_admin, 'email', p.email, 'name', p.name);
end $$;

-- Redeem a one-time invite code. 10 wrong codes lock this account's tries for 15 minutes.
create or replace function public.ambagan_redeem(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); p record; c text;
begin
  if uid is null then return jsonb_build_object('error', 'signed_out'); end if;
  perform ambagan_me();
  select approved, fails, locked_until into p from ambagan_profiles where user_id = uid for update;
  if p.approved then return jsonb_build_object('ok', true); end if;
  if p.locked_until is not null and p.locked_until > now() then return jsonb_build_object('error', 'locked'); end if;
  update ambagan_invites set used_by = uid, used_at = now()
   where code = upper(trim(coalesce(p_code, ''))) and used_by is null
  returning code into c;
  if c is null then
    update ambagan_profiles
       set fails = p.fails + 1,
           locked_until = case when p.fails + 1 >= 10 then now() + interval '15 minutes' else null end
     where user_id = uid;
    return jsonb_build_object('error', 'bad_code');
  end if;
  update ambagan_profiles set approved = true, fails = 0, locked_until = null where user_id = uid;
  return jsonb_build_object('ok', true);
end $$;

-- Admin: make, list and remove invite codes.
create or replace function public.ambagan_invite_create()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); c text;
begin
  if uid is null or not exists (select 1 from ambagan_profiles where user_id = uid and is_admin) then
    return jsonb_build_object('error', 'admin_only');
  end if;
  c := 'AMB-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4)) || '-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4));
  insert into ambagan_invites (code, created_by) values (c, uid);
  return jsonb_build_object('ok', true, 'code', c);
end $$;

create or replace function public.ambagan_invite_list()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from ambagan_profiles where user_id = uid and is_admin) then
    return jsonb_build_object('error', 'admin_only');
  end if;
  return jsonb_build_object('ok', true, 'invites', coalesce((
    select jsonb_agg(jsonb_build_object('code', i.code, 'created', i.created_at, 'used', i.used_at, 'by', coalesce(p.name, p.email), 'email', p.email) order by i.created_at desc)
      from (select * from ambagan_invites order by created_at desc limit 200) i
      left join ambagan_profiles p on p.user_id = i.used_by), '[]'::jsonb));
end $$;

create or replace function public.ambagan_invite_delete(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from ambagan_profiles where user_id = uid and is_admin) then
    return jsonb_build_object('error', 'admin_only');
  end if;
  delete from ambagan_invites where code = p_code and used_by is null;
  return jsonb_build_object('ok', true);
end $$;

-- Who is asking about a group: 'owner' (the signed-in account that made it),
-- 'member' (right passcode), or an error code.
create or replace function public.ambagan_auth(p_id text, p_pass text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare g record; uid uuid := auth.uid();
begin
  select pass_hash, fails, locked_until, owner_id into g from ambagan_groups where id = p_id for update;
  if not found then return 'not_found'; end if;
  if uid is not null and g.owner_id = uid then return 'owner'; end if;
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

-- Every group the signed-in account owns, with entries and passcodes.
create or replace function public.ambagan_my_groups()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('error', 'signed_out'); end if;
  return jsonb_build_object('ok', true, 'groups', coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'group', g.data, 'pass', g.pass_plain,
             'items', coalesce((select jsonb_agg(i.data) from ambagan_items i where i.group_id = g.id), '[]'::jsonb))
           order by g.created_at)
      from ambagan_groups g where g.owner_id = uid), '[]'::jsonb));
end $$;

-- Only approved accounts can create groups (up to 100 each).
create or replace function public.ambagan_create(p_id text, p_pass text, p_data jsonb, p_items jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('error', 'signed_out'); end if;
  if not exists (select 1 from ambagan_profiles where user_id = uid and approved) then return jsonb_build_object('error', 'not_approved'); end if;
  if (select count(*) from ambagan_groups where owner_id = uid) >= 100 then return jsonb_build_object('error', 'too_many'); end if;
  if char_length(coalesce(p_pass, '')) < 4 or char_length(p_pass) > 64 then return jsonb_build_object('error', 'short_passcode'); end if;
  if octet_length(p_data::text) > 50000 then return jsonb_build_object('error', 'too_large'); end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 2000 then return jsonb_build_object('error', 'too_large'); end if;
  insert into ambagan_groups (id, pass_hash, pass_plain, data, owner_id) values (p_id, crypt(p_pass, gen_salt('bf', 8)), p_pass, p_data, uid);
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

revoke execute on function public.ambagan_auth(text, text) from public, anon, authenticated;
grant execute on function public.ambagan_me()                                 to anon, authenticated;
grant execute on function public.ambagan_redeem(text)                         to anon, authenticated;
grant execute on function public.ambagan_invite_create()                      to anon, authenticated;
grant execute on function public.ambagan_invite_list()                        to anon, authenticated;
grant execute on function public.ambagan_invite_delete(text)                  to anon, authenticated;
grant execute on function public.ambagan_my_groups()                          to anon, authenticated;
grant execute on function public.ambagan_create(text, text, jsonb, jsonb)     to anon, authenticated;
grant execute on function public.ambagan_peek(text)                           to anon, authenticated;
grant execute on function public.ambagan_get(text, text)                      to anon, authenticated;
grant execute on function public.ambagan_put_group(text, text, jsonb)         to anon, authenticated;
grant execute on function public.ambagan_put_item(text, text, jsonb)          to anon, authenticated;
grant execute on function public.ambagan_del_item(text, text, text)           to anon, authenticated;
grant execute on function public.ambagan_del_group(text, text)                to anon, authenticated;
grant execute on function public.ambagan_set_pass(text, text, text)           to anon, authenticated;
grant execute on function public.ambagan_archive(text, text)                  to anon, authenticated;
grant execute on function public.ambagan_group_exists(text)                   to anon, authenticated;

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
