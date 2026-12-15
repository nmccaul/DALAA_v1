"use client";

import { Eye, EyeSlash } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import type { Tag } from "@/activities/tags";
import { useListSearch } from "@/components/list-search";
import { SubmitButton } from "@/components/submit-button";
import { Button, buttonStyles, inputStyles, rowMenuItem } from "@/components/ui";
import { TRASH_DAYS } from "@/activities/trash-days";
import {
  moveMaterialsAction,
  restoreMaterialsAction,
  seenByAction,
  tagMaterialsAction,
  trashMaterialsAction,
  type MoveMaterialsState,
} from "./actions";

/** Where Move… can put materials: the top level (`id` ""), then each folder, indented by `depth`. */
export type Destination = { id: string; name: string; depth: number };

/** What every bulk control needs: the course, the folder the teacher is in (for coming back), and the choices. */
export type BulkProps = {
  courseId: string;
  folder: string;
  destinations: Destination[];
  tags: Tag[];
  /** The tag ids each saved material has, by its row key ("students:<id>"). */
  tagsOn: Record<string, string[]>;
  setupHref: string;
};

const dialogStyles =
  "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40";

/** The rows' checkboxes (`data-material` holds the row key) and the ticked rows' keys. */
const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>("input[data-material]"));
const ticked = () => boxes().filter((b) => b.checked).map((b) => b.dataset.material!);
const tickAll = (on: boolean) => {
  for (const b of boxes()) b.checked = on;
  document.dispatchEvent(new Event("change"));
};

/** How many rows are ticked, of how many showing, kept up to date as boxes change (or rows come and go). */
function useTicked() {
  const [{ count, total }, setCount] = useState({ count: 0, total: 0 });
  useEffect(() => {
    const recount = () => {
      const all = boxes();
      const on = all.filter((t) => t.checked).length;
      setCount((was) => (was.count === on && was.total === all.length ? was : { count: on, total: all.length }));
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

/** A dialog over some materials: one row's (`item`), or the rows ticked when it opens. */
function useItemsDialog(item?: string): [RefObject<HTMLDialogElement | null>, string[], () => void] {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<string[]>([]);
  const open = () => {
    setItems(item ? [item] : ticked());
    dialog.current?.showModal();
  };
  return [dialog, items, open];
}

const Hidden = ({ name, values }: { name: string; values: readonly string[] }) =>
  values.map((v) => <input key={`${name}:${v}`} type="hidden" name={name} value={v} />);

function Dialog({ dialog, title, children }: { dialog: RefObject<HTMLDialogElement | null>; title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <dialog ref={dialog} aria-labelledby={titleId} className={dialogStyles}>
      <div className="flex flex-col gap-4 p-6">
        <h2 id={titleId} className="font-display text-xl font-semibold break-words">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

function Actions({ dialog, save, pending }: { dialog: RefObject<HTMLDialogElement | null>; save: string; pending: string }) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
        Cancel
      </Button>
      <SubmitButton pendingLabel={pending}>{save}</SubmitButton>
    </div>
  );
}

/** Move… (D-062): a list of folders. Closes, unticks and reloads the list once moved. */
function MoveDialog({ courseId, destinations, item, trigger, onMoved }: Pick<BulkProps, "courseId" | "destinations"> & { item?: string; trigger: (open: () => void) => ReactNode; onMoved?: (s: MoveMaterialsState) => void }) {
  const [dialog, items, open] = useItemsDialog(item);
  const router = useRouter();
  const [state, action] = useActionState(moveMaterialsAction, {});
  useEffect(() => {
    if (!state.at) return;
    dialog.current?.close();
    tickAll(false);
    onMoved?.(state);
    router.refresh();
    // Only a new move (`at`) closes the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.at]);
  return (
    <>
      {trigger(open)}
      <Dialog dialog={dialog} title="Move to a folder">
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="courseId" value={courseId} />
          <Hidden name="items" values={items} />
          <fieldset className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
            <legend className="sr-only">Folder</legend>
            {destinations.map((d) => (
              <label key={d.id || "top"} className="flex items-center gap-2" style={{ paddingLeft: `${d.depth * 1.25}rem` }}>
                <input type="radio" name="folderId" value={d.id} required />
                {d.name}
              </label>
            ))}
          </fieldset>
          {state.error && <p role="alert" className="text-danger">{state.error}</p>}
          <Actions dialog={dialog} save="Move" pending="Moving…" />
        </form>
      </Dialog>
    </>
  );
}

type TagState = "on" | "off" | "mixed";

/**
 * Tags… (D-062): each tag the teacher sees, ticked when every chosen material
 * has it and half-ticked when some do; a half-ticked one is left as it is
 * unless clicked. New tags go on all of them.
 */
function TagsDialog({ courseId, tags, tagsOn, setupHref, item, trigger }: Pick<BulkProps, "courseId" | "tags" | "tagsOn" | "setupHref"> & { item?: string; trigger: (open: () => void) => ReactNode }) {
  const [dialog, items, openItems] = useItemsDialog(item);
  const router = useRouter();
  const [state, action] = useActionState(tagMaterialsAction, {});
  const [marks, setMarks] = useState<Record<string, TagState>>({});
  const [added, setAdded] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const inputId = useId();
  useEffect(() => {
    if (!state.saved) return;
    dialog.current?.close();
    router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.saved]);
  const open = () => {
    const chosen = item ? [item] : ticked();
    setMarks(Object.fromEntries(tags.map((t) => {
      const have = chosen.filter((k) => tagsOn[k]?.includes(t.id)).length;
      return [t.id, have === 0 ? "off" : have === chosen.length ? "on" : "mixed"];
    })));
    setAdded([]);
    setTyped("");
    openItems();
  };
  const add = () => {
    const name = typed.trim().replace(/\s+/g, " ");
    const known = (n: string) => n.toLowerCase() === name.toLowerCase();
    if (name && !added.some(known) && !tags.some((t) => t.mine && known(t.name))) setAdded([...added, name]);
    setTyped("");
  };
  const ids = (want: TagState) => Object.keys(marks).filter((id) => marks[id] === want);
  return (
    <>
      {trigger(open)}
      <Dialog dialog={dialog} title={items.length === 1 ? "Tags" : `Tags for ${items.length} materials`}>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="courseId" value={courseId} />
          <Hidden name="items" values={items} />
          <Hidden name="add" values={ids("on")} />
          <Hidden name="remove" values={ids("off")} />
          <Hidden name="newTag" values={added} />
          {tags.length + added.length === 0 ? (
            <p className="text-muted">No tags yet. Type one below to add it.</p>
          ) : (
            <fieldset className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              <legend className="sr-only">Tags</legend>
              {tags.map((t) => (
                <label key={t.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={marks[t.id] === "on"}
                    ref={(box) => {
                      if (box) box.indeterminate = marks[t.id] === "mixed";
                    }}
                    onChange={() => setMarks({ ...marks, [t.id]: marks[t.id] === "on" ? "off" : "on" })}
                  />
                  {t.name}
                  {!t.mine && <span className="text-sm text-muted">· {t.owner}&apos;s</span>}
                </label>
              ))}
              {added.map((name) => (
                <label key={name} className="flex items-center gap-2">
                  <input type="checkbox" checked readOnly onClick={() => setAdded(added.filter((n) => n !== name))} />
                  {name} <span className="text-sm text-muted">· new</span>
                </label>
              ))}
            </fieldset>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="font-medium">
              New tag
            </label>
            <div className="flex gap-2">
              <input
                id={inputId}
                value={typed}
                maxLength={40}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  add();
                }}
                className={`${inputStyles} min-w-0 flex-1`}
              />
              <Button type="button" variant="secondary" onClick={add} disabled={!typed.trim()}>
                Add
              </Button>
            </div>
            <p className="text-sm text-muted">
              The same tags as on your activities. Others who teach this course see them if you{" "}
              <Link href={setupHref} className="text-accent-text underline">
                share them on Setup
              </Link>
              .
            </p>
          </div>
          {state.error && <p role="alert" className="text-danger">{state.error}</p>}
          <Actions dialog={dialog} save="Save" pending="Saving…" />
        </form>
      </Dialog>
    </>
  );
}

/** Sends Move to trash for these rows; the page comes back saying where they went. */
function useTrash(courseId: string, folder: string) {
  const [pending, start] = useTransition();
  const trash = (items: string[]) => {
    const form = new FormData();
    form.set("courseId", courseId);
    form.set("folder", folder);
    for (const i of items) form.append("items", i);
    start(() => trashMaterialsAction(form));
  };
  return [pending, trash] as const;
}

/** The bar above the table: how many rows are ticked, and Move…, Tags… and Move to trash for them. */
export function BulkBar(props: BulkProps) {
  const { count } = useTicked();
  const [said, setSaid] = useState("");
  const [trashing, trash] = useTrash(props.courseId, props.folder);
  const none = count === 0;
  return (
    <div className="flex min-h-[41px] flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-muted">{none ? "Tick materials to act on several." : `${count} selected`}</span>
      <MoveDialog
        {...props}
        onMoved={(s) => setSaid(`Moved ${s.moved} ${s.moved === 1 ? "material" : "materials"}.`)}
        trigger={(open) => (
          <button type="button" className={buttonStyles.secondary} disabled={none} onClick={open}>
            Move…
          </button>
        )}
      />
      <TagsDialog
        {...props}
        trigger={(open) => (
          <button type="button" className={buttonStyles.secondary} disabled={none} onClick={open}>
            Tags…
          </button>
        )}
      />
      <Button type="button" variant="secondary" disabled={none || trashing} onClick={() => trash(ticked())}>
        {trashing ? "Moving to trash…" : "Move to trash"}
      </Button>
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
      onChange={(e) => tickAll(e.target.checked)}
    />
  );
}

/** Move to…, Tags… and Move to trash on one material's ⋮ menu. A published activity's material says why it can't go (D-041). */
export function RowActions({ item, name, live, ...props }: BulkProps & { item: string; name: string; live: string[] }) {
  const [, trash] = useTrash(props.courseId, props.folder);
  const blocked = useRef<HTMLDialogElement>(null);
  return (
    <>
      <MoveDialog {...props} item={item} trigger={(open) => <button type="button" className={rowMenuItem} onClick={open}>Move to…</button>} />
      <TagsDialog {...props} item={item} trigger={(open) => <button type="button" className={rowMenuItem} onClick={open}>Tags…</button>} />
      <div className="my-1 border-t border-border" />
      <button type="button" className={rowMenuItem} onClick={() => (live.length > 0 ? blocked.current?.showModal() : trash([item]))}>
        Move to trash
      </button>
      {live.length > 0 && (
        <Dialog dialog={blocked} title={`"${name}" can't go to Trash`}>
          <p>
            It&apos;s in {live.map((t) => `"${t}"`).join(", ")}, which students can already open. Take it out of{" "}
            {live.length === 1 ? "that activity" : "those activities"} first (Edit, then Materials).
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={() => blocked.current?.close()} autoFocus>
              Close
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Restore on a row in Trash, or the notice's Undo. */
export function RestoreButton({ courseId, folder, items, label, className }: { courseId: string; folder: string; items: string[]; label: string; className: string }) {
  return (
    <form action={restoreMaterialsAction}>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="folder" value={folder} />
      <Hidden name="items" values={items} />
      <button className={className}>{label}</button>
    </form>
  );
}

/**
 * Just trashed (D-062, as for activities): where they went, Undo, and Show
 * trash, which ticks Filters › Status › Trash. `kept`: the names a published
 * activity uses, which stayed (D-041).
 */
export function TrashNotice({ courseId, folder, items, kept }: { courseId: string; folder: string; items: string[]; kept: string[] }) {
  const { chosen, choose } = useListSearch();
  const status = chosen.status ?? [];
  const n = items.length;
  return (
    <div role="status" className="flex flex-col gap-1 rounded-control bg-accent-soft px-4 py-3 text-accent-text">
      {n > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1">
            Moved {n === 1 ? "1 material" : `${n} materials`} to Trash. Find {n === 1 ? "it" : "them"} under Filters › Status › Trash for {TRASH_DAYS} days.
          </p>
          <RestoreButton courseId={courseId} folder={folder} items={items} label="Undo" className="font-bold underline underline-offset-2" />
          {!status.includes("trash") && (
            <button type="button" className="underline underline-offset-2" onClick={() => choose({ ...chosen, status: [...status, "trash"] })}>
              Show trash
            </button>
          )}
        </div>
      )}
      {kept.length > 0 && (
        <p>
          {kept.map((k) => `"${k}"`).join(", ")} stayed: {kept.length === 1 ? "an activity students can open uses it" : "activities students can open use them"}.
          Take {kept.length === 1 ? "it" : "them"} out of {kept.length === 1 ? "that activity" : "those activities"} first.
        </p>
      )}
    </div>
  );
}

/**
 * The Status column's switch (D-062): who sees a material. Hiding a reading
 * from students is one click (a PDF's pages would go, so that asks); showing
 * an AI-only note to students always asks first.
 */
export function SeenBySwitch({ courseId, item, name, activities }: { courseId: string; item: string; name: string; activities: string[] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(seenByAction, {});
  const [, start] = useTransition();
  const ask = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const students = item.startsWith("students:");
  useEffect(() => {
    if (state.at) router.refresh();
    if (state.confirm) ask.current?.showModal();
  }, [state, router]);
  const Icon = students ? Eye : EyeSlash;
  return (
    <form ref={formRef} action={action}>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="items" value={item} />
      <input type="hidden" name="to" value={students ? "ai" : "students"} />
      <button
        type={students ? "submit" : "button"}
        disabled={pending}
        onClick={students ? undefined : () => ask.current?.showModal()}
        title={students ? "Hide from students" : "Show to students"}
        aria-label={`${students ? "Students + AI" : "AI only"}: ${name}. ${students ? "Hide from students" : "Show to students"}`}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap hover:ring-2 hover:ring-accent ${
          students ? "bg-accent-soft text-accent-text" : "bg-warn-soft text-warn-text"
        }`}
      >
        <Icon size={14} weight="bold" aria-hidden />
        {students ? "Students + AI" : "AI only"}
      </button>
      {state.error && <p role="alert" className="mt-1 text-xs text-danger">{state.error}</p>}
      <Dialog dialog={ask} title={students ? `Hide "${name}" from students?` : `Show "${name}" to students?`}>
        <p>
          {students
            ? state.confirm
            : activities.length > 0
              ? `Students will be able to read it in ${activities.map((t) => `"${t}"`).join(", ")}.`
              : "Students will be able to read it in any activity that uses it."}
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => ask.current?.close()} autoFocus>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              const form = new FormData(formRef.current!);
              form.set("confirmed", "1");
              ask.current?.close();
              start(() => action(form));
            }}
          >
            {students ? "Hide from students" : "Show to students"}
          </Button>
        </div>
      </Dialog>
    </form>
  );
}
