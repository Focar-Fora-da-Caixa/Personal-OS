"use client";
import { useEffect, useRef } from "react";

// A completed stage can change the guide on the same URL. Bring its new
// heading into view without resetting the position during ordinary edits.
export function GuideArrival({ phase }: { phase: string }) {
  const previous = useRef(phase);
  useEffect(() => {
    if (previous.current === phase) return;
    previous.current = phase;
    window.scrollTo({ top: 0 });
    document.getElementById("guide-title")?.focus({ preventScroll: true });
  }, [phase]);
  return null;
}
