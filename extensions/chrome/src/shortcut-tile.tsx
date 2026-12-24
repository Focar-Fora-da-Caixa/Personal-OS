import { useState } from "react";
import { Folder, MoreHorizontal, Globe } from "lucide-react";
import { ActionButton } from "../../../src/components/ui/action-button";
import { NativeActionLink } from "../../../src/components/ui/native-action-link";
import { safeBookmarkUrl } from "../../../src/features/browser-extension/contracts";
/** Presentation shared by Pepu shortcuts and native Chrome bookmarks. */
export function ShortcutTile({ title, url: rawUrl, openFolder, edit }: { title: string; url?: string; openFolder?: () => void; edit?: () => void }) {
  const [failed, setFailed] = useState(false), url = rawUrl ? safeBookmarkUrl(rawUrl) : null;
  const favicon = new URL(chrome.runtime.getURL("/_favicon/")); favicon.searchParams.set("pageUrl", url ?? ""); favicon.searchParams.set("size", "64");
  const content = <><span className="bookmark-icon">{!rawUrl ? <Folder size={30} aria-hidden="true" /> : url && !failed ? <img src={favicon.href} alt="" width={32} height={32} onError={() => setFailed(true)} /> : <Globe size={28} aria-hidden="true" />}</span><span className="bookmark-title">{title || (url ? new URL(url).hostname : "Sem título")}</span></>;
  return <li className="bookmark-card">{!rawUrl ? <ActionButton className="bookmark-target" onClick={openFolder}>{content}</ActionButton> : url ? <NativeActionLink indicator={false} className="bookmark-target" title={`${title} · ${url}`} href={url}>{content}</NativeActionLink> : <div className="bookmark-target bookmark-unavailable" title="Abra este tipo de favorito pelo gerenciador do Chrome">{content}<small>Abra pelo Chrome</small></div>}{edit && <ActionButton className="bookmark-edit" variant="subtle" aria-label={`Editar ${title || "atalho"}`} onClick={edit}><MoreHorizontal size={18} aria-hidden="true" /></ActionButton>}</li>;
}
