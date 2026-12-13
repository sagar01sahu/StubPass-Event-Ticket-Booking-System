export const CATEGORIES = [
  'Concert',
  'Conference',
  'Theatre',
  'Sports',
  'Festival',
  'Workshop',
] as const;

export function formatINR(amount: number): string {
  const hasDecimals = Math.abs(amount % 1) > 0.001;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatStubDate(isoDate: string): { day: string; month: string } {
  const date = new Date(isoDate);
  const day = String(date.getDate());
  const month = date.toLocaleString('en-GB', { month: 'short' });
  return { day, month };
}

export function formatTime12h(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatShortDateVenue(isoDate: string, venue: string): string {
  const { day, month } = formatStubDate(isoDate);
  return `${day} ${month}, ${venue}`;
}

export function formatTableEventDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatAdminEventDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  const dayMonth = date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  const time = date.toLocaleString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${dayMonth}, ${time}`;
}

export function formatBookedOn(isoDate: string): string {
  const date = new Date(isoDate);
  const dayPart = date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${dayPart}, ${timePart}`;
}

export function toDateTimeLocalValue(isoDate: string): string {
  const date = new Date(isoDate);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getCategoryStubColor(category: string): string {
  switch (category.toLowerCase()) {
    case 'concert':
      return 'bg-[#66389E]';
    case 'conference':
      return 'bg-[#0E746D]';
    case 'theatre':
      return 'bg-[#C03858]';
    case 'sports':
      return 'bg-[#1E5AA8]';
    case 'festival':
      return 'bg-[#9A4D16]';
    case 'workshop':
      return 'bg-[#3B358C]';
    default:
      return 'bg-[#433878]';
  }
}

export function hasEventStarted(isoDate: string): boolean {
  return Date.parse(isoDate) <= Date.now();
}
