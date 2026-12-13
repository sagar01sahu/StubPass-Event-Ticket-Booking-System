import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiClientError } from '../lib/api.ts';
import { CATEGORIES, toDateTimeLocalValue } from '../lib/format.ts';

function getDefaultFutureDateTime(): string {
  const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  date.setHours(19, 0, 0, 0);
  return toDateTimeLocalValue(date.toISOString());
}

export function AdminEventFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEditing = Boolean(id);
  const { token } = useAuth();
  const navigate = useNavigate();

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [eventDate, setEventDate] = useState(getDefaultFutureDateTime());
  const [ticketPrice, setTicketPrice] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing || !id || !token) return;
    let active = true;

    async function fetchEvent() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getEventById(token!, Number(id));
        if (!active) return;
        setEventCode(res.event.eventCode);
        setName(res.event.name);
        setVenue(res.event.venue);
        setCategory(res.event.category);
        setEventDate(toDateTimeLocalValue(res.event.eventDate));
        setTicketPrice(String(res.event.ticketPrice));
        setSeatsAvailable(String(res.event.seatsAvailable));
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Could not load event details.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchEvent();
    return () => {
      active = false;
    };
  }, [id, isEditing, token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(seatsAvailable);

    if (!eventCode.trim()) {
      setError('Event code is required.');
      return;
    }
    if (!name.trim()) {
      setError('Event name is required.');
      return;
    }
    if (!venue.trim()) {
      setError('Venue is required.');
      return;
    }
    if (!eventDate || Number.isNaN(Date.parse(eventDate))) {
      setError('Enter a valid date and time.');
      return;
    }
    if (ticketPrice.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }
    if (
      seatsAvailable.trim() === '' ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 0
    ) {
      setError('Seats available must be a non-negative whole number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        eventCode: eventCode.trim().toUpperCase(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        eventDate: new Date(eventDate).toISOString(),
        ticketPrice: parsedPrice,
        seatsAvailable: parsedSeats,
      };

      if (isEditing && id) {
        const res = await api.updateEvent(token, Number(id), payload);
        navigate('/admin/events', {
          replace: true,
          state: { message: `Updated event "${res.event.name}" (${res.event.eventCode}).` },
        });
      } else {
        const res = await api.createEvent(token, payload);
        navigate('/admin/events', {
          replace: true,
          state: { message: `Created event "${res.event.name}" (${res.event.eventCode}).` },
        });
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not save event. Please try again.');
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F6FA]">
      <Navbar />

      <main className="max-w-[680px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1E1242] tracking-tight">
          {isEditing ? 'Edit event' : 'Add event'}
        </h1>

        <div className="mt-6 bg-white rounded-2xl p-6 sm:p-8 shadow-[0_2px_12px_rgba(30,18,66,0.05)]">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
                <div className="h-11 bg-[#F1F0F7] rounded-lg" />
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="event-code"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Event code
                  </label>
                  <input
                    id="event-code"
                    name="eventCode"
                    type="text"
                    required
                    value={eventCode}
                    onChange={(e) => {
                      setError(null);
                      setEventCode(e.target.value);
                    }}
                    placeholder="CON-101"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] font-mono uppercase focus:border-[#1E1242] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-name"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Name
                  </label>
                  <input
                    id="event-name"
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setError(null);
                      setName(e.target.value);
                    }}
                    placeholder="Jazz on the Lawn"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] focus:border-[#1E1242] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-venue"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Venue
                  </label>
                  <input
                    id="event-venue"
                    name="venue"
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => {
                      setError(null);
                      setVenue(e.target.value);
                    }}
                    placeholder="City Amphitheatre"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] focus:border-[#1E1242] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-category"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="event-category"
                    name="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] focus:border-[#1E1242] focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="event-date"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Date and time
                  </label>
                  <input
                    id="event-date"
                    name="eventDate"
                    type="datetime-local"
                    required
                    value={eventDate}
                    onChange={(e) => {
                      setError(null);
                      setEventDate(e.target.value);
                    }}
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] tabular-nums focus:border-[#1E1242] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-price"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Ticket price (₹)
                  </label>
                  <input
                    id="event-price"
                    name="ticketPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={ticketPrice}
                    onChange={(e) => {
                      setError(null);
                      setTicketPrice(e.target.value);
                    }}
                    placeholder="900"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] tabular-nums focus:border-[#1E1242] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-seats"
                    className="block text-xs font-bold text-[#1E1242] mb-1.5"
                  >
                    Seats available
                  </label>
                  <input
                    id="event-seats"
                    name="seatsAvailable"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={seatsAvailable}
                    onChange={(e) => {
                      setError(null);
                      setSeatsAvailable(e.target.value);
                    }}
                    placeholder="300"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#D4D6E2] text-sm text-[#1E1242] placeholder:text-[#8E8BA3] tabular-nums focus:border-[#1E1242] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="mt-5 text-sm font-medium text-[#C62828]">
                  {error}
                </p>
              )}

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-[#FFB81C] hover:bg-[#ECA406] text-sm font-bold text-[#1E1242] transition-colors disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1242]"
                >
                  {submitting ? 'Saving...' : 'Save event'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/admin/events')}
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg border border-[#1E1242] text-sm font-bold text-[#1E1242] bg-white hover:bg-[#F6F6FA] transition-colors whitespace-nowrap"
                >
                  Discard
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
