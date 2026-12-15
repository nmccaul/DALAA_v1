"use client";

import { FolderPlus } from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Button, buttonStyles, inputStyles, rowMenuItem } from "@/components/ui";
import { createFolderAction, moveMaterialsAction, renameFolderAction, type FolderState, type MoveMaterialsState } from "./actions";

/** The form the ticked rows' checkboxes belong to (their `form` attribute). */
export const BULK_FORM = "bulk-materials";

/** Where Move… can put materials: the top level (`id` ""), then each folder, indented by `depth`. */
export type Destination = { id: string; name: string; depth: number };

const dialogStyles =
  "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40";

/** A dialog asking for a folder name: New folder, or Rename…. Closes and reloads the list once saved. */
function NameDialog({
  trigger,
  triggerClass,
  title,
  action,
  fields,
  name = "",
  save,
}: {
  trigger: ReactNode;
  triggerClass: string;
  title: string;
  action: (state: FolderState, form: FormData) => Promise<FolderState>;
  fields: Record<string, string>;
  name?: string;
  save: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [state, formAction] = useActionState(action, {});
  useEffect(() => {
    if (!state.done) return;
    dialog.current?.close();
    router.refresh();
  }, [state.done, router]);
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => dialog.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className={dialogStyles}>
        {/* A new key per save, so the box starts from `name` again. */}
        <form key={state.done ?? 0} action={formAction} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold break-words">
            {title}
          </h2>
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <label className="flex flex-col gap-1.5">
            <span className="font-medium">Folder name</span>
            <input name="name" defaultValue={state.name ?? name} required maxLength={80} autoComplete="off" className={inputStyles} />
          </label>
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving…">{save}</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** "+ Folder", inside the folder the teacher is in. `id` is the new folder's, made fresh on each render. */
export function NewFolder({ courseId, parentId, id }: { courseId: string; parentId: string | null; id: string }) {
  return (
    <NameDialog
      title="New folder"
      action={createFolderAction}
      fields={{ courseId, parentId: parentId ?? "", id }}
      save="Create"
      triggerClass={buttonStyles.secondary}
      trigger={
        <>
          <FolderPlus size={18} aria-hidden /> Folder
        </>
      }
    />
  );
}

/** Rename… on a folder's ⋮ menu. */
export function RenameFolder({ courseId, folderId, name }: { courseId: string; folderId: string; name: string }) {
  return (
    <NameDialog
      title={`Rename "${name}"`}
      action={renameFolderAction}
      fields={{ courseId, id: folderId }}
      name={name}
      save="Rename"
      triggerClass={rowMenuItem}
      trigger="Rename…"
    />
  );
}

/** The checkboxes in rows that belong to the bulk form. */
const ticks = () => Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="items"][form="${BULK_FORM}"]`));

/**
 * Move… (D-062): a dialog of destinations. With `item`, it moves that one
 * row (its ⋮ menu); without, the ticked rows, whose checkboxes belong to
 * its form, and it unticks them once they've moved.
 */
function MoveDialog({
  courseId,
  destinations,
  item,
  trigger,
  triggerClass,
  disabled = false,
  onMoved,
}: {
  courseId: string;
  destinations: Destination[];
  item?: string;
  trigger: ReactNode;
  triggerClass: string;
  disabled?: boolean;
  onMoved?: (state: MoveMaterialsState) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [state, action] = useActionState(moveMaterialsAction, {});
  useEffect(() => {
    if (!state.at) return;
    dialog.current?.close();
    onMoved?.(state);
    router.refresh();
    // Only a new move (`at`) closes the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.at]);
  return (
    <>
      <button type="button" className={triggerClass} disabled={disabled} onClick={() => dialog.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className={dialogStyles}>
        <form id={item ? undefined : BULK_FORM} action={action} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold">
            Move to a folder
          </h2>
          <input type="hidden" name="courseId" value={courseId} />
          {item && <input type="hidden" name="items" value={item} />}
          <fieldset className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
            <legend className="sr-only">Folder</legend>
            {destinations.map((d) => (
              <label key={d.id || "top"} className="flex items-center gap-2" style={{ paddingLeft: `${d.depth * 1.25}rem` }}>
                <input type="radio" name="folderId" value={d.id} required />
                {d.name}
              </label>
            ))}
          </fieldset>
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Moving…">Move</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Move to… on one material's ⋮ menu. */
export function MoveOne({ courseId, destinations, item }: { courseId: string; destinations: Destination[]; item: string }) {
  return (
    <MoveDialog
      courseId={courseId}
      destinations={destinations}
      item={item}
      triggerClass={rowMenuItem}
      trigger="Move to…"
    />
  );
}

/** How many rows are ticked, of how many showing, kept up to date as boxes change (or rows come and go). */
function useTicked() {
  const [{ count, total }, setCount] = useState({ count: 0, total: 0 });
  useEffect(() => {
    const recount = () => {
      const all = ticks();
      const ticked = all.filter((t) => t.checked).length;
      setCount((was) => (was.count === ticked && was.total === all.length ? was : { count: ticked, total: all.length }));
    };
    document.addEventListener("change", recount);
    const observer = new MutationObserver(recount);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("change", recount);
      observer.disconnect();
    };
  }, []);
  return { count, total };
}

/** The bar above the table: how many rows are ticked, and Move… for them. */
export function BulkBar({ courseId, destinations }: { courseId: string; destinations: Destination[] }) {
  const { count } = useTicked();
  const [said, setSaid] = useState("");
  return (
    <div className="flex min-h-[41px] flex-wrap items-center gap-3">
      <span className="text-sm text-muted">{count === 0 ? "Tick materials to move them." : `${count} selected`}</span>
      <MoveDialog
        courseId={courseId}
        destinations={destinations}
        onMoved={(state) => {
          for (const t of ticks()) t.checked = false;
          document.dispatchEvent(new Event("change"));
          setSaid(`Moved ${state.moved} ${state.moved === 1 ? "material" : "materials"}.`);
        }}
        triggerClass={buttonStyles.secondary}
        disabled={count === 0}
        trigger="Move…"
      />
      <span role="status" className="text-sm text-accent-text">
        {said}
      </span>
    </div>
  );
}

/** The header's box: ticks or unticks every row showing. */
export function SelectAll() {
  const { count, total } = useTicked();
  return (
    <input
      type="checkbox"
      aria-label="Select all materials showing"
      disabled={total === 0}
      checked={total > 0 && count === total}
      onChange={(e) => {
        for (const t of ticks()) t.checked = e.target.checked;
        document.dispatchEvent(new Event("change"));
      }}
    />
  );
}

/**
 * "Search only in [folder]" beside Filters (D-062): ticked, search and
 * filters look in this folder and the folders inside it; unticked,
 * everywhere. Kept in the address (`within=1`), so the server lists the
 * matches from the right place.
 */
export function SearchOnlyIn({ name, checked }: { name: string; checked: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        defaultChecked={checked}
        onChange={(e) => {
          const params = new URLSearchParams(window.location.search);
          if (e.target.checked) params.set("within", "1");
          else params.delete("within");
          router.replace(`${pathname}?${params}`, { scroll: false });
        }}
      />
      Search only in {name}
    </label>
  );
}
