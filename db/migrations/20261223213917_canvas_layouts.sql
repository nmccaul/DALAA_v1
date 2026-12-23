-- The Activities tab's Canvas layout (assignment groups, their assignments, and
-- each assignment's module), as Canvas last gave it to this teacher for this
-- course. The tab shows this at once and asks Canvas again behind it, instead
-- of waiting seconds on Canvas before showing anything
-- (src/activities/canvas-layout.ts). Per teacher, since each reads Canvas
-- through their own connection. A cache: deleting a row only costs one wait.
create table canvas_layouts (
  course_id  uuid not null references courses(id) on delete cascade,
  user_id    uuid not null references users(id) on delete cascade,
  layout     jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (course_id, user_id)
);

alter table canvas_layouts enable row level security;
