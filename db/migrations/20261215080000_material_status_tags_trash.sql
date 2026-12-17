-- Materials' status, tags and Trash (D-062).
--
-- checked_at: when a teacher said "Looks good" after adding it on the
-- Materials tab. NULL is a draft: added, not checked yet. Everything already
-- saved counts as checked.
-- trashed_at: in Trash, where the teacher can restore it for 30 days; after
-- that it's deleted the usual way (src/content/delete.ts). One a published
-- activity uses can't be trashed (D-041).
alter table course_content
  add column checked_at timestamptz,
  add column trashed_at timestamptz;
alter table course_guides
  add column checked_at timestamptz,
  add column trashed_at timestamptz;

update course_content set checked_at = coalesce(updated_at, created_at);
update course_guides set checked_at = coalesce(updated_at, created_at);

-- Emptying Trash looks for the ones trashed long enough ago.
create index course_content_trashed_idx on course_content (course_id, trashed_at) where trashed_at is not null;
create index course_guides_trashed_idx on course_guides (course_id, trashed_at) where trashed_at is not null;

-- The teacher's tags (D-061) on materials: a reading or an AI-only note.
create table material_tags (
  id         uuid primary key default gen_random_uuid(),
  tag_id     uuid not null references tags(id) on delete cascade,
  content_id uuid references course_content(id) on delete cascade,
  guide_id   uuid references course_guides(id) on delete cascade,
  -- Exactly one: a reading or an AI-only note.
  check ((content_id is null) <> (guide_id is null))
);

-- A NULL in a UNIQUE key constrains nothing (CLAUDE.md), so each kind gets a
-- partial unique index over its own NOT NULL column.
create unique index material_tags_content_key on material_tags (tag_id, content_id) where content_id is not null;
create unique index material_tags_guide_key on material_tags (tag_id, guide_id) where guide_id is not null;
create index material_tags_content_idx on material_tags (content_id) where content_id is not null;
create index material_tags_guide_idx on material_tags (guide_id) where guide_id is not null;

alter table material_tags enable row level security;
