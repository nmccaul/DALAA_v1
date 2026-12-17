-- The Canvas assignment group a teacher put an activity in before assigning it
-- (D-061: moving into a Canvas group doesn't assign). Assign makes its Canvas
-- assignment there and clears this; once assigned, Canvas says which group it's
-- in. NULL: "Not in Canvas yet". Canvas ids are digits, as canvas_assignment_id.
alter table activities
  add column canvas_group_id text check (canvas_group_id ~ '^[0-9]+$');
