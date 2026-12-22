import { Field, Checkbox } from "@/components/ui/form-controls";
export function WeekdayChoices({ selected = [], onChange }: { selected?: number[]; onChange?: (days: number[]) => void }) {
  return <fieldset className="weekday-field"><legend>Dias específicos da semana</legend><div>{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day, index) => <Field layout="choice" key={day}><Checkbox name="weekdays" value={index} checked={onChange ? selected.includes(index) : undefined} defaultChecked={onChange ? undefined : selected.includes(index)} onChange={() => onChange?.(selected.includes(index) ? selected.filter(day => day !== index) : [...selected, index])} />{day}</Field>)}</div></fieldset>;
}
