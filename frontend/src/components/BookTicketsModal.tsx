import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../lib/api.ts';
import { formatINR, formatShortDateVenue } from '../lib/format.ts';
import type { EventItem } from '../types/api.ts';

interface BookTicketsModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
}

export function BookTicketsModal({ event, onClose, onConfirm }: BookTicketsModalProps) {
  const [ticketInput, setTicketInput] = useState('1');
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

  const parsedCount = Number(ticketInput);
  const isWholeNumber = /^\d+$/.test(ticketInput.trim()) && Number.isInteger(parsedCount);
  const displayTotal =
    isWholeNumber && parsedCount >= 1
      ? Math.round(event.ticketPrice * parsedCount * 100) / 100
      : 0;

  const handleDecrement = () => {
    setError(null);
    const current = isWholeNumber ? parsedCount : 1;
    const next = Math.max(1, current - 1);
    setTicketInput(String(next));
  };

  const handleIncrement = () => {
    setError(null);
    const current = isWholeNumber ? parsedCount : 0;
    const next = Math.min(event.seatsAvailable, current + 1);
    setTicketInput(String(next));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isWholeNumber || parsedCount < 1) {
      setError('Enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedCount > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} available.`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, parsedCount);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not complete your booking. Please try again.');
      }
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1242]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-[440px] p-7 sm:p-8 shadow-2xl">
        <h2 id="book-modal-title" className="text-2xl font-extrabold text-[#1E1242] tracking-tight">
          Book tickets
        </h2>

        <div className="mt-4">
          <p className="text-sm font-bold text-[#1E1242]">{event.name}</p>
          <p className="text-sm text-[#5D5A72] mt-0.5">
            {formatShortDateVenue(event.eventDate, event.venue)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          <label
            htmlFor="ticket-quantity-input"
            className="block text-xs font-bold text-[#1E1242] mb-2"
          >
            Number of tickets ({event.seatsAvailable.toLocaleString('en-IN')} available)
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDecrement}
              disabled={submitting || (isWholeNumber && parsedCount <= 1)}
              aria-label="Decrease ticket count"
              className="w-11 h-11 rounded-lg border border-[#1E1242] text-[#1E1242] font-bold text-lg flex items-center justify-center hover:bg-[#F6F6FA] disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB81C]"
            >
              −
            </button>
            <input
              id="ticket-quantity-input"
              type="text"
              inputMode="numeric"
              value={ticketInput}
              onChange={(e) => {
                setError(null);
                setTicketInput(e.target.value);
              }}
              aria-label="Number of tickets"
              className="flex-1 h-11 rounded-lg border border-[#D4D6E2] text-center text-base font-semibold text-[#1E1242] tabular-nums focus:border-[#1E1242] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleIncrement}
              disabled={submitting || (isWholeNumber && parsedCount >= event.seatsAvailable)}
              aria-label="Increase ticket count"
              className="w-11 h-11 rounded-lg border border-[#1E1242] text-[#1E1242] font-bold text-lg flex items-center justify-center hover:bg-[#F6F6FA] disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB81C]"
            >
              +
            </button>
          </div>

          <div className="mt-6">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#1E1242] tabular-nums tracking-tight">
              Total {formatINR(displayTotal)}
            </p>
          </div>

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
              className="px-5 py-2.5 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB81C]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242]"
            >
              {submitting ? 'Booking...' : 'Confirm booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
