import { ReactNode } from 'react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
}

const EmptyState = ({
  title = 'No hay datos para mostrar',
  description,
  action,
}: EmptyStateProps) => (
  <div
    role="status"
    className="w-full p-8 rounded-lg border border-[var(--Neutral-7A7979,#7A7979)] bg-[var(--Neutral-FBFBFB,#FBFBFB)] flex flex-col items-center justify-center gap-3 text-center"
  >
    <p className="text-[#111111] text-xl font-medium font-['Poppins']">{title}</p>
    {description && (
      <p className="text-[#3B3B3B] text-base font-normal font-['Poppins']">{description}</p>
    )}
    {action}
  </div>
);

export default EmptyState;
