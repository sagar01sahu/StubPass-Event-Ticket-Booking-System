import { useEffect } from 'react';

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep',
  destructive = true,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, busy]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1242]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-[420px] p-7 shadow-2xl">
        <h2 id="confirm-modal-title" className="text-xl font-extrabold text-[#1E1242] tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-[#5D5A72] mt-2.5 leading-relaxed">{description}</p>

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-[#C62828]">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2.5 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-colors disabled:opacity-60 whitespace-nowrap ${
              destructive
                ? 'bg-[#C62828] hover:bg-[#A91E1E] text-white'
                : 'bg-[#FFB81C] hover:bg-[#ECA406] text-[#1E1242]'
            }`}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
