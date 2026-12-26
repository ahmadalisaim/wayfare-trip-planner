import React, { useEffect, useState } from 'react';
import { Copy, LogOut, MailPlus, Shield, Trash2, UserMinus, X } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { Trip, TripInvite, TripMember } from '../types';
import { initials, normalizeEmailList } from '../utils/balances';

interface TravelersTabProps {
  user: User;
  trip: Trip;
  members: TripMember[];
  onSendInvites: (emails: string[]) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onLeaveTrip: () => Promise<void>;
  onDeleteTrip: () => Promise<void>;
}

export const TravelersTab: React.FC<TravelersTabProps> = ({
  user,
  trip,
  members,
  onSendInvites,
  onRevokeInvite,
  onRemoveMember,
  onLeaveTrip,
  onDeleteTrip,
}) => {
  const isOwner = trip.ownerId === user.uid;
  const [tripInvites, setTripInvites] = useState<TripInvite[]>([]);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOwner) {
      setTripInvites([]);
      return;
    }
    const q = query(collection(db, 'tripInvites'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: TripInvite[] = snap.docs
          .filter((d) => String(d.data().tripId ?? '') === trip.id)
          .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            tripId: String(data.tripId ?? trip.id),
            email: String(data.email ?? ''),
            tripTitle: String(data.tripTitle ?? trip.title),
            tripDestination: String(data.tripDestination ?? trip.destination),
            tripStartDate: String(data.tripStartDate ?? trip.startDate),
            tripEndDate: String(data.tripEndDate ?? trip.endDate),
            ownerId: String(data.ownerId ?? trip.ownerId),
            ownerName: String(data.ownerName ?? trip.ownerName),
            createdAt: (data.createdAt as TripInvite['createdAt']) ?? null,
          };
        });
        list.sort((a, b) => a.email.localeCompare(b.email));
        setTripInvites(list);
      },
      () => {
        setTripInvites([]);
      },
    );
    return () => unsub();
  }, [isOwner, trip.id, trip.title, trip.destination, trip.startDate, trip.endDate, trip.ownerId, trip.ownerName]);

  const shareUrl = `${window.location.origin}/?trip=${trip.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const parsed = normalizeEmailList(inviteInput, user.email);
    if (parsed.length === 0) {
      setInviteError('Please enter one or more valid email addresses.');
      return;
    }
    setBusy(true);
    try {
      await onSendInvites(parsed);
      setInviteInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveInvite = async (inviteId: string) => {
    setBusy(true);
    try {
      await onRevokeInvite(inviteId);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${trip.title}" and all its stops, packing items, and expenses? This cannot be undone.`)) {
      return;
    }
    setBusy(true);
    try {
      await onDeleteTrip();
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!window.confirm(`Leave "${trip.title}"? You will need a new invite to rejoin.`)) {
      return;
    }
    setBusy(true);
    try {
      await onLeaveTrip();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tab-grid">
      <div className="tab-stack">
        <div className="card card-compact">
          <h3 style={{ fontSize: '1.2rem', marginBottom: 12 }}>
            Travelers ({members.length || trip.memberIds.length})
          </h3>
          {members.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
              Syncing member profiles…
            </p>
          ) : (
            members.map((m) => (
              <div key={m.uid} className="member-row">
                <div className="balance-person">
                  {m.photoURL ? (
                    <img src={m.photoURL} alt="" className="avatar avatar-lg" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="avatar avatar-lg" aria-hidden="true">
                      {initials(m.displayName)}
                    </span>
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {m.displayName}
                      {m.uid === user.uid && (
                        <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}> (you)</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Shield size={12} />
                      <span>{m.role === 'owner' ? 'Organizer' : 'Traveler'}</span>
                    </div>
                  </div>
                </div>
                {isOwner && m.uid !== trip.ownerId && (
                  <button
                    id={`remove-member-${m.uid}`}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onRemoveMember(m.uid)}
                    disabled={busy}
                  >
                    <UserMinus size={14} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {isOwner && (
          <div className="card card-compact">
            <h3 style={{ fontSize: '1.2rem', marginBottom: 8 }}>
              Pending email invitations ({tripInvites.length})
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              Only you and each invited traveler can see their own invitation. Once they sign in with Google, they can accept and join.
            </p>

            {tripInvites.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>No pending invitations.</p>
            ) : (
              tripInvites.map((invite) => (
                <div key={invite.id} className="invite-email-row">
                  <span className="mono" style={{ fontSize: '0.84rem' }}>{invite.email}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => handleRemoveInvite(invite.id)}
                    disabled={busy}
                    aria-label={`Revoke invite for ${invite.email}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <aside className="tab-stack">
        <div className="card card-compact">
          <h3 style={{ fontSize: '1.15rem', marginBottom: 8 }}>Share trip link</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginBottom: 12 }}>
            Send this link to invited friends after adding their email below.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              readOnly
              value={shareUrl}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-subtle)',
                fontSize: '0.78rem',
                fontFamily: 'var(--font-mono)',
              }}
            />
            <button
              id="copy-share-link-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleCopyLink}
            >
              <Copy size={14} />
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {isOwner && (
          <div className="card card-compact">
            <h3 style={{ fontSize: '1.15rem', marginBottom: 10 }}>Invite friends by email</h3>
            {inviteError && (
              <div className="banner banner-error" role="alert" style={{ marginBottom: 10 }}>
                <span>{inviteError}</span>
              </div>
            )}
            <form className="form-grid" onSubmit={handleAddInvites}>
              <div className="field">
                <label htmlFor="invite-emails-input">Google Account email(s)</label>
                <input
                  id="invite-emails-input"
                  type="text"
                  placeholder="friend@gmail.com"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                />
              </div>
              <button
                id="send-invites-btn"
                type="submit"
                className="btn btn-primary"
                disabled={busy}
              >
                <MailPlus size={15} />
                <span>Send Invitations</span>
              </button>
            </form>
          </div>
        )}

        <div className="card card-compact">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 8 }}>
            {isOwner ? 'Danger zone' : 'Membership'}
          </h3>
          {isOwner ? (
            <button
              id="delete-trip-btn"
              type="button"
              className="btn btn-danger btn-sm"
              onClick={handleDelete}
              disabled={busy}
            >
              <Trash2 size={14} />
              <span>Delete this trip</span>
            </button>
          ) : (
            <button
              id="leave-trip-btn"
              type="button"
              className="btn btn-danger btn-sm"
              onClick={handleLeave}
              disabled={busy}
            >
              <LogOut size={14} />
              <span>Leave this trip</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
