import { ReactNode } from 'react';

export type TypographyVariant = 'small' | 'paragraph' | 'h6';
export type TypographyColor = 'black' | 'blue-gray' | 'white';

interface TypographyProps {
  variant?: TypographyVariant;
  color?: TypographyColor;
  className?: string;
  children: ReactNode;
}

const variantClass: Record<TypographyVariant, string> = {
  small: 'text-sm',
  paragraph: 'text-base',
  h6: 'text-base font-semibold',
};

const colorClass: Record<TypographyColor, string> = {
  black: 'text-slate-900',
  'blue-gray': 'text-slate-600',
  white: 'text-white',
};

/** Tipografía del listado, con las variantes que usaban los componentes reemplazados. */
export const Typography = ({
  variant = 'paragraph',
  color = 'black',
  className = '',
  children,
}: TypographyProps) => (
  <p className={`${variantClass[variant]} ${colorClass[color]} ${className}`}>{children}</p>
);

export default Typography;
