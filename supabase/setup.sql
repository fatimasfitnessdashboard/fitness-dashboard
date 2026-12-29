-- Fitness dashboard: private database setup.
-- Before running this, add exactly one user under Authentication > Users.
-- Paste all of it into the SQL Editor and press Run. It is safe to run again.
begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 1. Lock the database to one account: yours.
create table if not exists private.owner (
  only_one boolean primary key default true check (only_one),
  id uuid not null references auth.users (id)
);
revoke all on private.owner from public, anon, authenticated;
do $$
begin
  if not exists (select 1 from private.owner) then
    if (select count(*) from auth.users) <> 1 then
      raise exception 'Add exactly one user under Authentication > Users, then run this again. Found %.', (select count(*) from auth.users);
    end if;
    insert into private.owner (id) select id from auth.users;
  end if;
end $$;

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.owner o where o.id = (select auth.uid())) $$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- 2. Tables. One row per day, plus one for settings.
create sequence if not exists public.docs_rev;
revoke all on sequence public.docs_rev from public, anon, authenticated;
create table if not exists public.docs (
  user_id uuid not null references auth.users (id),
  path text not null check (path ~ '^[a-z]{1,20}/[A-Za-z0-9_-]{1,40}$'),
  data jsonb not null default '{}',
  clock jsonb not null default '{}',   -- for each value: when it was set, by which device, in which revision
  rev bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);
create index if not exists docs_by_rev on public.docs (user_id, rev);
create table if not exists public.conflicts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id),
  path text not null, field text[] not null,
  kept jsonb, other jsonb, other_ts bigint not null, other_device text not null,
  at timestamptz not null default now(),
  unique (user_id, path, field, other_ts, other_device)
);
create table if not exists public.snapshots (
  user_id uuid not null references auth.users (id),
  day date not null default current_date,
  docs jsonb not null,
  primary key (user_id, day)
);

-- 3. Row Level Security: nobody else can read anything, and changes only go through push_changes.
alter table private.owner enable row level security;
alter table public.docs enable row level security;
alter table public.conflicts enable row level security;
alter table public.snapshots enable row level security;
revoke all on public.docs, public.conflicts, public.snapshots from public, anon, authenticated;
grant select on public.docs, public.conflicts, public.snapshots to authenticated;
grant delete on public.conflicts to authenticated;
drop policy if exists "owner reads" on public.docs;
create policy "owner reads" on public.docs for select to authenticated using ((select private.is_owner()) and user_id = (select auth.uid()));
drop policy if exists "owner reads" on public.conflicts;
create policy "owner reads" on public.conflicts for select to authenticated using ((select private.is_owner()) and user_id = (select auth.uid()));
drop policy if exists "owner clears" on public.conflicts;
create policy "owner clears" on public.conflicts for delete to authenticated using ((select private.is_owner()) and user_id = (select auth.uid()));
drop policy if exists "owner reads" on public.snapshots;
create policy "owner reads" on public.snapshots for select to authenticated using ((select private.is_owner()) and user_id = (select auth.uid()));

-- 4. Saving. Every value carries its own time, so two devices can change different
--    things in any order, sending twice changes nothing, and the latest edit wins.
create or replace function private.jset(d jsonb, f text[], v jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(d) is distinct from 'object' then d := '{}'; end if;
  if cardinality(f) = 1 then return d || jsonb_build_object(f[1], v); end if;
  return d || jsonb_build_object(f[1], private.jset(d -> f[1], f[2:], v));
end $$;
revoke all on function private.jset(jsonb, text[], jsonb) from public, anon, authenticated;

create or replace function public.push_changes(p_device text, p_items jsonb) returns setof public.docs
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid()); top_ts bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000;
  item jsonb; chg jsonb; d public.docs; r bigint; f text[]; k text; v jsonb; ts bigint; base bigint;
  cur jsonb; was jsonb; gone bigint; nd jsonb; nc jsonb; paths text[] := '{}';
begin
  if me is null or not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 500 or length(p_device) not between 1 and 60 then
    raise exception 'bad request' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));  -- one save at a time, so revisions arrive in order

  -- The first save of each day keeps a restore point of everything as it was before.
  if not exists (select 1 from public.snapshots s where s.user_id = me and s.day = current_date)
     and exists (select 1 from public.docs x where x.user_id = me) then
    insert into public.snapshots (user_id, docs) select me, jsonb_object_agg(x.path, x.data) from public.docs x where x.user_id = me;
    delete from public.snapshots s where s.user_id = me and s.day not in
      (select y.day from public.snapshots y where y.user_id = me order by y.day desc limit 30);
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    r := nextval('public.docs_rev');
    insert into public.docs (user_id, path, rev) values (me, item ->> 'path', r) on conflict (user_id, path) do nothing;
    select * into d from public.docs x where x.user_id = me and x.path = item ->> 'path' for update;
    if (item ->> 'del') is not null then
      gone := least((item ->> 'del')::bigint, top_ts); base := coalesce((item ->> 'base')::bigint, 0);
      if gone >= coalesce((d.clock -> '$' ->> 0)::bigint, 0) then
        nd := '{}'; nc := jsonb_build_object('$', jsonb_build_array(gone, p_device, r));
        for k, cur in select * from jsonb_each(d.clock) loop
          continue when k = '$'; f := string_to_array(k, '/');
          if (cur ->> 0)::bigint >= gone then nd := private.jset(nd, f, d.data #> f); nc := nc || jsonb_build_object(k, cur);
          elsif (cur ->> 2)::bigint > base and cur ->> 1 <> p_device and coalesce(d.data #> f, 'null') <> 'null' then
            insert into public.conflicts (user_id, path, field, kept, other, other_ts, other_device)
              values (me, d.path, f, null, d.data #> f, (cur ->> 0)::bigint, cur ->> 1) on conflict do nothing;
          end if;
        end loop;
        d.data := nd; d.clock := nc;
      end if;
    end if;
    gone := coalesce((d.clock -> '$' ->> 0)::bigint, 0);
    for chg in select * from jsonb_array_elements(coalesce(item -> 'set', '[]')) loop
      f := array(select jsonb_array_elements_text(chg -> 0)); v := chg -> 1; ts := least((chg ->> 2)::bigint, top_ts); base := coalesce((chg ->> 3)::bigint, 0);
      if cardinality(f) not between 1 and 8 or exists (select 1 from unnest(f) x where x !~ '^[A-Za-z0-9_:-]{1,60}$') or octet_length(v::text) > 20000 then
        raise exception 'bad value' using errcode = '22023'; end if;
      k := array_to_string(f, '/'); cur := d.clock -> k; was := coalesce(d.data #> f, 'null');
      if ts >= gone and (cur is null or ts > (cur ->> 0)::bigint or (ts = (cur ->> 0)::bigint and p_device >= cur ->> 1)) then
        if cur is not null and cur ->> 1 <> p_device and (cur ->> 2)::bigint > base and was <> v and was <> 'null' then
          insert into public.conflicts (user_id, path, field, kept, other, other_ts, other_device)
            values (me, d.path, f, v, was, (cur ->> 0)::bigint, cur ->> 1) on conflict do nothing;
        end if;
        d.data := private.jset(d.data, f, v); d.clock := d.clock || jsonb_build_object(k, jsonb_build_array(ts, p_device, r));
      elsif was <> v and v <> 'null' and coalesce(cur ->> 1, d.clock -> '$' ->> 1) <> p_device then
        insert into public.conflicts (user_id, path, field, kept, other, other_ts, other_device)
          values (me, d.path, f, was, v, ts, p_device) on conflict do nothing;
      end if;
    end loop;
    if octet_length(d.data::text) > 400000 then raise exception 'too much in one day' using errcode = '22023'; end if;
    update public.docs x set data = d.data, clock = d.clock, rev = r, updated_at = now() where x.user_id = me and x.path = d.path;
    paths := paths || d.path;
  end loop;
  return query select * from public.docs x where x.user_id = me and x.path = any (paths);
end $$;
revoke all on function public.push_changes(text, jsonb) from public, anon;
grant execute on function public.push_changes(text, jsonb) to authenticated;

-- 5. Live updates between your devices, and a private place for photos (used from Phase 2).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do update set public = false;
drop policy if exists "owner photos" on storage.objects;
create policy "owner photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (select private.is_owner()) and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (select private.is_owner()) and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;

select 'Ready. Only your login can open this database.' as result;
