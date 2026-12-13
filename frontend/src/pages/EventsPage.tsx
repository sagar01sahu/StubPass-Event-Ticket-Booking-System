import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookTicketsModal } from '../components/BookTicketsModal.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiClientError } from '../lib/api.ts';
import {
  CATEGORIES,
  formatINR,
  formatStubDate,
  formatTime12h,
  getCategoryStubColor,
  hasEventStarted,
} from '../lib/format.ts';
import type { EventItem, EventSearchParams } from '../types/api.ts';

const EMPTY_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: 'all',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventsPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(
    async (activeFilters: EventSearchParams) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await api.searchEvents(token, activeFilters);
        setEvents(res.events);
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Could not load upcoming events.');
        }
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadEvents(EMPTY_FILTERS);
  }, [loadEvents]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setMobileFiltersOpen(false);
    void loadEvents(filters);
  };

  const handleClear = () => {
    setFilters(EMPTY_FILTERS);
    setSuccessMessage(null);
    setMobileFiltersOpen(false);
    void loadEvents(EMPTY_FILTERS);
  };

  const handleConfirmBooking = async (eventId: number, tickets: number) => {
    if (!token) return;
    const res = await api.bookTickets(token, eventId, tickets);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, seatsAvailable: res.seatsAvailable } : ev,
      ),
    );
    setSelectedEvent(null);
    setSuccessMessage(
      `Booked ${tickets} ticket${tickets === 1 ? '' : 's'} for ${res.booking.event.name} (${formatINR(res.booking.totalPrice)}).`,
    );
  };

  const activeFilterCount = [
    filters.venue,
    filters.category && filters.category !== 'all' ? filters.category : '',
    filters.fromDate,
    filters.toDate,
    filters.minPrice,
    filters.maxPrice,
  ].filter((v) => Boolean(v && v.trim())).length;

  return (
    <div className="min-h-screen bg-[#F6F6FA]">
      <Navbar />

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1E1242] tracking-tight">
          Upcoming events
        </h1>

        {/* Desktop Search & Filter Bar (Mockup 2) */}
        <form
          onSubmit={handleSearch}
          className="hidden md:block mt-6 space-y-3"
          aria-label="Search and filter upcoming events"
        >
          <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-3">
            <input
              type="text"
              aria-label="Search by event name"
              placeholder="Search by event name"
              value={filters.name ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#7E7B94] focus:border-[#1E1242] focus:outline-none"
            />
            <input
              type="text"
              aria-label="Venue"
              placeholder="Venue"
              value={filters.venue ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#7E7B94] focus:border-[#1E1242] focus:outline-none"
            />
            <select
              aria-label="Category"
              value={filters.category ?? 'all'}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] focus:border-[#1E1242] focus:outline-none"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-11 px-6 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242]"
            >
              Search
            </button>
          </div>

          <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3">
            <input
              type="date"
              aria-label="From date"
              title="From date"
              value={filters.fromDate ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] focus:border-[#1E1242] focus:outline-none"
            />
            <input
              type="date"
              aria-label="To date"
              title="To date"
              value={filters.toDate ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] focus:border-[#1E1242] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              aria-label="Min price"
              placeholder="Min price"
              value={filters.minPrice ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#7E7B94] tabular-nums focus:border-[#1E1242] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              aria-label="Max price"
              placeholder="Max price"
              value={filters.maxPrice ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
              className="h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#7E7B94] tabular-nums focus:border-[#1E1242] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleClear}
              className="h-11 px-6 rounded-lg bg-white border border-[#1E1242] text-sm font-bold text-[#1E1242] hover:bg-[#EFEFF6] transition-colors whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </form>

        {/* Mobile Search & Expandable Filters (Mockup 7) */}
        <form onSubmit={handleSearch} className="md:hidden mt-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              aria-label="Search events"
              placeholder="Search events"
              value={filters.name ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              className="flex-1 h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#7E7B94] focus:border-[#1E1242] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="h-11 px-4 rounded-lg bg-white border border-[#1E1242] text-sm font-bold text-[#1E1242] whitespace-nowrap shrink-0"
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>

          {mobileFiltersOpen && (
            <div className="bg-white rounded-xl border border-[#E2E3EE] p-4 space-y-3">
              <input
                type="text"
                aria-label="Venue"
                placeholder="Venue"
                value={filters.venue ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
              />
              <select
                aria-label="Category"
                value={filters.category ?? 'all'}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5D5A72] mb-1">
                    From date
                  </label>
                  <input
                    type="date"
                    value={filters.fromDate ?? ''}
                    onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
                    className="w-full h-10 px-2.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5D5A72] mb-1">
                    To date
                  </label>
                  <input
                    type="date"
                    value={filters.toDate ?? ''}
                    onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
                    className="w-full h-10 px-2.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min="0"
                  placeholder="Min price"
                  value={filters.minPrice ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max price"
                  value={filters.maxPrice ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242]"
                />
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-lg bg-[#FFB81C] text-sm font-bold text-[#1E1242]"
                >
                  Apply filters
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-10 px-4 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242]"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Feedback Banners */}
        {successMessage && (
          <div
            role="status"
            className="mt-6 rounded-xl bg-[#EEF8F2] border border-[#BBE3CA] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#14532D]"
          >
            <span className="font-medium">{successMessage}</span>
            <Link to="/bookings" className="font-bold underline whitespace-nowrap">
              View My Bookings
            </Link>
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

        {/* Events Grid */}
        {loading ? (
          <div className="mt-7 grid grid-cols-1 lg:grid-cols-2 gap-6" aria-busy="true">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white rounded-2xl h-[156px] flex overflow-hidden shadow-[0_2px_10px_rgba(30,18,66,0.04)] animate-pulse"
              >
                <div className="w-24 sm:w-28 bg-[#E4E3EE]" />
                <div className="flex-1 p-5 space-y-3">
                  <div className="h-5 w-2/3 bg-[#ECEBF4] rounded" />
                  <div className="h-4 w-1/2 bg-[#F1F0F7] rounded" />
                  <div className="h-4 w-1/3 bg-[#F1F0F7] rounded" />
                  <div className="pt-2 flex justify-between items-center">
                    <div className="h-5 w-16 bg-[#ECEBF4] rounded" />
                    <div className="h-9 w-20 bg-[#ECEBF4] rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-10 bg-white rounded-2xl border border-[#E6E6F0] px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-[#1E1242]">No upcoming events match your search</h2>
            <p className="text-sm text-[#5D5A72] mt-1.5">
              Try adjusting your venue, category, date, or price filters to see more events.
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {events.map((event) => {
              const { day, month } = formatStubDate(event.eventDate);
              const started = hasEventStarted(event.eventDate);
              const soldOut = event.seatsAvailable === 0;
              const disabled = soldOut || started;

              return (
                <article
                  key={event.id}
                  className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(30,18,66,0.05)] overflow-hidden flex min-h-[156px]"
                >
                  {/* Left Date Stub */}
                  <div
                    className={`${getCategoryStubColor(event.category)} ticket-perforation w-[92px] sm:w-[112px] shrink-0 text-white flex flex-col items-center justify-center px-3 py-5 text-center`}
                  >
                    <span className="text-3xl sm:text-4xl font-extrabold leading-none tabular-nums">
                      {day}
                    </span>
                    <span className="text-sm font-medium mt-1.5 opacity-95">{month}</span>
                  </div>

                  {/* Ticket Body */}
                  <div className="flex-1 p-5 sm:px-6 flex flex-col justify-between min-w-0">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#1E1242] leading-snug truncate">
                        {event.name}
                      </h2>
                      <p className="text-sm text-[#5D5A72] mt-1 truncate">{event.venue}</p>
                      <p className="text-sm text-[#6E6B85] mt-0.5 truncate">
                        {event.category}, {formatTime12h(event.eventDate)}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-4 sm:gap-7 min-w-0">
                        <span className="text-base font-extrabold text-[#1E1242] tabular-nums whitespace-nowrap">
                          {formatINR(event.ticketPrice)}
                        </span>
                        <span className="text-sm font-bold text-[#1E1242] tabular-nums truncate">
                          {soldOut
                            ? 'Sold out'
                            : `${event.seatsAvailable.toLocaleString('en-IN')} seats left`}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedEvent(event)}
                        className={`px-5 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242] ${
                          disabled
                            ? 'bg-[#E5E4EE] text-[#7A7791]'
                            : 'bg-[#FFB81C] hover:bg-[#ECA406] text-[#1E1242]'
                        }`}
                      >
                        {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {selectedEvent && (
        <BookTicketsModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
