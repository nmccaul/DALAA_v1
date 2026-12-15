-- Archive and Trash (D-061): the teacher's own, on the Activities list.
-- archived_at: hidden from the list until Filters › Status › Archived; nothing
-- else changes. trashed_at: in Trash, where students can't open it and the
-- teacher can restore it for 30 days; after that it's deleted the usual way
-- (src/activities/delete.ts, which keeps a copy the DALAA team can restore).
alter table activities
  add column archived_at timestamptz,
  add column trashed_at  timestamptz;

-- Emptying Trash looks for the ones trashed long enough ago.
create index activities_trashed_idx on activities (course_id, trashed_at) where trashed_at is not null;
