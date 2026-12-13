import { ReactNode } from 'react';

interface CardProps {
  className?: string;
  children: ReactNode;
}

/** Contenedor del listado: el borde y la sombra que antes aportaba Material Tailwind. */
export const Card = ({ className = '', children }: CardProps) => (
  <div className={`rounded-lg border border-slate-200 bg-white shadow-sm ${className}`}>
    {children}
  </div>
);

export default Card;
