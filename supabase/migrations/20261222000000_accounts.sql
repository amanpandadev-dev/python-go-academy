-- Accounts for Python and Go Academy: progress, question ratings and the learning queue.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--
-- How the data is protected:
--   * Row-level security: a signed-in student can only see and change their own rows. The database
--     enforces this itself, so it holds even if someone calls the API directly.
--   * Visitors who are not signed in (role "anon") have no access at all.
--   * Every column is checked here, because checks in the browser can be bypassed.
--   * Row limits per student keep one account from filling the database.

begin;

create table public.progress (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind     text not null check (kind in ('lesson', 'problem')),
  track    text not null check (track in ('python', 'go')),
  item_id  text not null check (item_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(item_id) <= 64),
  done_at  timestamptz not null default now(),
  primary key (user_id, kind, track, item_id)
);

create table public.question_state (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id text not null check (question_id ~ '^[0-9a-f]{8}$'),
  rating      text check (rating in ('good', 'part', 'miss')),
  marked      boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table public.queue_items (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position smallint not null check (position between 0 and 199),
  kind     text not null check (kind in ('lesson', 'problem')),
  track    text not null check (track in ('python', 'go')),
  item_id  text not null check (item_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(item_id) <= 64),
  primary key (user_id, position),
  unique (user_id, kind, track, item_id)
);

-- ---------- row-level security ----------
alter table public.progress       enable row level security;
alter table public.question_state enable row level security;
alter table public.queue_items    enable row level security;

create policy "own rows" on public.progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.question_state for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.queue_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Give only the rights that the site needs. user_id is never writable: it always comes from the login.
revoke all on public.progress, public.question_state, public.queue_items from anon, authenticated;
grant select, delete on public.progress, public.question_state, public.queue_items to authenticated;
grant insert (kind, track, item_id) on public.progress to authenticated;
grant insert (question_id, rating, marked) on public.question_state to authenticated;
grant update (question_id, rating, marked) on public.question_state to authenticated;
grant insert (position, kind, track, item_id) on public.queue_items to authenticated;

-- ---------- limits ----------
create function public.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  total integer;
begin
  -- One writer per student at a time, so parallel requests cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || new.user_id::text, 0));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into total using new.user_id;
  if total >= tg_argv[0]::integer then
    raise exception 'limit reached for %', tg_table_name using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function public.limit_rows() from public, anon, authenticated;

create trigger progress_limit       before insert on public.progress
  for each row execute function public.limit_rows('2000');
create trigger question_state_limit before insert on public.question_state
  for each row execute function public.limit_rows('5000');

create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function public.touch() from public, anon, authenticated;
create trigger question_state_touch before update on public.question_state
  for each row execute function public.touch();

-- ---------- replace the whole queue in one step ----------
-- Runs with the rights of the caller, so row-level security applies.
create function public.save_queue(items jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  saved integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 200 then
    raise exception 'the queue must be a list of at most 200 items' using errcode = 'check_violation';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('queue' || (select auth.uid())::text, 0));
  delete from public.queue_items where user_id = (select auth.uid());
  insert into public.queue_items (position, kind, track, item_id)
    select (t.n - 1)::smallint, t.item ->> 'kind', t.item ->> 'track', t.item ->> 'id'
    from jsonb_array_elements(items) with ordinality as t (item, n);
  get diagnostics saved = row_count;
  return saved;
end $$;

-- ---------- delete my account ----------
-- Needs higher rights to remove the login itself. It takes no arguments, so it can only ever delete the caller.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = (select auth.uid());   -- the student's rows go with it (on delete cascade)
end $$;

revoke all on function public.save_queue(jsonb), public.delete_my_account() from public, anon;
grant execute on function public.save_queue(jsonb), public.delete_my_account() to authenticated;

commit;
