import { ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  tone?: 'dark' | 'light';
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  tone = 'dark',
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };

    // Fallback light-dismiss for browsers without native closedby="any"
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [onClose]);

  if (!open) return null;

  const surfaceClass =
    tone === 'light'
      ? 'bg-white text-[#1E293B] border-[#E2E8F0]'
      : 'bg-[#111827] text-[#F8FAFC] border-white/10';
  const headerBorder = tone === 'light' ? 'border-[#E2E8F0]' : 'border-white/10';
  const subtitleColor = tone === 'light' ? 'text-[#64748B]' : 'text-[#94A3B8]';
  const closeBtnColor =
    tone === 'light'
      ? 'text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B]'
      : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`w-full ${maxWidthClass} rounded-2xl border shadow-2xl overflow-hidden ${surfaceClass}`}
    >
      <div className={`flex items-start justify-between gap-4 border-b px-6 py-4 ${headerBorder}`}>
        <div className="flex items-start gap-3 min-w-0">
          {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
          <div className="min-w-0">
            <h1 id={titleId} className="font-display text-base font-bold tracking-tight">
              {title}
            </h1>
            {subtitle && <p className={`mt-0.5 text-xs ${subtitleColor}`}>{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className={`rounded-lg p-1.5 transition cursor-pointer ${closeBtnColor}`}
          aria-label="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[calc(100dvh-9rem)] overflow-y-auto">{children}</div>
    </dialog>
  );
}
