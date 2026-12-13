import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { defineConfig, type Plugin } from 'vite';

/**
 * In-memory preview API middleware used ONLY when VITE_API_TARGET is unset
 * (e.g. inside the browser preview sandbox where Spring Boot / PostgreSQL is not running).
 * On macOS, ./start.sh runs frontend/vite.config.ts and proxies all /api requests to Spring Boot (:8080).
 */
function createPreviewApiPlugin(): Plugin {
  const jwtSecret = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
  const COOKIE_NAME = 'stubpass_session';
  const db = new DatabaseSync(':memory:');

  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL,
      event_date TEXT NOT NULL,
      ticket_price REAL NOT NULL CHECK (ticket_price >= 0),
      seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE TABLE bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
      tickets INTEGER NOT NULL CHECK (tickets >= 1),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      total_price REAL NOT NULL CHECK (total_price >= 0),
      booked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))
    );
  `);

  const futureIso = (days: number, hour = 13, minute = 30) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const seedStmt = db.prepare(
    `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const ev of [
    ['CON-101', 'Monsoon Strings Live', 'City Amphitheatre', 'Concert', futureIso(38), 1200, 84],
    ['CNF-204', 'DevCraft Summit', 'Convention Centre', 'Conference', futureIso(44), 2500, 212],
    ['THE-310', 'The Last Lantern', 'Rang Manch Hall', 'Theatre', futureIso(53), 600, 0],
    ['SPT-415', 'City Derby Final', 'Central Stadium', 'Sports', futureIso(60), 450, 1430],
    ['CON-205', 'Jazz on the Lawn', 'Botanical Gardens Pavilion', 'Concert', futureIso(74, 14, 0), 900, 120],
    ['CNF-308', 'Design Systems India', 'Tech Hub Auditorium', 'Conference', futureIso(82, 4, 30), 1800, 65],
  ] as const) {
    seedStmt.run(...ev);
  }

  const sendJson = (res: ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };

  const sendError = (res: ServerResponse, status: number, code: string, message: string) =>
    sendJson(res, status, { error: { code, message } });

  const setCookie = (res: ServerResponse, token: string) => {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/auth; Max-Age=604800; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  };

  const clearCookie = (res: ServerResponse) => {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  };

  const readJsonBody = (req: IncomingMessage): Promise<Record<string, unknown>> =>
    new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += String(chunk);
        if (raw.length > 1_000_000) reject(new Error('Payload too large'));
      });
      req.on('end', () => {
        if (!raw.trim()) return resolve({});
        try {
          resolve(JSON.parse(raw) as Record<string, unknown>);
        } catch {
          reject(new Error('INVALID_JSON'));
        }
      });
      req.on('error', reject);
    });

  const signUser = (u: { id: number; name: string; email: string; role: string }) =>
    jwt.sign({ sub: u.id, email: u.email, role: u.role, name: u.name }, jwtSecret, { expiresIn: '7d' });

  const mapEvent = (r: Record<string, unknown>) => ({
    id: Number(r.id),
    eventCode: String(r.event_code),
    name: String(r.name),
    venue: String(r.venue),
    category: String(r.category),
    eventDate: String(r.event_date),
    ticketPrice: Number(r.ticket_price),
    seatsAvailable: Number(r.seats_available),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  });

  const mapBooking = (r: Record<string, unknown>) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    eventId: Number(r.event_id),
    tickets: Number(r.tickets),
    unitPrice: Number(r.unit_price),
    totalPrice: Number(r.total_price),
    bookedAt: String(r.booked_at),
    status: String(r.status),
    event: {
      id: Number(r.event_id),
      eventCode: String(r.event_code),
      name: String(r.event_name),
      venue: String(r.event_venue),
      category: String(r.event_category),
      eventDate: String(r.event_date),
      ticketPrice: Number(r.event_ticket_price),
    },
  });

  const mapUser = (r: Record<string, unknown>) => ({
    id: Number(r.id),
    name: String(r.name),
    email: String(r.email),
    role: String(r.role),
    createdAt: String(r.created_at),
  });

  const getBearerUser = (req: IncomingMessage) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    try {
      const decoded = jwt.verify(header.slice(7).trim(), jwtSecret) as unknown as { sub: number };
      const row = db
        .prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?')
        .get(decoded.sub) as Record<string, unknown> | undefined;
      return row ? mapUser(row) : null;
    } catch {
      return null;
    }
  };

  const inTx = <T,>(fn: () => T): T => {
    db.exec('BEGIN IMMEDIATE;');
    try {
      const out = fn();
      db.exec('COMMIT;');
      return out;
    } catch (e) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore
      }
      throw e;
    }
  };

  return {
    name: 'stubpass-preview-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        try {
          const method = (req.method || 'GET').toUpperCase();
          const url = new URL(req.url || '/', 'http://localhost');
          const pathname = url.pathname;

          if (method === 'GET' && pathname === '/health') {
            return sendJson(res, 200, { status: 'ok' });
          }

          if (method === 'GET' && pathname === '/auth/admin-status') {
            const count = (
              db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }
            ).c;
            return sendJson(res, 200, { needsAdminSetup: Number(count) === 0 });
          }

          if (method === 'POST' && (pathname === '/auth/register' || pathname === '/auth/admin-setup')) {
            const body = await readJsonBody(req);
            const name = typeof body.name === 'string' ? body.name.trim() : '';
            const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
            const password = typeof body.password === 'string' ? body.password : '';
            if (name.length < 2) return sendError(res, 400, 'VALIDATION_ERROR', 'Name must be at least 2 characters');
            if (!email.includes('@')) return sendError(res, 400, 'VALIDATION_ERROR', 'Enter a valid email address');
            if (password.length < 8) return sendError(res, 400, 'VALIDATION_ERROR', 'Password must be at least 8 characters');

            const isAdminSetup = pathname === '/auth/admin-setup';
            if (isAdminSetup) {
              const adminCount = (
                db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }
              ).c;
              if (Number(adminCount) > 0) {
                return sendError(res, 403, 'ADMIN_SETUP_LOCKED', 'An admin account has already been configured');
              }
            }

            const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
            if (existing) return sendError(res, 409, 'EMAIL_EXISTS', 'An account with this email already exists');

            const hash = await bcrypt.hash(password, 8);
            const role = isAdminSetup ? 'admin' : 'user';
            const info = db
              .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
              .run(name, email, hash, role);
            const row = db
              .prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?')
              .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
            const user = mapUser(row);
            const token = signUser(user);
            setCookie(res, token);
            return sendJson(res, 201, { token, user });
          }

          if (method === 'POST' && pathname === '/auth/login') {
            const body = await readJsonBody(req);
            const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
            const password = typeof body.password === 'string' ? body.password : '';
            const row = db
              .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
              .get(email) as Record<string, unknown> | undefined;
            if (!row || !(await bcrypt.compare(password, String(row.password_hash)))) {
              return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
            }
            const user = mapUser(row);
            const token = signUser(user);
            setCookie(res, token);
            return sendJson(res, 200, { token, user });
          }

          if (method === 'POST' && pathname === '/auth/session') {
            if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
              return sendError(res, 401, 'UNAUTHORIZED', 'Invalid session restore request');
            }
            const cookieStr = req.headers.cookie || '';
            const match = cookieStr
              .split(';')
              .map((p) => p.trim())
              .find((p) => p.startsWith(`${COOKIE_NAME}=`));
            if (!match) return sendJson(res, 200, { authenticated: false, token: null, user: null });
            try {
              const tok = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
              const decoded = jwt.verify(tok, jwtSecret) as unknown as { sub: number };
              const row = db
                .prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?')
                .get(decoded.sub) as Record<string, unknown> | undefined;
              if (!row) {
                clearCookie(res);
                return sendJson(res, 200, { authenticated: false, token: null, user: null });
              }
              const user = mapUser(row);
              const refreshed = signUser(user);
              setCookie(res, refreshed);
              return sendJson(res, 200, { authenticated: true, token: refreshed, user });
            } catch {
              clearCookie(res);
              return sendJson(res, 200, { authenticated: false, token: null, user: null });
            }
          }

          if (method === 'POST' && pathname === '/auth/logout') {
            clearCookie(res);
            return sendJson(res, 200, { loggedOut: true });
          }

          // Protected routes below
          const authUser = getBearerUser(req);
          if (!authUser) {
            return sendError(res, 401, 'UNAUTHORIZED', 'Authentication token is required');
          }

          if (method === 'GET' && pathname === '/events') {
            const scope = url.searchParams.get('scope');
            const rows =
              scope === 'all' && authUser.role === 'admin'
                ? (db.prepare('SELECT * FROM events ORDER BY event_date ASC, id ASC').all() as Record<string, unknown>[])
                : (db
                    .prepare('SELECT * FROM events WHERE event_date > ? ORDER BY event_date ASC, id ASC')
                    .all(new Date().toISOString()) as Record<string, unknown>[]);
            return sendJson(res, 200, { events: rows.map(mapEvent) });
          }

          if (method === 'GET' && pathname === '/events/search') {
            const conds: string[] = ['event_date > ?'];
            const params: SQLInputValue[] = [new Date().toISOString()];
            const name = url.searchParams.get('name')?.trim();
            const venue = url.searchParams.get('venue')?.trim();
            const category = url.searchParams.get('category')?.trim();
            const fromDate = url.searchParams.get('fromDate')?.trim();
            const toDate = url.searchParams.get('toDate')?.trim();
            const minPrice = url.searchParams.get('minPrice')?.trim();
            const maxPrice = url.searchParams.get('maxPrice')?.trim();
            if (name) {
              conds.push('LOWER(name) LIKE ?');
              params.push(`%${name.toLowerCase()}%`);
            }
            if (venue) {
              conds.push('LOWER(venue) LIKE ?');
              params.push(`%${venue.toLowerCase()}%`);
            }
            if (category && category.toLowerCase() !== 'all') {
              conds.push('LOWER(category) = ?');
              params.push(category.toLowerCase());
            }
            if (fromDate) {
              conds.push('event_date >= ?');
              params.push(new Date(fromDate).toISOString());
            }
            if (toDate) {
              const iso = /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? `${toDate}T23:59:59.999Z` : new Date(toDate).toISOString();
              conds.push('event_date <= ?');
              params.push(iso);
            }
            if (minPrice) {
              conds.push('ticket_price >= ?');
              params.push(Number(minPrice));
            }
            if (maxPrice) {
              conds.push('ticket_price <= ?');
              params.push(Number(maxPrice));
            }
            const rows = db
              .prepare(`SELECT * FROM events WHERE ${conds.join(' AND ')} ORDER BY event_date ASC, id ASC`)
              .all(...params) as Record<string, unknown>[];
            return sendJson(res, 200, { events: rows.map(mapEvent) });
          }

          if (method === 'POST' && pathname === '/events') {
            if (authUser.role !== 'admin') return sendError(res, 403, 'FORBIDDEN', 'Admin access is required');
            const body = await readJsonBody(req);
            const code = String(body.eventCode || '').trim().toUpperCase();
            if (!code) return sendError(res, 400, 'VALIDATION_ERROR', 'Event code is required');
            if (db.prepare('SELECT id FROM events WHERE UPPER(event_code) = ?').get(code)) {
              return sendError(res, 409, 'DUPLICATE_EVENT_CODE', `Event code ${code} already exists. Enter a different code.`);
            }
            const info = db
              .prepare(
                `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
              )
              .run(
                code,
                String(body.name || '').trim(),
                String(body.venue || '').trim(),
                String(body.category || 'Concert').trim(),
                new Date(String(body.eventDate)).toISOString(),
                Number(body.ticketPrice),
                Number(body.seatsAvailable),
              );
            const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>;
            return sendJson(res, 201, { event: mapEvent(row) });
          }

          const eventIdMatch = pathname.match(/^\/events\/(\d+)$/);
          if (eventIdMatch) {
            const id = Number(eventIdMatch[1]);
            if (method === 'GET') {
              const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown> | undefined;
              if (!row) return sendError(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
              return sendJson(res, 200, { event: mapEvent(row) });
            }
            if (authUser.role !== 'admin') return sendError(res, 403, 'FORBIDDEN', 'Admin access is required');
            if (method === 'PUT') {
              const body = await readJsonBody(req);
              const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown> | undefined;
              if (!existing) return sendError(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
              const code = body.eventCode ? String(body.eventCode).trim().toUpperCase() : String(existing.event_code);
              const dup = db.prepare('SELECT id FROM events WHERE UPPER(event_code) = ? AND id != ?').get(code, id);
              if (dup) {
                return sendError(res, 409, 'DUPLICATE_EVENT_CODE', `Event code ${code} already exists. Enter a different code.`);
              }
              db.prepare(
                `UPDATE events SET event_code=?, name=?, venue=?, category=?, event_date=?, ticket_price=?, seats_available=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`,
              ).run(
                code,
                body.name !== undefined ? String(body.name).trim() : String(existing.name),
                body.venue !== undefined ? String(body.venue).trim() : String(existing.venue),
                body.category !== undefined ? String(body.category).trim() : String(existing.category),
                body.eventDate !== undefined ? new Date(String(body.eventDate)).toISOString() : String(existing.event_date),
                body.ticketPrice !== undefined ? Number(body.ticketPrice) : Number(existing.ticket_price),
                body.seatsAvailable !== undefined ? Number(body.seatsAvailable) : Number(existing.seats_available),
                id,
              );
              const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown>;
              return sendJson(res, 200, { event: mapEvent(updated) });
            }
            if (method === 'DELETE') {
              const cnt = (db.prepare('SELECT COUNT(*) as c FROM bookings WHERE event_id = ?').get(id) as { c: number }).c;
              if (Number(cnt) > 0) {
                return sendError(res, 409, 'EVENT_HAS_BOOKINGS', 'Cannot delete an event with existing bookings. Booking records must be preserved.');
              }
              db.prepare('DELETE FROM events WHERE id = ?').run(id);
              return sendJson(res, 200, { deleted: true, id });
            }
          }

          const addSeatsMatch = pathname.match(/^\/events\/(\d+)\/add-seats$/);
          if (method === 'POST' && addSeatsMatch) {
            if (authUser.role !== 'admin') return sendError(res, 403, 'FORBIDDEN', 'Admin access is required');
            const id = Number(addSeatsMatch[1]);
            const body = await readJsonBody(req);
            const seats = body.seats;
            if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1) {
              return sendError(res, 400, 'VALIDATION_ERROR', 'Seats must be a positive whole number');
            }
            db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
            const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown> | undefined;
            if (!updated) return sendError(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
            return sendJson(res, 200, { event: mapEvent(updated) });
          }

          const bookMatch = pathname.match(/^\/events\/(\d+)\/book$/);
          if (method === 'POST' && bookMatch) {
            const eventId = Number(bookMatch[1]);
            const body = await readJsonBody(req);
            const tickets = body.tickets;
            if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
              return sendError(res, 400, 'VALIDATION_ERROR', 'Tickets must be a whole number of at least 1');
            }
            const result = inTx(() => {
              const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as Record<string, unknown> | undefined;
              if (!ev) return { status: 404 as const, code: 'EVENT_NOT_FOUND', message: 'Event not found' };
              if (Date.parse(String(ev.event_date)) <= Date.now()) {
                return { status: 400 as const, code: 'EVENT_ALREADY_STARTED', message: 'This event has already started.' };
              }
              const avail = Number(ev.seats_available);
              if (avail < tickets) {
                return { status: 409 as const, code: 'INSUFFICIENT_SEATS', message: avail === 0 ? 'This event is sold out.' : `Only ${avail} seats left.` };
              }
              db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(tickets, eventId);
              const unitPrice = Number(ev.ticket_price);
              const totalPrice = Math.round(unitPrice * tickets * 100) / 100;
              const info = db
                .prepare('INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status) VALUES (?, ?, ?, ?, ?, ?)')
                .run(authUser.id, eventId, tickets, unitPrice, totalPrice, 'confirmed');
              const row = db
                .prepare(
                  `SELECT b.*, e.event_code, e.name as event_name, e.venue as event_venue,
                          e.category as event_category, e.event_date, e.ticket_price as event_ticket_price
                   FROM bookings b INNER JOIN events e ON e.id = b.event_id WHERE b.id = ?`,
                )
                .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
              return { status: 201 as const, booking: mapBooking(row), seatsAvailable: avail - tickets };
            });
            if (result.status !== 201) return sendError(res, result.status, result.code, result.message);
            return sendJson(res, 201, { booking: result.booking, seatsAvailable: result.seatsAvailable });
          }

          if (method === 'GET' && pathname === '/bookings/me') {
            const rows = db
              .prepare(
                `SELECT b.*, e.event_code, e.name as event_name, e.venue as event_venue,
                        e.category as event_category, e.event_date, e.ticket_price as event_ticket_price
                 FROM bookings b INNER JOIN events e ON e.id = b.event_id
                 WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`,
              )
              .all(authUser.id) as Record<string, unknown>[];
            return sendJson(res, 200, { bookings: rows.map(mapBooking) });
          }

          const cancelMatch = pathname.match(/^\/bookings\/(\d+)\/cancel$/);
          if (method === 'POST' && cancelMatch) {
            const bookingId = Number(cancelMatch[1]);
            const result = inTx(() => {
              const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as Record<string, unknown> | undefined;
              if (!b) return { status: 404 as const, code: 'BOOKING_NOT_FOUND', message: 'Booking not found' };
              if (Number(b.user_id) !== authUser.id) {
                return { status: 403 as const, code: 'BOOKING_FORBIDDEN', message: 'Only the user who made this booking can cancel it.' };
              }
              if (String(b.status) === 'cancelled') {
                return { status: 409 as const, code: 'ALREADY_CANCELLED', message: 'This booking has already been cancelled.' };
              }
              const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(b.event_id)) as Record<string, unknown>;
              if (Date.parse(String(ev.event_date)) <= Date.now()) {
                return { status: 400 as const, code: 'EVENT_ALREADY_STARTED', message: 'Cannot cancel after the event has started.' };
              }
              db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
              db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(Number(b.tickets), Number(b.event_id));
              const row = db
                .prepare(
                  `SELECT b.*, e.event_code, e.name as event_name, e.venue as event_venue,
                          e.category as event_category, e.event_date, e.ticket_price as event_ticket_price
                   FROM bookings b INNER JOIN events e ON e.id = b.event_id WHERE b.id = ?`,
                )
                .get(bookingId) as Record<string, unknown>;
              return { status: 200 as const, booking: mapBooking(row) };
            });
            if (result.status !== 200) return sendError(res, result.status, result.code, result.message);
            return sendJson(res, 200, { booking: result.booking });
          }

          return sendError(res, 404, 'ROUTE_NOT_FOUND', 'API endpoint not found');
        } catch (err) {
          console.error('Preview API error:', err);
          return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'Something went wrong. Please try again later.');
        }
      });
    },
  };
}

export default defineConfig(() => {
  const apiTarget = process.env.VITE_API_TARGET?.trim();

  return {
    root: path.resolve(__dirname, 'frontend'),
    plugins: [react(), tailwindcss(), ...(!apiTarget ? [createPreviewApiPlugin()] : [])],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'frontend/src'),
      },
    },
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      ...(apiTarget
        ? {
            proxy: {
              '/api': {
                target: apiTarget,
                changeOrigin: true,
              },
            },
          }
        : {}),
    },
  };
});
