export type UserRole = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface EventItem {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: {
    id: number;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
  };
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  fromDate?: string;
  toDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventFormPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  seatsAvailable: number;
}
