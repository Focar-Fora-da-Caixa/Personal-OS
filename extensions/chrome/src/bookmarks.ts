export type Bookmark = chrome.bookmarks.BookmarkTreeNode;
export function findBookmark(nodes: Bookmark[], id: string): Bookmark | undefined {
  for (const node of nodes) { if (node.id === id) return node; const found = findBookmark(node.children ?? [], id); if (found) return found; }
}
export function flattenBookmarks(nodes: Bookmark[]): Bookmark[] { return nodes.flatMap(node => [node, ...flattenBookmarks(node.children ?? [])]); }
export function searchBookmarks(nodes: Bookmark[], query: string) {
  const text = query.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();
  return flattenBookmarks(nodes).filter(node => node.url && `${node.title} ${node.url}`.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().includes(text));
}
export function bookmarkTrail(nodes: Bookmark[], id: string): Bookmark[] {
  const node = findBookmark(nodes, id); if (!node) return [];
  return [...(node.parentId ? bookmarkTrail(nodes, node.parentId) : []), node];
}
export function editableBookmark(node: Bookmark) { return !!node.parentId && node.parentId !== "0" && !node.unmodifiable && !node.folderType; }
