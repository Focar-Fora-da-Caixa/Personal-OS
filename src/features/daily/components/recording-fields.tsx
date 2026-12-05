"use client";
import { useState } from "react";
import type { HabitFrequency } from "../habit-period";
import type { HabitRecordingMode } from "../habit-recording";

export function HabitRecordingFields({ frequency, mode = "check", target = "1", unit = "vez", editing = false }: { frequency: HabitFrequency; mode?: HabitRecordingMode; target?: string; unit?: string; editing?: boolean }) {
  const [selected, setSelected] = useState(mode);
  const period = frequency === "weekly" ? "semana" : frequency === "monthly" ? "mês" : "dia";
  const grouped = frequency === "weekly" || frequency === "monthly";
  return <><label>Como registrar<select aria-label="Como registrar" name="recordingMode" value={selected} onChange={event => setSelected(event.target.value as HabitRecordingMode)}><option value="check">Check</option><option value="count">Contagem</option></select></label>
    {selected === "count" ? <div className="field-pair"><label>{editing ? "Nova meta" : "Meta"} por {period}<input name="target" defaultValue={String(Number(target))} inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,6})?" /></label><label>{editing ? "Nova unidade" : "Unidade"}<input name="unit" defaultValue={unit} required maxLength={40} placeholder="minutos, copos, páginas…" /></label></div>
      : <><input type="hidden" name="unit" value="vez" />{grouped ? <label>Dias por {period}<input type="number" name="target" min={1} max={frequency === "weekly" ? 7 : 31} required defaultValue={Math.max(1, Math.min(frequency === "weekly" ? 7 : 31, Math.round(Number(target))))} /></label> : <input type="hidden" name="target" value="1" />}</>}
  </>;
}
