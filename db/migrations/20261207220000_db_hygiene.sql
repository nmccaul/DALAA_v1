-- Small fixes from the database audit (D-058, L1 and L2, 2026-12-07).

-- Indexes for the foreign keys that are joined on or followed when a user or
-- course goes (Supabase's advisor listed 37 unindexed ones; most are audit
-- columns that are never joined on and stay as they are).
create index if not exists ai_calls_user_idx on ai_calls (user_id) where user_id is not null;
create index if not exists courses_created_by_idx on courses (created_by);
create index if not exists activities_created_by_idx on activities (created_by);
create index if not exists lti_users_user_idx on lti_users (user_id);
create index if not exists view_as_sessions_subject_idx on view_as_sessions (subject_id);
create index if not exists course_members_course_section_idx on course_members (course_id, section_id) where section_id is not null;

-- The trigger that gives a new institution its DALAA department: a fixed
-- search path (so a session's own can't redirect it), and not callable by
-- anyone directly.
alter function institution_dala_department() set search_path = public;
revoke execute on function institution_dala_department() from public;
