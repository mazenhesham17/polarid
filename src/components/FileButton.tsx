import type { ChangeEvent } from 'react';

type Props = {
  label: string;
  multiple?: boolean;
  primary?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
};

export function FileButton({ label, multiple, primary, disabled, onFiles }: Props) {
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // so that picking the same files again still counts
    if (files.length > 0) onFiles(files);
  };
  return (
    <label className={primary ? 'button primary' : 'button'}>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={disabled}
        onChange={pick}
      />
      {label}
    </label>
  );
}
