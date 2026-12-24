import { ReactNode, useId } from 'react';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Tooltip sin dependencias, en reemplazo del de Material Tailwind.
 *
 * Muestra el contenido sobre el disparador en hover o al recibir foco, y lo publica con
 * `role="tooltip"` + `aria-describedby` para que un lector de pantalla lo anuncie.
 */
export const Tooltip = ({ content, children, className = '' }: TooltipProps) => {
  const id = useId();

  return (
    <span
      className={`group relative inline-flex ${className}`}
      tabIndex={0}
      aria-describedby={id}
    >
      {children}
      <span
        id={id}
        role="tooltip"
        className="invisible absolute left-1/2 top-full z-50 w-56 -translate-x-1/2 translate-y-1 rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
      >
        {content}
      </span>
    </span>
  );
};

export default Tooltip;
