import { useState } from "react";
import { Folder, MoreHorizontal, Globe } from "lucide-react";
import { ActionButton } from "../../../src/components/ui/action-button";
import { NativeActionLink } from "../../../src/components/ui/native-action-link";
import { safeBookmarkUrl } from "../../../src/features/browser-extension/contracts";
import { editableBookmark, type Bookmark } from "./bookmarks";
export function BookmarkCard({ node, openFolder, edit }: { node: Bookmark; openFolder: (id: string) => void; edit: (node: Bookmark) => void }) {
  const [failed, setFailed] = useState(false), url = node.url ? safeBookmarkUrl(node.url) : null;
  const favicon = new URL(chrome.runtime.getURL("/_favicon/")); favicon.searchParams.set("pageUrl", url ?? ""); favicon.searchParams.set("size", "64");
  const content = <><span className="bookmark-icon">{!node.url ? <Folder size={30} aria-hidden="true" /> : url && !failed ? <img src={favicon.href} alt="" width={32} height={32} onError={() => setFailed(true)} /> : <Globe size={28} aria-hidden="true" />}</span><span className="bookmark-title">{node.title || (url ? new URL(url).hostname : "Sem título")}</span></>;
  return <li className="bookmark-card">{!node.url ? <ActionButton className="bookmark-target" onClick={() => openFolder(node.id)}>{content}</ActionButton> : url ? <NativeActionLink indicator={false} className="bookmark-target" title={`${node.title} · ${url}`} href={url}>{content}</NativeActionLink> : <div className="bookmark-target bookmark-unavailable" title="Abra este tipo de favorito pelo gerenciador do Chrome">{content}<small>Abra pelo Chrome</small></div>}{editableBookmark(node) && <ActionButton className="bookmark-edit" variant="subtle" aria-label={`Editar ${node.title || "favorito"}`} onClick={() => edit(node)}><MoreHorizontal size={18} aria-hidden="true" /></ActionButton>}</li>;
}
