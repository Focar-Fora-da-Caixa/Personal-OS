"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Dialog } from "@/components/ui/dialog";

import { useCallback, useEffect, useId, useRef } from "react";
import { Brand } from "@/components/layout/brand";
import { NicknameForm } from "./forms";

export function NicknamePrompt({ nickname, version, userId }: { nickname: string | null; version: number; userId: string }) {
  const dialog = useRef<HTMLDialogElement>(null), title = useId();
  const storageKey = `personal-os:nickname-later:${userId}`;
  const close = useCallback(() => dialog.current?.close(), []);
  useEffect(() => {
    if (nickname) { dialog.current?.close(); return; }
    let deferred = false;
    try { deferred = sessionStorage.getItem(storageKey) === "1"; } catch { /* Storage may be disabled. Saving still works. */ }
    if (!deferred && !dialog.current?.open) dialog.current?.showModal();
  }, [nickname, storageKey]);
  if (nickname) return null;
  return <Dialog size="compact" ref={dialog} className="nickname-dialog" aria-labelledby={title} onClose={() => { try { sessionStorage.setItem(storageKey, "1"); } catch { /* Optional dismissal memory. */ } }}>
    <Brand /><h2 id={title}>Como podemos te chamar?</h2><NicknameForm nickname={nickname} version={version} onSaved={close} /><ActionButton type="button" className="nickname-later" onClick={close}>Agora não</ActionButton>
  </Dialog>;
}
