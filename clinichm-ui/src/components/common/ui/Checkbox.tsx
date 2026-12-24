interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange?: () => void;
  disabled?: boolean;
  className?: string;
}

/** Checkbox con etiqueta, equivalente al de Material Tailwind que usaba la tarjeta de turno. */
export const Checkbox = ({
  label,
  checked,
  onChange,
  disabled = false,
  className = '',
}: CheckboxProps) => (
  <label
    className={`inline-flex select-none items-center gap-2 text-sm text-slate-700 ${
      disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
    } ${className}`}
  >
    <input
      type="checkbox"
      className="h-4 w-4 accent-emerald-700"
      checked={checked}
      disabled={disabled}
      onChange={() => onChange?.()}
    />
    {label}
  </label>
);

export default Checkbox;
