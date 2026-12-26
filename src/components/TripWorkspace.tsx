import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  CheckSquare,
  Copy,
  Loader2,
  MapPin,
  Receipt,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Trip } from '../types';
import { formatDateRange } from '../utils/balances';
import { useTripData } from '../hooks/useTripData';
import { ItineraryTab } from './ItineraryTab';
import { PackingTab } from './PackingTab';
import { ExpensesTab } from './ExpensesTab';
import { TravelersTab } from './TravelersTab';

interface TripWorkspaceProps {
  user: User;
  trip: Trip;
  onBack: () => void;
  onSendInvites: (trip: Trip, emails: string[]) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onRemoveMember: (trip: Trip, targetUid: string) => Promise<void>;
  onLeaveTrip: (trip: Trip) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
}

type WorkspaceTab = 'itinerary' | 'packing' | 'expenses' | 'travelers';

export const TripWorkspace: React.FC<TripWorkspaceProps> = ({
  user,
  trip,
  onBack,
  onSendInvites,
  onRevokeInvite,
  onRemoveMember,
  onLeaveTrip,
  onDeleteTrip,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('itinerary');
  const [copiedLink, setCopiedLink] = useState(false);

  const {
    members,
    stops,
    packingItems,
    expenses,
    loading,
    addStop,
    updateStop,
    deleteStop,
    addPackingItem,
    togglePackingItem,
    deletePackingItem,
    addExpense,
    deleteExpense,
  } = useTripData(user, trip);

  const packedCount = packingItems.filter((i) => i.packed).length;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?trip=${trip.id}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div>
      <header className={`workspace-header theme-${trip.theme}`}>
        <div className="workspace-top">
          <button id="workspace-back-btn" type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={14} />
            <span>All Trips</span>
          </button>
          <button
            id="workspace-copy-link-btn"
            type="button"
            className="back-link"
            onClick={handleCopyInvite}
          >
            <Copy size={14} />
            <span>{copiedLink ? 'Link copied!' : 'Copy share link'}</span>
          </button>
        </div>

        <h1 className="workspace-title">{trip.title}</h1>

        <div className="workspace-meta-row">
          <span className="workspace-meta-item">
            <MapPin size={15} />
            {trip.destination}
          </span>
          <span className="workspace-meta-item">
            <Calendar size={15} />
            {formatDateRange(trip.startDate, trip.endDate)}
          </span>
          <span className="workspace-meta-item">
            <Users size={15} />
            {trip.memberIds.length} {trip.memberIds.length === 1 ? 'traveler' : 'travelers'}
          </span>
          <span className="workspace-meta-item mono">{trip.currency}</span>
        </div>

        {trip.description && <p className="workspace-desc">{trip.description}</p>}
      </header>

      <nav className="tabs-bar" aria-label="Trip sections">
        <button
          id="tab-itinerary"
          type="button"
          className={`tab-btn ${activeTab === 'itinerary' ? 'active' : ''}`}
          onClick={() => setActiveTab('itinerary')}
        >
          <CalendarDays size={16} />
          <span>Itinerary</span>
          <span className="tab-count">{stops.length}</span>
        </button>
        <button
          id="tab-packing"
          type="button"
          className={`tab-btn ${activeTab === 'packing' ? 'active' : ''}`}
          onClick={() => setActiveTab('packing')}
        >
          <CheckSquare size={16} />
          <span>Packing List</span>
          <span className="tab-count">
            {packedCount}/{packingItems.length}
          </span>
        </button>
        <button
          id="tab-expenses"
          type="button"
          className={`tab-btn ${activeTab === 'expenses' ? 'active' : ''}`}
          onClick={() => setActiveTab('expenses')}
        >
          <Receipt size={16} />
          <span>Expenses & Balances</span>
          <span className="tab-count">{expenses.length}</span>
        </button>
        <button
          id="tab-travelers"
          type="button"
          className={`tab-btn ${activeTab === 'travelers' ? 'active' : ''}`}
          onClick={() => setActiveTab('travelers')}
        >
          <Users size={16} />
          <span>Travelers & Invites</span>
          <span className="tab-count">{trip.memberIds.length}</span>
        </button>
      </nav>

      {loading ? (
        <div className="loading-center">
          <Loader2 className="spin" size={20} />
          <span>Loading trip workspace…</span>
        </div>
      ) : activeTab === 'itinerary' ? (
        <ItineraryTab
          user={user}
          trip={trip}
          stops={stops}
          onAddStop={(input) => addStop(user, input)}
          onUpdateStop={updateStop}
          onDeleteStop={deleteStop}
        />
      ) : activeTab === 'packing' ? (
        <PackingTab
          user={user}
          trip={trip}
          members={members}
          items={packingItems}
          onAddItem={(input) => addPackingItem(user, input)}
          onToggleItem={(item) => togglePackingItem(user, item)}
          onDeleteItem={deletePackingItem}
        />
      ) : activeTab === 'expenses' ? (
        <ExpensesTab
          user={user}
          trip={trip}
          members={members}
          expenses={expenses}
          onAddExpense={(input) => addExpense(user, input)}
          onDeleteExpense={deleteExpense}
        />
      ) : (
        <TravelersTab
          user={user}
          trip={trip}
          members={members}
          onSendInvites={(emails) => onSendInvites(trip, emails)}
          onRevokeInvite={(inviteId) => onRevokeInvite(inviteId)}
          onRemoveMember={(uid) => onRemoveMember(trip, uid)}
          onLeaveTrip={() => onLeaveTrip(trip)}
          onDeleteTrip={() => onDeleteTrip(trip.id)}
        />
      )}
    </div>
  );
};
