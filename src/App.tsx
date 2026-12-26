import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ExternalLink, Loader2 } from 'lucide-react';
import { auth, getStandaloneUrl, signInWithGoogle, signOutUser } from './firebase';
import { useTrips } from './hooks/useTrips';
import type { NewTripInput, TripInvite } from './types';
import { Navbar } from './components/Navbar';
import { LandingStudio } from './components/LandingStudio';
import { TripHub } from './components/TripHub';
import { TripWorkspace } from './components/TripWorkspace';
import { CreateTripModal } from './components/CreateTripModal';

function readTripIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const val = params.get('trip');
  return val && val.trim().length > 0 ? val.trim() : null;
}

function setTripIdInUrl(tripId: string | null) {
  const url = new URL(window.location.href);
  if (tripId) {
    url.searchParams.set('trip', tripId);
  } else {
    url.searchParams.delete('trip');
  }
  window.history.replaceState({}, '', url.toString());
}

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    needsExternalBrowser: boolean;
    standaloneUrl: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [selectedTripId, setSelectedTripId] = useState<string | null>(() => readTripIdFromUrl());
  const [showNewTripModal, setShowNewTripModal] = useState(false);
  const [submittingTrip, setSubmittingTrip] = useState(false);
  const [joiningTripId, setJoiningTripId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
      if (current) {
        setAuthBanner(null);
      }
    });
    return () => unsub();
  }, []);

  const {
    trips,
    invites,
    loading: tripsLoading,
    error: tripsError,
    createTrip,
    sendInvites,
    revokeInvite,
    removeMember,
    joinTrip,
    declineInvite,
    leaveTrip,
    deleteTrip,
  } = useTrips(user);

  const openTrip = useCallback((tripId: string | null) => {
    setSelectedTripId(tripId);
    setTripIdInUrl(tripId);
    setActionError(null);
  }, []);

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    setActionError(null);
    try {
      const result = await signInWithGoogle();
      if (result.user) {
        setAuthBanner(null);
        return result.user;
      }
      if (result.message) {
        setAuthBanner({
          message: result.message,
          needsExternalBrowser: result.needsExternalBrowser,
          standaloneUrl: result.standaloneUrl || getStandaloneUrl(),
        });
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    openTrip(null);
  }, [openTrip]);

  const handleCreateTrip = useCallback(
    async (input: NewTripInput) => {
      setActionError(null);
      setSubmittingTrip(true);
      try {
        let activeUser = auth.currentUser;
        if (!activeUser) {
          activeUser = await handleSignIn();
          if (!activeUser) return;
        }
        const tripId = await createTrip(activeUser, input);
        setShowNewTripModal(false);
        openTrip(tripId);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to create trip.');
      } finally {
        setSubmittingTrip(false);
      }
    },
    [createTrip, handleSignIn, openTrip],
  );

  const handleJoinInvite = useCallback(
    async (invite: TripInvite) => {
      if (!user) return;
      setActionError(null);
      setJoiningTripId(invite.tripId);
      try {
        await joinTrip(user, invite);
        openTrip(invite.tripId);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not join trip.');
      } finally {
        setJoiningTripId(null);
      }
    },
    [user, joinTrip, openTrip],
  );

  const handleDeclineInvite = useCallback(
    async (invite: TripInvite) => {
      setActionError(null);
      setJoiningTripId(invite.tripId);
      try {
        await declineInvite(invite);
        if (selectedTripId === invite.tripId) openTrip(null);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not decline invitation.');
      } finally {
        setJoiningTripId(null);
      }
    },
    [declineInvite, selectedTripId, openTrip],
  );

  const activeTrip = selectedTripId ? trips.find((t) => t.id === selectedTripId) ?? null : null;
  const linkedInvite = selectedTripId ? invites.find((i) => i.tripId === selectedTripId) ?? null : null;
  const linkedUnknown = Boolean(user && !tripsLoading && selectedTripId && !activeTrip && !linkedInvite);

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        onGoHome={() => openTrip(null)}
        onOpenNewTrip={() => setShowNewTripModal(true)}
        onSignIn={() => {
          void handleSignIn();
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
        signingIn={signingIn}
      />

      <main className="main-content">
        {authBanner && (
          <div className="banner banner-warn" role="alert">
            <span>{authBanner.message}</span>
            {authBanner.needsExternalBrowser && (
              <a
                href={authBanner.standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <span>Open in Browser to Sign In</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        )}

        {(actionError || tripsError) && (
          <div className="banner banner-error" role="alert">
            <span>{actionError || tripsError}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActionError(null)}>
              Dismiss
            </button>
          </div>
        )}

        {!authReady ? (
          <div className="loading-center">
            <Loader2 className="spin" size={20} />
            <span>Loading Wayfare…</span>
          </div>
        ) : !user ? (
          <LandingStudio
            onStartTrip={handleCreateTrip}
            submitting={submittingTrip || signingIn}
            linkedTripId={selectedTripId}
            onSignInForLinkedTrip={() => {
              void handleSignIn();
            }}
          />
        ) : linkedInvite ? (
          <div className="card" style={{ maxWidth: 640, margin: '28px auto', textAlign: 'center' }}>
            <h1 style={{ fontSize: '1.85rem', marginBottom: 8 }}>You&apos;re invited to {linkedInvite.tripTitle}</h1>
            <p style={{ color: 'var(--ink-secondary)', marginBottom: 20 }}>
              {linkedInvite.ownerName} invited <strong>{user.email}</strong> to collaborate on{' '}
              <strong>{linkedInvite.tripDestination}</strong>.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleDeclineInvite(linkedInvite)}
                disabled={joiningTripId === linkedInvite.tripId}
              >
                Decline
              </button>
              <button
                id="deep-link-join-btn"
                type="button"
                className="btn btn-primary"
                onClick={() => handleJoinInvite(linkedInvite)}
                disabled={joiningTripId === linkedInvite.tripId}
              >
                {joiningTripId === linkedInvite.tripId ? 'Joining…' : 'Accept & Join Trip'}
              </button>
            </div>
          </div>
        ) : activeTrip ? (
          <TripWorkspace
            user={user}
            trip={activeTrip}
            onBack={() => openTrip(null)}
            onSendInvites={(trip, emails) => sendInvites(user, trip, emails)}
            onRevokeInvite={(inviteId) => revokeInvite(inviteId)}
            onRemoveMember={(trip, targetUid) => removeMember(trip, targetUid)}
            onLeaveTrip={async (trip) => {
              await leaveTrip(user, trip);
              openTrip(null);
            }}
            onDeleteTrip={async (tripId) => {
              await deleteTrip(user, tripId);
              openTrip(null);
            }}
          />
        ) : (
          <>
            {linkedUnknown && (
              <div className="banner banner-warn" role="status">
                <span>
                  You don&apos;t have access to that shared trip link with <strong>{user.email}</strong>. Ask the trip organizer to invite this email address.
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openTrip(null)}>
                  Dismiss
                </button>
              </div>
            )}
            <TripHub
              user={user}
              trips={trips}
              invites={invites}
              loading={tripsLoading}
              onSelectTrip={(id) => openTrip(id)}
              onOpenNewTrip={() => setShowNewTripModal(true)}
              onJoinInvite={handleJoinInvite}
              onDeclineInvite={handleDeclineInvite}
              joiningTripId={joiningTripId}
            />
          </>
        )}
      </main>

      <footer className="footer">
        Wayfare — Collaborative group trip planning for invited travelers.
      </footer>

      {showNewTripModal && (
        <CreateTripModal
          onClose={() => setShowNewTripModal(false)}
          onCreate={handleCreateTrip}
          submitting={submittingTrip}
        />
      )}
    </div>
  );
};
