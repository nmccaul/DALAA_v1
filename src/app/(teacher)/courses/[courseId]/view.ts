/**
 * What the Activities tab shows (D-061): the course's one list, or, from
 * + Activity's "Copy one from another course" (`?show=other`), the teacher's
 * activities in their other courses. The old Assigned and Not assigned
 * addresses open the list.
 */
export type ActivitiesView = "list" | "other";

export function activitiesView(show: string | string[] | undefined): ActivitiesView {
  return show === "other" ? "other" : "list";
}
