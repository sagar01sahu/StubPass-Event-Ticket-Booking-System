import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AddSeatsModal } from '../components/AddSeatsModal.tsx';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiClientError } from '../lib/api.ts';
import { formatAdminEventDateTime, formatINR } from '../lib/format.ts';
import type { EventItem } from '../types/api.ts';

export function AdminManageEventsPage() {
  const { token } = useAuth();
  const location = useLocation();
  const flashMessage = (location.state as { message?: string } | null)?.message ?? null;

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(flashMessage);

  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deleteEvent, setDeleteEvent] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAllEventsAdmin(token);
      setEvents(res.events);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not load events.');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleAddSeats = async (eventId: number, seats: number) => {
    if (!token) return;
    const res = await api.addSeats(token, eventId, seats);
    setEvents((prev) => prev.map((ev) => (ev.id === eventId ? res.event : ev)));
    setSeatsEvent(null);
    setSuccessMessage(
      `Added ${seats} seat${seats === 1 ? '' : 's'} to ${res.event.name}. Total available: ${res.event.seatsAvailable.toLocaleString('en-IN')}.`,
    );
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteEvent) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      await api.deleteEvent(token, deleteEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deleteEvent.id));
      setSuccessMessage(`Deleted event "${deleteEvent.name}" (${deleteEvent.eventCode}).`);
      setDeleteEvent(null);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setDeleteError(err.message);
      } else {
        setDeleteError('Could not delete event. Please try again.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F6FA]">
      <Navbar />

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1E1242] tracking-tight">
            Manage events
          </h1>
          <Link
            to="/admin/events/new"
            className="px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242]"
          >
            Add event
          </Link>
        </div>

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
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-12 bg-[#F1F0F7] rounded-lg" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 bg-white rounded-2xl border border-[#E6E6F0] px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-[#1E1242]">No events created yet</h2>
            <p className="text-sm text-[#5D5A72] mt-1.5">
              Add your first event so attendees can discover and book tickets.
            </p>
            <Link
              to="/admin/events/new"
              className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242]"
            >
              Add event
            </Link>
          </div>
        ) : (
          <>
            {/* Desktop Table (Mockup 5) */}
            <div className="hidden lg:block mt-7 bg-white rounded-2xl shadow-[0_2px_12px_rgba(30,18,66,0.05)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#ECECF4] text-xs font-bold text-[#6E6B85]">
                    <th className="py-4 pl-6 pr-4">Code</th>
                    <th className="py-4 px-4">Name</th>
                    <th className="py-4 px-4">Category</th>
                    <th className="py-4 px-4">Date and time</th>
                    <th className="py-4 px-4">Price</th>
                    <th className="py-4 px-4">Seats</th>
                    <th className="py-4 pl-4 pr-6 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFF6] text-sm text-[#1E1242]">
                  {events.map((event) => (
                    <tr key={event.id} className="hover:bg-[#FAFAFD] transition-colors">
                      <td className="py-4 pl-6 pr-4 font-mono text-[13px] text-[#3A3555] whitespace-nowrap">
                        {event.eventCode}
                      </td>
                      <td className="py-4 px-4 font-medium">{event.name}</td>
                      <td className="py-4 px-4">{event.category}</td>
                      <td className="py-4 px-4 tabular-nums whitespace-nowrap">
                        {formatAdminEventDateTime(event.eventDate)}
                      </td>
                      <td className="py-4 px-4 tabular-nums whitespace-nowrap">
                        {formatINR(event.ticketPrice)}
                      </td>
                      <td className="py-4 px-4 tabular-nums font-medium">{event.seatsAvailable}</td>
                      <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/events/${event.id}/edit`}
                            className="px-4 py-2 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setSeatsEvent(event)}
                            className="px-4 py-2 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap"
                          >
                            Add seats
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteEvent(event);
                            }}
                            className="px-4 py-2 rounded-lg border border-[#D93829] text-sm font-bold text-[#C62828] bg-white hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Cards */}
            <div className="lg:hidden mt-6 space-y-4">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="bg-white rounded-2xl p-5 shadow-[0_2px_10px_rgba(30,18,66,0.05)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#6E6B85]">{event.eventCode}</p>
                      <h2 className="text-base font-bold text-[#1E1242] mt-0.5 truncate">
                        {event.name}
                      </h2>
                      <p className="text-xs text-[#5D5A72] mt-0.5">
                        {event.category} · {formatAdminEventDateTime(event.eventDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-[#1E1242] tabular-nums">
                        {formatINR(event.ticketPrice)}
                      </p>
                      <p className="text-xs text-[#5D5A72] tabular-nums">
                        {event.seatsAvailable} seats
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEFF6]">
                    <Link
                      to={`/admin/events/${event.id}/edit`}
                      className="flex-1 text-center px-3 py-2 rounded-lg border border-[#1E1242] text-xs font-bold text-[#1E1242]"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSeatsEvent(event)}
                      className="flex-1 px-3 py-2 rounded-lg border border-[#1E1242] text-xs font-bold text-[#1E1242]"
                    >
                      Add seats
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteEvent(event);
                      }}
                      className="flex-1 px-3 py-2 rounded-lg border border-[#D93829] text-xs font-bold text-[#C62828]"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </main>

      {seatsEvent && (
        <AddSeatsModal
          event={seatsEvent}
          onClose={() => setSeatsEvent(null)}
          onConfirm={handleAddSeats}
        />
      )}

      {deleteEvent && (
        <ConfirmModal
          title="Delete this event?"
          description={`Are you sure you want to delete "${deleteEvent.name}" (${deleteEvent.eventCode})? Events with existing bookings cannot be deleted to preserve attendee records.`}
          confirmLabel="Delete event"
          cancelLabel="Keep event"
          destructive
          busy={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) {
              setDeleteEvent(null);
              setDeleteError(null);
            }
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
