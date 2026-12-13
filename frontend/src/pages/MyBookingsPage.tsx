import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiClientError } from '../lib/api.ts';
import {
  formatBookedOn,
  formatINR,
  formatTableEventDate,
  hasEventStarted,
} from '../lib/format.ts';
import type { BookingItem } from '../types/api.ts';

export function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not load your bookings.');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!token || !pendingCancel) return;
    setCancelling(true);
    setCancelError(null);

    try {
      const res = await api.cancelBooking(token, pendingCancel.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === res.booking.id ? res.booking : item)),
      );
      setSuccessMessage(
        `Cancelled booking for ${res.booking.event.name}. ${res.booking.tickets} seat${res.booking.tickets === 1 ? '' : 's'} returned to availability.`,
      );
      setPendingCancel(null);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setCancelError(err.message);
      } else {
        setCancelError('Could not cancel booking. Please try again.');
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F6FA]">
      <Navbar />

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1E1242] tracking-tight">
          My bookings
        </h1>

        {successMessage && (
          <div
            role="status"
            className="mt-6 rounded-xl bg-[#EEF8F2] border border-[#BBE3CA] px-4 py-3 text-sm font-medium text-[#14532D]"
          >
            {successMessage}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl bg-[#FEF2F2] border border-[#F8C6C6] px-4 py-3 text-sm font-medium text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-7 bg-white rounded-2xl p-6 space-y-4 shadow-[0_2px_10px_rgba(30,18,66,0.04)] animate-pulse">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 bg-[#F1F0F7] rounded-lg" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="mt-8 bg-white rounded-2xl border border-[#E6E6F0] px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-[#1E1242]">You have no bookings yet</h2>
            <p className="text-sm text-[#5D5A72] mt-1.5">
              Browse upcoming concerts, conferences, theatre shows, and sports events to reserve your seats.
            </p>
            <Link
              to="/events"
              className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <>
            {/* Desktop Table (Mockup 4) */}
            <div className="hidden md:block mt-7 bg-white rounded-2xl shadow-[0_2px_12px_rgba(30,18,66,0.05)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#ECECF4] text-xs font-bold text-[#6E6B85]">
                    <th className="py-4 pl-6 pr-4">Event</th>
                    <th className="py-4 px-4">Event date</th>
                    <th className="py-4 px-4">Tickets</th>
                    <th className="py-4 px-4">Total paid</th>
                    <th className="py-4 px-4">Booked on</th>
                    <th className="py-4 px-4">Status</th>
                    <th className="py-4 pl-4 pr-6 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFF6] text-sm text-[#1E1242]">
                  {bookings.map((booking) => {
                    const started = hasEventStarted(booking.event.eventDate);
                    const canCancel = booking.status === 'confirmed' && !started;

                    return (
                      <tr key={booking.id} className="hover:bg-[#FAFAFD] transition-colors">
                        <td className="py-5 pl-6 pr-4 font-medium">{booking.event.name}</td>
                        <td className="py-5 px-4 tabular-nums whitespace-nowrap">
                          {formatTableEventDate(booking.event.eventDate)}
                        </td>
                        <td className="py-5 px-4 tabular-nums">{booking.tickets}</td>
                        <td className="py-5 px-4 tabular-nums font-medium whitespace-nowrap">
                          {formatINR(booking.totalPrice)}
                        </td>
                        <td className="py-5 px-4 tabular-nums whitespace-nowrap text-[#3A3555]">
                          {formatBookedOn(booking.bookedAt)}
                        </td>
                        <td className="py-5 px-4 font-medium">
                          {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                        </td>
                        <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                          {canCancel ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelError(null);
                                setPendingCancel(booking);
                              }}
                              className="px-4 py-2 rounded-lg border border-[#D93829] text-sm font-bold text-[#C62828] bg-white hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
                            >
                              Cancel booking
                            </button>
                          ) : booking.status === 'confirmed' && started ? (
                            <span className="text-sm text-[#5D5A72]">Event started</span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden mt-6 space-y-4">
              {bookings.map((booking) => {
                const started = hasEventStarted(booking.event.eventDate);
                const canCancel = booking.status === 'confirmed' && !started;

                return (
                  <article
                    key={booking.id}
                    className="bg-white rounded-2xl p-5 shadow-[0_2px_10px_rgba(30,18,66,0.05)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-[#1E1242]">
                          {booking.event.name}
                        </h2>
                        <p className="text-xs text-[#5D5A72] mt-0.5 tabular-nums">
                          {formatTableEventDate(booking.event.eventDate)} · {booking.tickets} ticket
                          {booking.tickets === 1 ? '' : 's'}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-[#1E1242] tabular-nums">
                        {formatINR(booking.totalPrice)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#6E6B85] pt-2 border-t border-[#EFEFF6]">
                      <span className="tabular-nums">Booked {formatBookedOn(booking.bookedAt)}</span>
                      <span className="font-semibold text-[#1E1242]">
                        {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                      </span>
                    </div>

                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelError(null);
                          setPendingCancel(booking);
                        }}
                        className="w-full py-2.5 rounded-lg border border-[#D93829] text-sm font-bold text-[#C62828] bg-white hover:bg-[#FEF2F2]"
                      >
                        Cancel booking
                      </button>
                    ) : booking.status === 'confirmed' && started ? (
                      <p className="text-xs font-medium text-[#5D5A72]">Event started</p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      {pendingCancel && (
        <ConfirmModal
          title="Cancel this booking?"
          description={`You are about to cancel ${pendingCancel.tickets} ticket${pendingCancel.tickets === 1 ? '' : 's'} for ${pendingCancel.event.name}. Your seats will immediately be returned to availability.`}
          confirmLabel="Cancel booking"
          cancelLabel="Keep booking"
          destructive
          busy={cancelling}
          error={cancelError}
          onCancel={() => {
            if (!cancelling) {
              setPendingCancel(null);
              setCancelError(null);
            }
          }}
          onConfirm={() => void handleConfirmCancel()}
        />
      )}
    </div>
  );
}
