import { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg';
type ButtonTone = 'dark' | 'light';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: ButtonTone;
  loading?: boolean;
  children: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9.5 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

function getVariantClasses(variant: ButtonVariant, tone: ButtonTone): string {
  if (variant === 'primary') {
    return 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white shadow-sm hover:brightness-110 border border-white/10';
  }
  if (variant === 'success') {
    return 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-500 border border-emerald-500/30';
  }
  if (variant === 'danger') {
    return tone === 'light'
      ? 'bg-red-600 text-white shadow-sm hover:bg-red-700 border border-red-600'
      : 'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25';
  }
  if (variant === 'ghost') {
    return tone === 'light'
      ? 'bg-transparent text-[#475569] hover:bg-slate-100 hover:text-[#1E293B]'
      : 'bg-transparent text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]';
  }
  // secondary
  return tone === 'light'
    ? 'bg-white text-[#1E293B] border border-[#E2E8F0] shadow-xs hover:bg-slate-50'
    : 'bg-[#161F33] text-[#F8FAFC] border border-white/10 hover:bg-[#1E293B] hover:border-white/20';
}

export function Button({
  variant = 'primary',
  size = 'md',
  tone = 'dark',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer ${SIZE_CLASSES[size]} ${getVariantClasses(variant, tone)} ${className}`}
      {...props}
    >
      {loading && (
        <progress
          aria-label="Loading"
          className="zg-spinner shrink-0"
          style={{ width: '14px', height: '14px' }}
        />
      )}
      {children}
    </button>
  );
}
