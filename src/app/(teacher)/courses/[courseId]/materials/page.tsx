import { randomUUID } from "node:crypto";
import { Folder as FolderIcon, FolderSimpleLock } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Tag } from "@/activities/tags";
import { ConfirmDelete } from "@/components/confirm-delete";
import { FilterChips, FilterPopover } from "@/components/filter-popover";
import type { Facets, FilterSection } from "@/components/list-filter";
import { ListSearch, NoMatches, SearchBox, SearchItem, WhenFiltered, WhenUnfiltered, type ListFilter } from "@/components/list-search";
import { LocalTime } from "@/components/local-time";
import { RowMenu } from "@/components/row-menu";
import { SeenByPill } from "@/components/seen-by-pill";
import { rowMenuItem } from "@/components/ui";
import { AI_ONLY_EXPLAINED } from "@/content/guide-label";
import { folderTrail, folderView, FROM_CANVAS, listFolders, placeOf, type Folder } from "@/content/folders";
import { materialTagging } from "@/content/material-tags";
import { emptyMaterialTrash, TRASH_DAYS } from "@/content/material-trash";
import { CANVAS_PROBLEM, loadMaterialRows, SOURCE_LABEL, type MaterialRow } from "@/content/materials";
import { SOURCE_FILTERS } from "@/content/material-sources";
import { loadTaughtCourse } from "@/courses/load";
import { setupPath } from "@/courses/setup-paths";
import { db } from "@/db/client";
import { deleteFolderAction, markCheckedAction } from "./actions";
import { BulkBar, RestoreButton, RowActions, SeenBySwitch, SelectAll, TrashNotice, type BulkProps, type Destination } from "./bulk-actions";
import { NewFolder, RenameFolder, SearchOnlyIn } from "./folder-controls";
import { MaterialsMenu } from "./materials-menu";

export const metadata: Metadata = { title: "Materials" };

/** A saved material's row key ("students:<id>"), as its checkbox and the actions send it; null for a Canvas item nothing has saved. */
const keyOf = (r: MaterialRow) => (r.savedId && r.seenBy !== "canvas" ? `${r.seenBy}:${r.savedId}` : null);

/** The filter popover's sections (D-062): kinds the course has, who sees it, status (Trash only when ticked), use, and tags. */
function filterSections(rows: readonly MaterialRow[], tags: readonly Tag[]): FilterSection[] {
  return [
    {
      key: "type",
      title: "Type",
      options: SOURCE_FILTERS.flatMap((f) => (f.source && rows.some((r) => r.source === f.source) ? [{ value: f.source, label: f.label }] : [])),
    },
    {
      key: "who",
      title: "Who sees it",
      options: [
        { value: "students", label: "Students + AI" },
        { value: "ai", label: "AI only" },
      ],
    },
    {
      key: "status",
      title: "Status",
      options: [
        { value: "draft", label: "Draft (not checked yet)" },
        { value: "checked", label: "Checked" },
        { value: "trash", label: "Trash", hidden: true },
      ],
    },
    {
      key: "used",
      title: "Used in",
      options: [
        { value: "used", label: "Used in an activity" },
        { value: "unused", label: "Not used yet" },
      ],
    },
    { key: "tag", title: "My tags", options: tags.map((t) => ({ value: t.id, label: t.mine ? t.name : `${t.name} · ${t.owner}'s` })) },
  ];
}

/** What a row has in each filter section, from what's stored. A Canvas item nothing has saved is no one's yet: it has no "who". */
function facetsOf(r: MaterialRow, tagIds: readonly string[]): Facets {
  return {
    type: [r.source],
    who: r.seenBy === "canvas" ? [] : [r.seenBy],
    status: [r.trashedAt ? "trash" : r.draft ? "draft" : "checked"],
    used: [r.usedIn.length > 0 ? "used" : "unused"],
    tag: tagIds,
  };
}

/**
 * The course's Materials tab, a table like Canvas Files (D-062): the
 * teacher's folders, a read-only "From Canvas" folder with the Canvas
 * course's Pages and Files, and the materials in the folder they're in.
 * Searching or filtering lists matches from everywhere, saying where each
 * lives, or only from this folder down with "Search only in".
 */
export default async function MaterialsPage({ params, searchParams }: PageProps<"/courses/[courseId]/materials">) {
  const { actor, course } = await loadTaughtCourse((await params).courseId);
  const q = await searchParams;
  const base = `/courses/${course.id}/materials`;
  // What has been in Trash too long goes now; no scheduler needed. Not while
  // someone views as the teacher (D-053): that's read only, and this deletes.
  if (!actor.viewing) await emptyMaterialTrash(db(), actor, course.id);
  const [{ rows, canvas }, folders, tagging] = await Promise.all([
    loadMaterialRows(db(), actor, course.id, { withTrash: true }),
    listFolders(db(), actor, course.id),
    materialTagging(db(), actor, course.id),
  ]);
  const tagsOf = (r: MaterialRow) => tagging.on.get(keyOf(r) ?? "") ?? [];

  const trail = folderTrail(folders, typeof q.folder === "string" ? q.folder : null);
  const inCanvasFolder = q.folder === FROM_CANVAS;
  const here = inCanvasFolder ? FROM_CANVAS : (trail.at(-1)?.id ?? null);
  const hereName = inCanvasFolder ? "From Canvas" : (trail.at(-1)?.name ?? null);
  const within = here !== null && q.within === "1";
  const folderHref = (id: string | null) => (id ? `${base}?folder=${id}` : base);
  const hasCanvasFolder = canvas === "connected" || rows.some((r) => r.canvas);

  const { subfolders, listed, searched, searchedFolders } = folderView(rows, folders, here, within);

  const facets = new Map(rows.map((r) => [r.key, facetsOf(r, tagsOf(r))]));
  const filter: ListFilter = {
    sections: filterSections(rows, tagging.tags),
    rows: [...searched.map((r) => ({ text: r.name, facets: facets.get(r.key)! })), ...searchedFolders.map((f) => ({ text: f.name, facets: {} }))],
    noun: "materials",
  };
  const destinations: Destination[] = [{ id: "", name: "Materials (no folder)", depth: 0 }, ...tree(folders)];
  const whereIs = (place: string | null) =>
    place === FROM_CANVAS ? "From Canvas" : (["Materials", ...folderTrail(folders, place).map((f) => f.name)].join(" › "));
  const bulk: BulkProps = {
    courseId: course.id,
    folder: here ?? "",
    destinations,
    tags: tagging.tags,
    tagsOn: Object.fromEntries(tagging.on),
    setupHref: `${setupPath(course.id)}#tags`,
  };
  const table = { ...bulk, base, folders, folderHref, here };
  const trashed = typeof q.trashed === "string" ? q.trashed.split(",").filter(Boolean) : [];
  const kept = typeof q.kept === "string" ? q.kept.split("|").filter(Boolean) : [];

  return (
    <ListSearch key={q.folder ? String(q.folder) : "top"} className="flex flex-col gap-4" filter={filter}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 sm:w-auto">
          <SearchBox placeholder="Search for material" />
          <FilterPopover />
          {hereName && <SearchOnlyIn name={hereName} checked={within} />}
        </div>
        {!inCanvasFolder && (
          <div className="flex items-center gap-2">
            <NewFolder courseId={course.id} parentId={here} id={randomUUID()} />
            <MaterialsMenu base={base} />
          </div>
        )}
      </div>
      <FilterChips />

      <nav aria-label="Folder" className="flex flex-wrap items-center gap-1.5 text-[15px]">
        {[{ id: null as string | null, name: "Materials" }, ...(inCanvasFolder ? [{ id: FROM_CANVAS, name: "From Canvas" }] : trail)].map((f, i, all) => (
          <Fragment key={f.id ?? "top"}>
            {i > 0 && <span aria-hidden className="text-muted">›</span>}
            {i === all.length - 1 ? (
              <span aria-current="page" className="font-bold">
                {f.name}
              </span>
            ) : (
              <Link href={folderHref(f.id)} className="text-accent-text hover:underline">
                {f.name}
              </Link>
            )}
          </Fragment>
        ))}
      </nav>

      {(q.added || q.folderdeleted) && (
        <p role="status" className="rounded-control bg-accent-soft px-4 py-3 text-accent-text">
          {q.folderdeleted ? "Folder deleted." : "Material added."}
        </p>
      )}
      {trashed.length + kept.length > 0 && <TrashNotice courseId={course.id} folder={here ?? ""} items={trashed} kept={kept} />}
      {canvas === "not-connected" ? (
        <p className="text-sm text-muted">
          <Link href={`/canvas/connect?next=${encodeURIComponent(base)}`} className="text-accent-text hover:underline">
            Connect Canvas
          </Link>{" "}
          to list this course&apos;s Pages and Files here.
        </p>
      ) : (
        canvas !== "connected" && <p className="text-sm text-muted">{CANVAS_PROBLEM[canvas]}</p>
      )}
      <BulkBar {...bulk} />

      <WhenUnfiltered>
        {subfolders.length + listed.length === 0 && !(here === null && hasCanvasFolder) ? (
          <p className="border border-dashed border-border-strong px-6 py-10 text-muted">
            {here === null ? "No materials yet. Use + Materials to upload or paste one." : "This folder is empty. Move materials here with Move…."}
          </p>
        ) : (
          <MaterialsTable {...table}>
            {here === null && hasCanvasFolder && (
              <FolderRow name="From Canvas" href={folderHref(FROM_CANVAS)} help="Your Canvas course's Pages and Files. Read only." />
            )}
            {subfolders.map((f) => (
              <FolderRow key={f.id} {...table} entry={f} rows={rows} href={folderHref(f.id)} />
            ))}
            {listed.map((r) => (
              <MaterialTableRow key={r.key} {...table} row={r} tagIds={tagsOf(r)} />
            ))}
          </MaterialsTable>
        )}
      </WhenUnfiltered>
      <WhenFiltered>
        <MaterialsTable {...table}>
          {searchedFolders.map((f) => (
            <SearchItem key={f.id} text={f.name} facets={{}}>
              <FolderRow {...table} entry={f} rows={rows} href={folderHref(f.id)} where={whereIs(f.parentId)} />
            </SearchItem>
          ))}
          {searched.map((r) => (
            <SearchItem key={r.key} text={r.name} facets={facets.get(r.key)}>
              <MaterialTableRow {...table} row={r} tagIds={tagsOf(r)} where={whereIs(placeOf(r))} whereHref={folderHref(placeOf(r))} />
            </SearchItem>
          ))}
        </MaterialsTable>
        <NoMatches texts={filter.rows.map((r) => r.text)} facets={filter.rows.map((r) => r.facets)} noun="materials" />
      </WhenFiltered>

      <p className="text-sm text-muted">
        Open a material to read it the way students do, or to edit it. Status says who sees it: click it to hide a
        material from students, or to show them an AI-only note. Draft means you haven&apos;t checked it since adding it.
        Folders and tags are yours: they sort materials here and never show in Canvas. This course&apos;s Canvas Pages and Files are listed automatically under From Canvas; one an
        activity uses can be opened and edited here too. Students see a material only inside an activity that uses it.{" "}
        {AI_ONLY_EXPLAINED} Canvas Files are listed when DALAA can read them: PDF, Word, PowerPoint, .txt and .md.
      </p>
    </ListSearch>
  );
}

/** The folders as Move… lists them: each followed by the folders inside it, indented. */
function tree(folders: readonly Folder[], parentId: string | null = null, depth = 1): Destination[] {
  return folders
    .filter((f) => f.parentId === parentId)
    .flatMap((f) => [{ id: f.id, name: f.name, depth }, ...tree(folders, f.id, depth + 1)]);
}

/** Only what the client's bulk controls take: no functions cross to the browser. */
const bulkOnly = ({ courseId, folder, destinations, tags, tagsOn, setupHref }: BulkProps): BulkProps => ({ courseId, folder, destinations, tags, tagsOn, setupHref });

type TableProps = BulkProps & {
  base: string;
  folders: Folder[];
  folderHref: (id: string | null) => string;
  /** The folder the teacher is in: a folder's id, "canvas", or null for the top level. */
  here: string | null;
};

const th = "px-3 py-2.5 font-bold whitespace-nowrap";
const td = "px-3 py-3";

function MaterialsTable({ children }: TableProps & { children: ReactNode }) {
  return (
    // `relative`, so the header's screen-reader text scrolls with the table instead of widening the page.
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b-2 border-border-strong text-left">
            <th className="w-0 py-2.5 pr-1 pl-3">
              <SelectAll />
            </th>
            <th className={th}>Name</th>
            <th className={th}>Type</th>
            <th className={th}>Used in activities</th>
            <th className={th}>Last modified</th>
            <th className={th}>Modified by</th>
            <th className={th}>Status</th>
            <th className="w-0 px-1 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Under a name in search results: the folder it lives in, linked. */
function Where({ where, href }: { where?: string; href?: string }) {
  if (!where) return null;
  return (
    <span className="block text-[13px] text-muted">
      In{" "}
      {href ? (
        <Link href={href} className="text-accent-text hover:underline">
          {where}
        </Link>
      ) : (
        where
      )}
    </span>
  );
}

/**
 * A folder's row. The teacher's own folders (`entry`) have Rename… and Delete
 * (only an empty one goes); "From Canvas" (no `entry`) is Canvas's and has neither.
 */
function FolderRow({
  entry: folder,
  rows = [],
  name,
  href,
  help,
  where,
  folders = [],
  courseId,
  here,
}: Partial<TableProps> & { entry?: Folder; rows?: MaterialRow[]; name?: string; href: string; help?: string; where?: string }) {
  const Icon = folder ? FolderIcon : FolderSimpleLock;
  const label = folder?.name ?? name ?? "";
  // What's in Trash doesn't keep a folder: it moves to the top level (deleteFolder).
  const held = folder ? folders.some((f) => f.parentId === folder.id) || rows.some((r) => !r.canvas && !r.trashedAt && r.folderId === folder.id) : false;
  return (
    <tr className="border-b border-border align-top hover:bg-subtle">
      <td className="py-3 pr-1 pl-3" />
      <td className={td}>
        <Link href={href} className="flex items-center gap-2 font-bold break-words text-text hover:text-accent hover:underline">
          <Icon size={20} weight="fill" aria-hidden className="shrink-0 text-accent" />
          {label}
        </Link>
        {help && <span className="block text-[13px] text-muted">{help}</span>}
        <Where where={where} />
      </td>
      <td className={`${td} text-muted`}>Folder</td>
      <td className={td} />
      <td className={td} />
      <td className={td} />
      <td className={td} />
      <td className="px-1 py-1.5">
        {folder && courseId && (
          <RowMenu label={`Actions for folder ${label}`}>
            <RenameFolder courseId={courseId} folderId={folder.id} name={label} />
            <ConfirmDelete
              action={deleteFolderAction}
              fields={{ courseId, id: folder.id, folder: here ?? "" }}
              name={label}
              label="Delete"
              labelClassName={rowMenuItem}
              blocked={held ? "Move what's in it somewhere else first, then delete the folder." : undefined}
            >
              <p>The folder is empty, so nothing else goes with it.</p>
            </ConfirmDelete>
          </RowMenu>
        )}
      </td>
    </tr>
  );
}

/**
 * A material's row: ticked for bulk actions, its name (opening it) and tags,
 * what it is, where it's used, who sees it, and its ⋮ menu. One in Trash
 * says when it goes, and offers only Restore.
 */
function MaterialTableRow({
  row: r,
  tagIds,
  base,
  where,
  whereHref,
  ...props
}: TableProps & { row: MaterialRow; tagIds: string[]; where?: string; whereHref?: string }) {
  const { courseId, tags } = props;
  const key = keyOf(r);
  // A Canvas Page or File stays in "From Canvas"; only DALAA's own materials are ticked, moved, tagged or trashed.
  const movable = key !== null && !r.canvas;
  return (
    <tr className="border-b border-border align-top hover:bg-subtle">
      <td className="py-3 pr-1 pl-3">
        {movable && !r.trashedAt && <input type="checkbox" data-material={key} aria-label={`Select ${r.name}`} />}
      </td>
      <td className={td}>
        {r.savedId ? (
          <Link href={`${base}/${r.savedId}`} className="font-bold break-words text-text hover:text-accent hover:underline">
            {r.name}
          </Link>
        ) : (
          <span className="font-bold break-words">{r.name}</span>
        )}
        {r.url && (
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="block text-[13px] text-accent-text hover:underline">
            Open page
          </a>
        )}
        {tagIds.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {tags
              .filter((t) => tagIds.includes(t.id))
              .map((t) => (
                <span key={t.id} className="rounded-full border border-border bg-subtle px-2 py-0.5 text-[12px] text-text">
                  {t.name}
                </span>
              ))}
          </span>
        )}
        <Where where={where} href={whereHref} />
      </td>
      <td className={`${td} whitespace-nowrap text-muted`}>{SOURCE_LABEL[r.source]}</td>
      <td className={td}>
        {r.usedIn.length === 0 ? (
          <span className="text-muted">Not used yet</span>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {r.usedIn.map((a) => (
              <li key={a.id}>
                <Link href={`/courses/${courseId}/activities/${a.id}`} className="text-accent-text hover:underline">
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className={`${td} whitespace-nowrap text-muted`}>
        <LocalTime value={r.date} style="day" />
      </td>
      <td className={`${td} text-muted`}>{r.modifiedBy ?? "Canvas"}</td>
      <td className={td}>
        {r.trashedAt ? (
          <span className="text-[13px] font-bold text-danger">
            In Trash. Deleted on <LocalTime value={r.trashedAt.getTime() + TRASH_DAYS * 86_400_000} style="date" />.
          </span>
        ) : key ? (
          <span className="flex flex-wrap items-center gap-1.5">
            <SeenBySwitch courseId={courseId} item={key} name={r.name} activities={r.usedIn.map((a) => a.title)} />
            {r.draft && (
              <span
                title="Added, not checked yet"
                className="rounded-full border border-dashed border-muted px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-muted"
              >
                Draft
              </span>
            )}
          </span>
        ) : (
          <SeenByPill seenBy="canvas" />
        )}
      </td>
      <td className="px-1 py-1.5">
        {key &&
          (r.trashedAt ? (
            <RowMenu key="trash" label={`Actions for ${r.name}`}>
              <RestoreButton courseId={courseId} folder={props.folder} items={[key]} label="Restore" className={rowMenuItem} />
            </RowMenu>
          ) : (
            <RowMenu key="listed" label={`Actions for ${r.name}`}>
              <Link href={`${base}/${r.savedId}`} className={rowMenuItem}>
                Open
              </Link>
              {r.draft && (
                <form action={markCheckedAction}>
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="id" value={r.savedId!} />
                  <input type="hidden" name="from" value="list" />
                  <input type="hidden" name="folder" value={props.folder} />
                  <button className={rowMenuItem}>Looks good</button>
                </form>
              )}
              {movable ? (
                <RowActions {...bulkOnly(props)} item={key} name={r.name} live={r.usedIn.filter((a) => a.published).map((a) => a.title)} />
              ) : null}
            </RowMenu>
          ))}
      </td>
    </tr>
  );
}
