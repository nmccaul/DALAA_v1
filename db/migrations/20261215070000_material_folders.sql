-- Folders on the Materials tab (D-062). They are the teacher's own way to sort
-- a course's materials and stay in DALAA: nothing here reaches Canvas Files.
-- A folder sits in the course's top level (parent_id NULL) or inside another
-- folder of the same course. src/content/folders.ts is the only writer.
create table material_folders (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references courses(id) on delete cascade,
  parent_id  uuid,
  -- Trimmed, as src/content/folders.ts makes it.
  name       text not null check (name = btrim(name) and length(name) between 1 and 80),
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, course_id),
  -- Inside a folder of its own course only. A folder holding anything can't be deleted.
  foreign key (parent_id, course_id) references material_folders (id, course_id)
);

-- One name per place, whatever the case. A NULL parent constrains nothing in a
-- UNIQUE key (CLAUDE.md), so the top level is keyed as the nil uuid.
create unique index material_folders_name_key
  on material_folders (course_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

alter table material_folders enable row level security;

-- Which folder a material is in; NULL is the course's top level.
alter table course_content
  add column folder_id uuid,
  add constraint course_content_folder_same_course
    foreign key (folder_id, course_id) references material_folders (id, course_id);
alter table course_guides
  add column folder_id uuid,
  add constraint course_guides_folder_same_course
    foreign key (folder_id, course_id) references material_folders (id, course_id);

create index course_content_folder_idx on course_content (folder_id) where folder_id is not null;
create index course_guides_folder_idx on course_guides (folder_id) where folder_id is not null;

-- Who last edited a material's name or text, for "Modified by". NULL until
-- the first edit; the list shows who added it until then.
alter table course_content add column updated_by uuid references users(id);
alter table course_guides add column updated_by uuid references users(id);
