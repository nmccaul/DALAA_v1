/**
 * Where each kind of saved material lives: what students and the AI read
 * (course_content) and what only the AI reads (course_guides), with the
 * column that points at each from activity_materials and material_tags.
 */
export const MATERIAL_TABLE = {
  students: { table: "course_content", column: "content_id" },
  ai: { table: "course_guides", column: "guide_id" },
} as const;

export type SeenBy = keyof typeof MATERIAL_TABLE;
