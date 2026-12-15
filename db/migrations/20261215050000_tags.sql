-- Tags (D-061). A teacher's tags are theirs and follow them to every course;
-- they tag activities. On a course's Setup tab a teacher can share theirs
-- with the others who teach that course, who then see them there and can put
-- them on and take them off its activities. Who sees what is one scope
-- (src/db/scope.ts tagsVisibleIn).

create table tags (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references users(id) on delete cascade,
  -- Trimmed, with single spaces, as src/activities/tags.ts makes it.
  name       text not null check (name = btrim(name) and name !~ '\s{2,}' and length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

-- One tag per name for each teacher, whatever the case ("Exam" is "exam").
create unique index tags_owner_name_key on tags (owner_id, lower(name));

alter table tags enable row level security;

create table activity_tags (
  activity_id uuid not null references activities(id) on delete cascade,
  tag_id      uuid not null references tags(id) on delete cascade,
  primary key (activity_id, tag_id)
);

create index activity_tags_tag_idx on activity_tags (tag_id);

alter table activity_tags enable row level security;

-- "Share my tags with others who teach this course": a row means on.
create table course_tag_shares (
  course_id  uuid not null references courses(id) on delete cascade,
  owner_id   uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, owner_id)
);

create index course_tag_shares_owner_idx on course_tag_shares (owner_id);

alter table course_tag_shares enable row level security;
