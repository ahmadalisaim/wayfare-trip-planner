import React from 'react';
import { Compass, LogOut, Plus } from 'lucide-react';
import type { User } from 'firebase/auth';
import { initials } from '../utils/balances';

interface NavbarProps {
  user: User | null;
  onGoHome: () => void;
  onOpenNewTrip: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  signingIn: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  onGoHome,
  onOpenNewTrip,
  onSignIn,
  onSignOut,
  signingIn,
}) => {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button id="nav-brand-btn" type="button" className="brand" onClick={onGoHome}>
          <span className="brand-mark" aria-hidden="true">
            <Compass size={19} strokeWidth={2.2} />
          </span>
          <span>Wayfare</span>
        </button>

        <div className="nav-actions">
          {user ? (
            <>
              <button
                id="nav-new-trip-btn"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onOpenNewTrip}
              >
                <Plus size={15} />
                <span>New Trip</span>
              </button>
              <div className="user-pill" title={user.email ?? ''}>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="avatar" aria-hidden="true">
                    {initials(user.displayName || user.email || 'T')}
                  </span>
                )}
                <span className="user-name-label">
                  {user.displayName || user.email?.split('@')[0] || 'Traveler'}
                </span>
              </div>
              <button
                id="nav-signout-btn"
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onSignOut}
                aria-label="Sign out"
              >
                <LogOut size={15} />
                <span className="user-name-label">Sign out</span>
              </button>
            </>
          ) : (
            <button
              id="nav-signin-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onSignIn}
              disabled={signingIn}
            >
              {signingIn ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
