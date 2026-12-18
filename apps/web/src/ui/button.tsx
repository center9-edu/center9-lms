import type { ButtonHTMLAttributes } from 'react';

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-hover',
  secondary: 'bg-subtle text-ink-2 hover:bg-line/60',
  outline: 'border border-line bg-white text-ink-2 hover:bg-subtle',
  // red-600: the kit's #EF4444 fails AA with white text.
  danger: 'bg-red-600 text-white hover:bg-red-700',
};

export const buttonClass = (variant: keyof typeof VARIANTS = 'primary') =>
  `inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-body font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]}`;

export function Button({ variant, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
