export function WeekdayChoices({ selected = [] }: { selected?: number[] }) {
  return <fieldset className="weekday-field"><legend>Dias específicos da semana</legend><div>{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day, index) => <label key={day}><input type="checkbox" name="weekdays" value={index} defaultChecked={selected.includes(index)} />{day}</label>)}</div></fieldset>;
}
