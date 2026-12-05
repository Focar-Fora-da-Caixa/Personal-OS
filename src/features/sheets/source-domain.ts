export type SourceCell = { text: string; background?: string; foreground?: string; bold: boolean; error: boolean; date?: string };
export type SourceRow = { index: number; cells: SourceCell[]; hidden: boolean };
export type SourceGroup = { id: string; start: number; end: number; collapsed: boolean };
export type SourceView = { title: string; tabTitle: string; range: string; fetchedAt: string; rows: SourceRow[]; groups: SourceGroup[]; columnCount: number; clipped: boolean; hasErrors: boolean };
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
export function sourceSummary(view: SourceView, column: number) {
  if (column <= 0 || column >= view.columnCount) return null;
  const labels = ["entradas","saidas","restante"];
  const matches = labels.map(label => view.rows.slice(1).filter(r=>normalize(r.cells[0]?.text ?? "")===label));
  if (matches.some(rows=>rows.length!==1 || rows[0].hidden)) return null;
  return matches.map((rows,index)=>({label:labels[index],cell:rows[0].cells[column]}));
}
export function initiallyVisibleColumn(view: SourceView, month: string) { const index = view.rows[0]?.cells.findIndex((c,i)=>i>0 && c.date?.startsWith(month)); return index !== undefined && index > 0 ? index : 1; }
export function rowIsHidden(row: SourceRow, groups: SourceGroup[], folded: string[], showHidden: boolean) {
  if (showHidden) return false;
  const inGroup = (g: SourceGroup) => row.index-1>=g.start && row.index-1<g.end;
  const hiddenOriginallyByGroup = groups.some(g=>g.collapsed&&inGroup(g));
  return groups.some(g=>folded.includes(g.id)&&inGroup(g)) || (row.hidden&&!hiddenOriginallyByGroup);
}
