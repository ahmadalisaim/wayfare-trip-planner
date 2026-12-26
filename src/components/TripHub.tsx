import React from 'react';
import { Calendar, Check, Loader2, Mail, MapPin, Plus, Users, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Trip, TripInvite } from '../types';
import { formatDateRange } from '../utils/balances';

interface TripHubProps {
  user: User;
  trips: Trip[];
  invites: TripInvite[];
  loading: boolean;
  onSelectTrip: (tripId: string) => void;
  onOpenNewTrip: () => void;
  onJoinInvite: (invite: TripInvite) => Promise<void>;
  onDeclineInvite: (invite: TripInvite) => Promise<void>;
  joiningTripId: string | null;
}

export const TripHub: React.FC<TripHubProps> = ({
  user,
  trips,
  invites,
  loading,
  onSelectTrip,
  onOpenNewTrip,
  onJoinInvite,
  onDeclineInvite,
  joiningTripId,
}) => {
  if (loading) {
    return (
      <div className="loading-center">
        <Loader2 className="spin" size={20} />
        <span>Loading your trips…</span>
      </div>
    );
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Your Trips</h1>
          <p className="section-subtitle">
            Collaborate on shared itineraries, packing lists, and expenses with your group.
          </p>
        </div>
        <button
          id="hub-new-trip-btn"
          type="button"
          className="btn btn-primary"
          onClick={onOpenNewTrip}
        >
          <Plus size={16} />
          <span>New Trip</span>
        </button>
      </div>

      {invites.length > 0 && (
        <section className="invites-section" aria-label="Pending trip invitations">
          <h2 style={{ fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Mail size={18} color="var(--brand-pine)" />
            <span>Pending invitations ({invites.length})</span>
          </h2>
          {invites.map((invite) => (
            <div key={invite.id} className="invite-card">
              <div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: 4 }}>{invite.tripTitle}</h3>
                <div className="trip-card-meta" style={{ gap: 14, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={14} /> {invite.tripDestination}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={14} /> {formatDateRange(invite.tripStartDate, invite.tripEndDate)}
                  </span>
                  <span>Invited by {invite.ownerName}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  id={`decline-invite-${invite.tripId}`}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onDeclineInvite(invite)}
                  disabled={joiningTripId === invite.tripId}
                >
                  <X size={14} />
                  <span>Decline</span>
                </button>
                <button
                  id={`join-invite-${invite.tripId}`}
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onJoinInvite(invite)}
                  disabled={joiningTripId === invite.tripId}
                >
                  <Check size={14} />
                  <span>{joiningTripId === invite.tripId ? 'Joining…' : 'Join Trip'}</span>
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {trips.length === 0 ? (
        <div className="empty-state">
          <h3>No trips yet</h3>
          <p>
            Create your first group trip to start mapping stops, assigning packing items, and inviting friends by email.
          </p>
          <button
            id="empty-new-trip-btn"
            type="button"
            className="btn btn-primary"
            onClick={onOpenNewTrip}
          >
            <Plus size={16} />
            <span>Create your first trip</span>
          </button>
        </div>
      ) : (
        <div className="trip-grid">
          {trips.map((trip) => {
            const isOwner = trip.ownerId === user.uid;
            return (
              <button
                key={trip.id}
                id={`trip-card-${trip.id}`}
                type="button"
                className="trip-card"
                onClick={() => onSelectTrip(trip.id)}
              >
                <div className={`trip-card-band theme-${trip.theme}`}>
                  <span className="trip-card-badge">{isOwner ? 'Organizer' : 'Member'}</span>
                  <span className="trip-card-badge mono">{trip.currency}</span>
                </div>
                <div className="trip-card-body">
                  <div className="trip-card-title">{trip.title}</div>
                  <div className="trip-card-meta">
                    <MapPin size={14} />
                    <span>{trip.destination}</span>
                  </div>
                  <div className="trip-card-meta">
                    <Calendar size={14} />
                    <span>{formatDateRange(trip.startDate, trip.endDate)}</span>
                  </div>
                  <div className="trip-card-footer">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Users size={14} />
                      {trip.memberIds.length} {trip.memberIds.length === 1 ? 'traveler' : 'travelers'}
                    </span>
                    <span>By {trip.ownerName}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
