"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Refreshes the page's server data once, keeping what's typed and open (CanvasLayoutCheck). */
export function RefreshPage() {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return null;
}
