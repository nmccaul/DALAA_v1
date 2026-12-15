"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import type { Tag } from "@/activities/tags";
import { SubmitButton } from "@/components/submit-button";
import { Button, inputStyles, rowMenuItem } from "@/components/ui";
import { tagActivityAction, type TagState } from "./actions";

/**
 * Tags… on a row's ⋮ menu (D-061): tick the tags it has, or type a new one.
 * `tags`: every tag the teacher sees in this course, theirs and those shared
 * with them; `on`: the ones this activity has.
 */
export function TagActivity({
  activityId,
  courseId,
  title,
  tags,
  on,
  setupHref,
}: {
  activityId: string;
  courseId: string;
  title: string;
  tags: Tag[];
  on: string[];
  setupHref: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, action] = useActionState<TagState, FormData>(tagActivityAction, {});
  const [typed, setTyped] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  useEffect(() => {
    if (state.saved) dialog.current?.close();
  }, [state.saved]);

  const add = () => {
    const name = typed.trim().replace(/\s+/g, " ");
    const known = (n: string) => n.toLowerCase() === name.toLowerCase();
    if (name && !added.some(known) && !tags.some((t) => t.mine && known(t.name))) setAdded([...added, name]);
    setTyped("");
  };
  const open = () => {
    setAdded([]);
    setTyped("");
    dialog.current?.showModal();
  };

  return (
    <>
      <button type="button" className={rowMenuItem} onClick={open}>
        Tags…
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
      >
        <form action={action} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold break-words">
            Tags for &ldquo;{title}&rdquo;
          </h2>
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="courseId" value={courseId} />
          {tags.length + added.length === 0 ? (
            <p className="text-muted">No tags yet. Type one below to add it.</p>
          ) : (
            <fieldset className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              <legend className="sr-only">Tags</legend>
              {tags.map((t) => (
                <label key={t.id} className="flex items-center gap-2">
                  <input type="checkbox" name="tagId" value={t.id} defaultChecked={on.includes(t.id)} />
                  {t.name}
                  {!t.mine && <span className="text-sm text-muted">· {t.owner}&apos;s</span>}
                </label>
              ))}
              {added.map((name) => (
                <label key={name} className="flex items-center gap-2">
                  <input type="checkbox" name="newTag" value={name} defaultChecked />
                  {name} <span className="text-sm text-muted">· new</span>
                </label>
              ))}
            </fieldset>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor={`${titleId}-new`} className="font-medium">
              New tag
            </label>
            <div className="flex gap-2">
              <input
                id={`${titleId}-new`}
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
              Your tags are yours in all your courses. Others who teach this course see them if you{" "}
              <Link href={setupHref} className="text-accent-text underline">
                share them on Setup
              </Link>
              .
            </p>
          </div>
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
