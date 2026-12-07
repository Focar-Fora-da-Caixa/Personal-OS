"use client";
import { useSyncExternalStore } from "react";
import { greeting } from "../domain";

function subscribe(update: () => void) {
  const timer = window.setInterval(update, 60000);
  const visible = () => { if (document.visibilityState === "visible") update(); };
  document.addEventListener("visibilitychange", visible);
  return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
}
export function Greeting({ nickname, timezone, initial }: { nickname: string | null; timezone: string; initial: string }) {
  const text = useSyncExternalStore(subscribe, () => greeting(nickname, timezone), () => initial);
  return <h1 className="home-greeting">{text}</h1>;
}
