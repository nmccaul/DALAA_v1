-- Two reports that ask for the same thing are combined (`npm run feedback --
-- combine`, the /condense-feedback skill): the other one points at the report
-- that tracks it, leaves the bug loop's list, and is resolved with it. NULL:
-- it stands on its own. Additive; the reports themselves are never deleted.
alter table feedback_reports
  add column combined_into uuid references feedback_reports(id),
  add constraint feedback_reports_combined_not_self check (combined_into is null or combined_into <> id);
