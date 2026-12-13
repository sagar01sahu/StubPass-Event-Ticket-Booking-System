import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../lib/api.ts';
import type { EventItem } from '../types/api.ts';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, seats: number) => Promise<void>;
}

export function AddSeatsModal({ event, onClose, onConfirm }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  const parsedSeats = Number(seatsInput);
  const isValid = /^\d+$/.test(seatsInput.trim()) && Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValid) {
      setError('Enter a positive whole number of seats to add.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, parsedSeats);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not add seats. Please try again.');
      }
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1242]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-[420px] p-7 shadow-2xl">
        <h2 id="add-seats-title" className="text-2xl font-extrabold text-[#1E1242] tracking-tight">
          Add seats
        </h2>
        <p className="text-sm font-bold text-[#1E1242] mt-3">{event.name}</p>
        <p className="text-sm text-[#5D5A72] mt-0.5 tabular-nums">
          {event.eventCode} · Currently {event.seatsAvailable.toLocaleString('en-IN')} seats available
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <label htmlFor="add-seats-input" className="block text-xs font-bold text-[#1E1242] mb-2">
            Seats to add
          </label>
          <input
            id="add-seats-input"
            type="text"
            inputMode="numeric"
            value={seatsInput}
            onChange={(e) => {
              setError(null);
              setSeatsInput(e.target.value);
            }}
            placeholder="50"
            className="w-full h-11 px-3.5 rounded-lg border border-[#D4D6E2] text-sm font-semibold text-[#1E1242] tabular-nums focus:border-[#1E1242] focus:outline-none"
          />

          {isValid && (
            <p className="text-xs text-[#5D5A72] mt-2 tabular-nums">
              New availability:{' '}
              <span className="font-bold text-[#1E1242]">
                {(event.seatsAvailable + parsedSeats).toLocaleString('en-IN')} seats
              </span>
            </p>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-[#C62828]">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Adding...' : 'Add seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
