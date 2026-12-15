"use client";

import { FolderPlus } from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, type ReactNode } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Button, buttonStyles, inputStyles, rowMenuItem } from "@/components/ui";
import { createFolderAction, renameFolderAction, type FolderState } from "./actions";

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
