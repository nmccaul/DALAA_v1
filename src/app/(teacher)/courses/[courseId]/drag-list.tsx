"use client";

import { DotsSixVertical } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { dropActivityAction } from "./actions";

/*
 * Dragging rows of the Activities list, like Canvas Assignments (D-061). A
 * row's handle drags it; each group is a drop area. What a drag carries is in
 * its types, which a group can read while the row is over it: whether it's
 * in Canvas, and which group it came from. Canvas keeps the order of what's
 * in Canvas, so only those rows have a place to drop at (and the arrow keys);
 * one not in Canvas only changes group.
 */

const ACTIVITY = "application/x-dalaa-activity";
const IN_CANVAS = "application/x-dalaa-in-canvas";
const fromGroup = (key: string) => `application/x-dalaa-from-${key}`;

const STATUS = "dalaa:move-status";
const announce = (text: string, error = false) => window.dispatchEvent(new CustomEvent(STATUS, { detail: { text, error } }));

/** The handle to focus again after an arrow-key move redraws the list. */
let refocus: string | null = null;

async function place(courseId: string, id: string, title: string, groupId: string | null, before: string | null) {
  announce(`Moving “${title}”…`);
  const error = await dropActivityAction(courseId, id, groupId, before);
  announce(error ?? `Moved “${title}”.`, Boolean(error));
}

/** The rows of a list that Canvas orders: the ones a dragged row can be dropped above. */
const ordered = (root: Element | null | undefined) => [...(root?.querySelectorAll<HTMLElement>("li[data-in-canvas]") ?? [])];

/**
 * A row's drag handle. `inCanvas`: its Canvas assignment is in this group, so
 * the up and down arrow keys move it within the group too.
 */
export function DragHandle({
  courseId,
  activityId,
  title,
  inCanvas,
  groupKey,
  groupId,
}: {
  courseId: string;
  activityId: string;
  title: string;
  inCanvas: boolean;
  groupKey: string;
  groupId: string | null;
}) {
  const handle = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (refocus !== activityId) return;
    refocus = null;
    handle.current?.focus();
  });
  const row = () => handle.current?.closest<HTMLElement>("li[data-activity]") ?? null;

  const onDragStart = (e: DragEvent) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(ACTIVITY, JSON.stringify({ id: activityId, title }));
    e.dataTransfer.setData(fromGroup(groupKey), "1");
    if (inCanvas) e.dataTransfer.setData(IN_CANVAS, "1");
    const li = row();
    if (li) e.dataTransfer.setDragImage(li, 24, 24);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!inCanvas || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const li = row();
    const rows = ordered(li?.parentElement);
    const i = li ? rows.indexOf(li) : -1;
    if (i < 0 || (e.key === "ArrowUp" ? i === 0 : i === rows.length - 1)) return;
    const before = e.key === "ArrowUp" ? rows[i - 1] : rows[i + 2];
    refocus = activityId;
    void place(courseId, activityId, title, groupId, before?.dataset.activity ?? null);
  };

  return (
    <span
      ref={handle}
      role="button"
      tabIndex={0}
      draggable
      onDragStart={onDragStart}
      onKeyDown={onKeyDown}
      aria-label={inCanvas ? `Move ${title}: drag it, or use the up and down arrow keys` : `Move ${title}: drag it to a group`}
      title="Drag to move"
      className="-ml-2 flex shrink-0 cursor-grab items-center self-stretch rounded-control px-1 text-muted hover:bg-border hover:text-text active:cursor-grabbing"
    >
      <DotsSixVertical size={18} weight="bold" aria-hidden />
    </span>
  );
}

/**
 * A group of the list as a drop area. `groupId`: its Canvas group, null for
 * "Not in Canvas yet" (`outOfCanvas`). Something in Canvas can't be dropped
 * there; the group says why while it's held over it.
 */
export function DropGroup({
  courseId,
  groupKey,
  groupId,
  outOfCanvas,
  staysInCanvas,
  children,
}: {
  courseId: string;
  groupKey: string;
  groupId: string | null;
  outOfCanvas: boolean;
  staysInCanvas: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<"ok" | "refused" | null>(null);
  const unmark = () => box.current?.querySelectorAll("[data-drop]").forEach((el) => el.removeAttribute("data-drop"));
  useEffect(() => {
    const ended = () => {
      setOver(null);
      box.current?.querySelectorAll("[data-drop]").forEach((el) => el.removeAttribute("data-drop"));
    };
    document.addEventListener("dragend", ended);
    return () => document.removeEventListener("dragend", ended);
  }, []);

  /** The row the pointer is above the middle of, or null: the end of the group. */
  const beforeRow = (e: DragEvent) =>
    ordered(box.current).find((r) => {
      const b = r.getBoundingClientRect();
      return e.clientY < b.top + b.height / 2;
    }) ?? null;

  const onDragOver = (e: DragEvent) => {
    const types = e.dataTransfer.types;
    if (!types.includes(ACTIVITY)) return;
    const inCanvas = types.includes(IN_CANVAS);
    if (outOfCanvas && inCanvas) {
      setOver("refused");
      return;
    }
    // One not in Canvas has no place within its own group.
    if (!inCanvas && types.includes(fromGroup(groupKey))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    unmark();
    if (inCanvas) {
      const before = beforeRow(e);
      const last = ordered(box.current).at(-1);
      if (before) before.dataset.drop = "before";
      else if (last) last.dataset.drop = "after";
    }
    setOver("ok");
  };
  const onDragLeave = (e: DragEvent) => {
    if (box.current?.contains(e.relatedTarget as Node | null)) return;
    unmark();
    setOver(null);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const { id, title } = JSON.parse(e.dataTransfer.getData(ACTIVITY)) as { id: string; title: string };
    const before = e.dataTransfer.types.includes(IN_CANVAS) ? (beforeRow(e)?.dataset.activity ?? null) : null;
    unmark();
    setOver(null);
    if (before === id) return;
    void place(courseId, id, title, groupId, before);
  };

  return (
    <div
      ref={box}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      data-over={over ?? undefined}
      className="relative data-[over=ok]:ring-2 data-[over=ok]:ring-accent"
    >
      {children}
      {over === "refused" && (
        <p className="absolute inset-x-0 top-0 bg-danger px-4 py-2.5 text-sm font-bold text-white">
          Can&apos;t move here. {staysInCanvas}
        </p>
      )}
    </div>
  );
}

/** What a drop or an arrow-key move did: read out as it happens, and a problem shown until dismissed. */
export function MoveStatus() {
  const [said, setSaid] = useState<{ text: string; error: boolean } | null>(null);
  useEffect(() => {
    const heard = (e: Event) => setSaid((e as CustomEvent<{ text: string; error: boolean }>).detail);
    window.addEventListener(STATUS, heard);
    return () => window.removeEventListener(STATUS, heard);
  }, []);
  return (
    <>
      <p role="status" className="sr-only">
        {said && !said.error ? said.text : ""}
      </p>
      {said?.error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-xl items-start gap-3 rounded-panel border border-border bg-surface px-4 py-3 shadow-xl"
        >
          <p className="flex-1 text-danger">{said.text}</p>
          <Button type="button" variant="secondary" className="text-sm" onClick={() => setSaid(null)}>
            Dismiss
          </Button>
        </div>
      )}
    </>
  );
}
