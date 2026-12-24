import { ShortcutTile } from "./shortcut-tile";
import { editableBookmark, type Bookmark } from "./bookmarks";
export function BookmarkCard({ node, openFolder, edit }: { node: Bookmark; openFolder: (id: string) => void; edit: (node: Bookmark) => void }) {
  return <ShortcutTile key={node.url ?? node.id} title={node.title} url={node.url} openFolder={() => openFolder(node.id)} edit={editableBookmark(node) ? () => edit(node) : undefined} />;
}
