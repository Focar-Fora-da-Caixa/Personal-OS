import { LinkEditor } from "./link-editor";
import { flattenBookmarks, type Bookmark } from "./bookmarks";
export type EditorState = { node?: Bookmark; folder: boolean; parentId: string };
export function BookmarkEditor({ state, tree, close }: { state: EditorState; tree: Bookmark[]; close: () => void }) {
  const folders = flattenBookmarks(tree).filter(node => !node.url && node.id !== "0" && !node.unmodifiable).map(node => ({ id: node.id, name: node.title || "Favoritos" }));
  return <LinkEditor nameLimit={200} title={`${state.node ? "Editar" : state.folder ? "Nova" : "Novo"} ${state.folder ? "pasta" : "favorito"}`} folder={state.folder} initial={{ title: state.node?.title ?? "", url: state.node?.url, folderId: state.parentId }} folders={!state.node ? folders : undefined} close={close}
    save={async values => { try { const data = { title: values.title, ...(values.url ? { url: values.url } : {}) }; if (state.node) await chrome.bookmarks.update(state.node.id, data); else await chrome.bookmarks.create({ parentId: values.folderId, ...data }); } catch { throw new Error("Não foi possível salvar. Confira se a pasta ainda existe."); } }}
    removal={state.node ? { title: "Remover do Chrome?", description: state.folder ? "A pasta e todos os favoritos dentro dela serão removidos, inclusive nos dispositivos sincronizados pelo Chrome." : "Este favorito será removido do Chrome e dos dispositivos sincronizados.", run: async () => { try { if (state.folder) await chrome.bookmarks.removeTree(state.node!.id); else await chrome.bookmarks.remove(state.node!.id); } catch { throw new Error("Não foi possível remover este item."); } } } : undefined} />;
}
