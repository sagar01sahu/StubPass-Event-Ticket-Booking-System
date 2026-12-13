import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { StubPassLogo } from './StubPassLogo.tsx';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFB81C] rounded ${
      isActive ? 'text-[#FFB81C]' : 'text-[#E7E5F2] hover:text-white'
    }`;

  return (
    <header className="bg-[#1E1242] text-white sticky top-0 z-30 shadow-xs">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <Link
          to="/events"
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFB81C] rounded"
          aria-label="StubPass Home"
        >
          <StubPassLogo size="sm" />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7">
          <NavLink to="/events" className={navLinkClass}>
            Events
          </NavLink>
          <NavLink to="/bookings" className={navLinkClass}>
            My Bookings
          </NavLink>
          {user.role === 'admin' && (
            <NavLink to="/admin/events" className={navLinkClass}>
              Manage events
            </NavLink>
          )}
          <div className="flex items-center gap-2 text-sm text-[#D6D3E6] pl-1">
            <span className="truncate max-w-[120px] font-medium">{firstName}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-sm font-medium text-[#E7E5F2] hover:text-[#FFB81C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFB81C] rounded"
            >
              Log out
            </button>
          </div>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFB81C]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/10 bg-[#1A0F3B] px-4 py-4 space-y-1"
        >
          <NavLink
            to="/events"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block px-3 py-2.5 rounded-lg text-sm font-semibold ${
                isActive ? 'text-[#FFB81C] bg-white/5' : 'text-[#E7E5F2] hover:bg-white/5'
              }`
            }
          >
            Events
          </NavLink>
          <NavLink
            to="/bookings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block px-3 py-2.5 rounded-lg text-sm font-semibold ${
                isActive ? 'text-[#FFB81C] bg-white/5' : 'text-[#E7E5F2] hover:bg-white/5'
              }`
            }
          >
            My Bookings
          </NavLink>
          {user.role === 'admin' && (
            <NavLink
              to="/admin/events"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded-lg text-sm font-semibold ${
                  isActive ? 'text-[#FFB81C] bg-white/5' : 'text-[#E7E5F2] hover:bg-white/5'
                }`
              }
            >
              Manage events
            </NavLink>
          )}
          <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between px-3">
            <span className="text-sm text-[#D6D3E6] font-medium truncate">{user.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-sm font-semibold text-[#FFB81C] hover:underline py-1"
            >
              Log out
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
