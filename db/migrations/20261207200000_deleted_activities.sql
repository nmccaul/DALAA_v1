-- Deleted activities can be restored (D-058, audit H1, 2026-12-07). Deleting
-- an activity cascades to every attempt, chat, result, dispute and record of
-- grades sent; one tick in the delete dialog removed a class's work for good.
-- Now the delete first keeps a full copy of the activity and everything under
-- it, in the same transaction, and a super user can put it back
-- (src/activities/archive.ts, /superuser/deleted).
--
-- `snapshot` holds each table's rows as JSON, keyed by table name, exactly as
-- they were (to_jsonb of the row), so a restore re-inserts them unchanged.

create table deleted_activities (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null,
  course_id    uuid not null,
  title        text not null,
  attempts     integer not null check (attempts >= 0),
  deleted_by   uuid references users(id) on delete set null,
  deleted_at   timestamptz not null default now(),
  snapshot     jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  restored_at  timestamptz,
  restored_by  uuid references users(id) on delete set null
);

create index deleted_activities_course_idx on deleted_activities (course_id, deleted_at desc);
create index deleted_activities_deleted_at_idx on deleted_activities (deleted_at desc);
-- At most one copy of an activity waiting to be restored.
create unique index deleted_activities_one_open on deleted_activities (activity_id) where restored_at is null;

alter table deleted_activities enable row level security;
