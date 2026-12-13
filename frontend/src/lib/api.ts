import type {
  BookingItem,
  EventFormPayload,
  EventItem,
  EventSearchParams,
  User,
} from '../types/api.ts';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const errObj = data.error as
      | { message?: string; code?: string; details?: Record<string, string[]> }
      | undefined;
    throw new ApiClientError(
      response.status,
      errObj?.message || `Request failed (${response.status})`,
      errObj?.code || 'API_ERROR',
      errObj?.details,
    );
  }

  return data as T;
}

export const api = {
  getAdminStatus: () => apiRequest<{ needsAdminSetup: boolean }>('/api/auth/admin-status'),

  restoreSession: () =>
    apiRequest<{ authenticated: boolean; token: string | null; user: User | null }>(
      '/api/auth/session',
      { method: 'POST' },
    ),

  logout: () => apiRequest<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' }),

  register: (payload: { name: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: payload,
    }),

  setupAdmin: (payload: { name: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/admin-setup', {
      method: 'POST',
      body: payload,
    }),

  getUpcomingEvents: (token: string) =>
    apiRequest<{ events: EventItem[] }>('/api/events', { token }),

  getAllEventsAdmin: (token: string) =>
    apiRequest<{ events: EventItem[] }>('/api/events?scope=all', { token }),

  getEventById: (token: string, id: number) =>
    apiRequest<{ event: EventItem }>(`/api/events/${id}`, { token }),

  searchEvents: (token: string, params: EventSearchParams) => {
    const query = new URLSearchParams();
    if (params.name?.trim()) query.set('name', params.name.trim());
    if (params.venue?.trim()) query.set('venue', params.venue.trim());
    if (params.category?.trim() && params.category !== 'all') {
      query.set('category', params.category.trim());
    }
    if (params.fromDate?.trim()) query.set('fromDate', params.fromDate.trim());
    if (params.toDate?.trim()) query.set('toDate', params.toDate.trim());
    if (params.minPrice?.trim()) query.set('minPrice', params.minPrice.trim());
    if (params.maxPrice?.trim()) query.set('maxPrice', params.maxPrice.trim());

    const qs = query.toString();
    const url = qs ? `/api/events/search?${qs}` : '/api/events';
    return apiRequest<{ events: EventItem[] }>(url, { token });
  },

  createEvent: (token: string, payload: EventFormPayload) =>
    apiRequest<{ event: EventItem }>('/api/events', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateEvent: (token: string, id: number, payload: Partial<EventFormPayload>) =>
    apiRequest<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  deleteEvent: (token: string, id: number) =>
    apiRequest<{ deleted: boolean; id: number }>(`/api/events/${id}`, {
      method: 'DELETE',
      token,
    }),

  addSeats: (token: string, id: number, seats: number) =>
    apiRequest<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      token,
      body: { seats },
    }),

  bookTickets: (token: string, eventId: number, tickets: number) =>
    apiRequest<{ booking: BookingItem; seatsAvailable: number }>(`/api/events/${eventId}/book`, {
      method: 'POST',
      token,
      body: { tickets },
    }),

  getMyBookings: (token: string) =>
    apiRequest<{ bookings: BookingItem[] }>('/api/bookings/me', { token }),

  cancelBooking: (token: string, bookingId: number) =>
    apiRequest<{ booking: BookingItem }>(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      token,
    }),
};
