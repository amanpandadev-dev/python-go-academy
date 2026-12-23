-- Allows the third course, "interview", in the saved progress and in the queue.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It changes two rules and no data, and running it twice does no harm.

begin;

alter table public.progress drop constraint if exists progress_track_check;
alter table public.progress add constraint progress_track_check check (track in ('python', 'go', 'interview'));

alter table public.queue_items drop constraint if exists queue_items_track_check;
alter table public.queue_items add constraint queue_items_track_check check (track in ('python', 'go', 'interview'));

commit;
