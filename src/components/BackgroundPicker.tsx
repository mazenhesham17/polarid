import { BACKGROUNDS } from '../lib/dimensions';

type Props = { value: string; onChange: (color: string) => void };

export function BackgroundPicker({ value, onChange }: Props) {
  return (
    <fieldset className="backgrounds">
      <legend>Background</legend>
      {BACKGROUNDS.map(({ name, color }) => (
        <label key={color}>
          <input
            type="radio"
            name="background"
            checked={color === value}
            onChange={() => onChange(color)}
          />
          <span className="swatch" style={{ background: color }} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
