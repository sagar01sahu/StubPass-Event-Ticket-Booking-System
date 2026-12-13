// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookTicketsModal } from '../components/BookTicketsModal.tsx';
import type { EventItem } from '../types/api.ts';

afterEach(() => {
  cleanup();
});

const sampleEvent: EventItem = {
  id: 1,
  eventCode: 'CON-101',
  name: 'Monsoon Strings Live',
  venue: 'City Amphitheatre',
  category: 'Concert',
  eventDate: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 1200,
  seatsAvailable: 84,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('BookTicketsModal UI', () => {
  it('updates live total when incrementing ticket count and submits valid booking', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <BookTicketsModal event={sampleEvent} onClose={onClose} onConfirm={onConfirm} />,
    );

    expect(screen.getByText('Monsoon Strings Live')).toBeInTheDocument();
    expect(screen.getByText(/Total ₹1,200/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Increase ticket count' }));
    expect(screen.getByText(/Total ₹2,400/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(onConfirm).toHaveBeenCalledWith(1, 2);
  });

  it('rejects non-integer or out-of-range manual ticket input without submitting', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <BookTicketsModal event={sampleEvent} onClose={vi.fn()} onConfirm={onConfirm} />,
    );

    const input = screen.getByLabelText('Number of tickets');
    await user.clear(input);
    await user.type(input, '0');
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(screen.getByRole('alert')).toHaveTextContent('whole number of at least 1');
    expect(onConfirm).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, '90');
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Only 84 seats available');
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
