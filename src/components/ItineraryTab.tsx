import React, { useMemo, useState } from 'react';
import { Clock, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ItineraryStop, NewStopInput, StopCategory, Trip } from '../types';
import { formatMajorEstimate, generateTripDays } from '../utils/balances';

interface ItineraryTabProps {
  user: User;
  trip: Trip;
  stops: ItineraryStop[];
  onAddStop: (input: NewStopInput) => Promise<void>;
  onUpdateStop: (stopId: string, input: NewStopInput) => Promise<void>;
  onDeleteStop: (stopId: string) => Promise<void>;
}

const CATEGORIES: { value: StopCategory; label: string }[] = [
  { value: 'sightseeing', label: 'Sightseeing' },
  { value: 'food', label: 'Food & Drink' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'transit', label: 'Transit' },
  { value: 'activity', label: 'Activity' },
  { value: 'note', label: 'Note' },
];

export const ItineraryTab: React.FC<ItineraryTabProps> = ({
  user,
  trip,
  stops,
  onAddStop,
  onUpdateStop,
  onDeleteStop,
}) => {
  const days = useMemo(() => generateTripDays(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [dayNumber, setDayNumber] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StopCategory>('sightseeing');
  const [startTime, setStartTime] = useState('');
  const [location, setLocation] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('sightseeing');
    setStartTime('');
    setLocation('');
    setEstimatedCost('');
    setNotes('');
    if (selectedDay !== 'all') {
      setDayNumber(selectedDay);
    }
  };

  const startEdit = (stop: ItineraryStop) => {
    setEditingId(stop.id);
    setDayNumber(stop.dayNumber);
    setTitle(stop.title);
    setCategory(stop.category);
    setStartTime(stop.startTime);
    setLocation(stop.location);
    setEstimatedCost(stop.estimatedCost > 0 ? String(stop.estimatedCost) : '');
    setNotes(stop.notes);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const parsedCost = Number(estimatedCost);
    const payload: NewStopInput = {
      dayNumber,
      title: title.trim(),
      category,
      startTime: startTime.trim(),
      location: location.trim(),
      notes: notes.trim(),
      estimatedCost: Number.isFinite(parsedCost) && parsedCost > 0 ? parsedCost : 0,
    };

    try {
      if (editingId) {
        await onUpdateStop(editingId, payload);
      } else {
        await onAddStop(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const groupedByDay = useMemo(() => {
    const map = new Map<number, ItineraryStop[]>();
    for (const s of stops) {
      if (selectedDay !== 'all' && s.dayNumber !== selectedDay) continue;
      const list = map.get(s.dayNumber) ?? [];
      list.push(s);
      map.set(s.dayNumber, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [stops, selectedDay]);

  const isOwner = trip.ownerId === user.uid;

  return (
    <div className="tab-grid">
      <div>
        <div className="day-strip" role="tablist" aria-label="Filter itinerary by day">
          <button
            id="day-filter-all"
            type="button"
            className={`day-pill ${selectedDay === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedDay('all')}
          >
            All days ({stops.length})
          </button>
          {days.map((d) => {
            const count = stops.filter((s) => s.dayNumber === d.dayNumber).length;
            return (
              <button
                key={d.dayNumber}
                id={`day-filter-${d.dayNumber}`}
                type="button"
                className={`day-pill ${selectedDay === d.dayNumber ? 'active' : ''}`}
                onClick={() => {
                  setSelectedDay(d.dayNumber);
                  if (!editingId) setDayNumber(d.dayNumber);
                }}
              >
                {d.shortLabel}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {groupedByDay.length === 0 ? (
          <div className="empty-state">
            <h3>{selectedDay === 'all' ? 'No stops planned yet' : `No stops for Day ${selectedDay}`}</h3>
            <p>Add flights, hotels, restaurants, or sightseeing stops using the form to build your schedule.</p>
          </div>
        ) : (
          groupedByDay.map(([dNum, dayStops]) => {
            const dayInfo = days.find((d) => d.dayNumber === dNum);
            const heading = dayInfo ? dayInfo.longLabel : `Day ${dNum}`;
            return (
              <div key={dNum} className="day-group">
                <h3 className="day-group-title">
                  <span>{heading}</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }}>
                    {dayStops.length} {dayStops.length === 1 ? 'stop' : 'stops'}
                  </span>
                </h3>
                {dayStops.map((stop) => {
                  const canDelete = isOwner || stop.createdBy === user.uid;
                  return (
                    <div key={stop.id} className="stop-card">
                      <div className="stop-time">
                        {stop.startTime ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} />
                            {stop.startTime}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>Anytime</span>
                        )}
                      </div>
                      <div>
                        <div className="stop-title">{stop.title}</div>
                        <div className="stop-meta">
                          <span className={`chip chip-${stop.category}`}>{stop.category}</span>
                          {stop.location && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <MapPin size={12} />
                              {stop.location}
                            </span>
                          )}
                          {stop.estimatedCost > 0 && (
                            <span className="mono" style={{ fontWeight: 600 }}>
                              ~{formatMajorEstimate(stop.estimatedCost, trip.currency)}
                            </span>
                          )}
                          <span style={{ color: 'var(--ink-muted)' }}>Added by {stop.createdByName}</span>
                        </div>
                        {stop.notes && <p className="stop-notes">{stop.notes}</p>}
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          id={`edit-stop-${stop.id}`}
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => startEdit(stop)}
                          aria-label={`Edit ${stop.title}`}
                        >
                          <Pencil size={15} />
                        </button>
                        {canDelete && (
                          <button
                            id={`delete-stop-${stop.id}`}
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => onDeleteStop(stop.id)}
                            aria-label={`Delete ${stop.title}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      <aside className="card card-compact">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.2rem' }}>{editingId ? 'Edit stop' : 'Add a stop'}</h3>
          {editingId && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
              <X size={14} /> Cancel
            </button>
          )}
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="stop-day">Day</label>
              <select
                id="stop-day"
                value={dayNumber}
                onChange={(e) => setDayNumber(Number(e.target.value))}
              >
                {days.map((d) => (
                  <option key={d.dayNumber} value={d.dayNumber}>
                    {d.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="stop-time">Time (optional)</label>
              <input
                id="stop-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="stop-title">Stop title</label>
            <input
              id="stop-title"
              type="text"
              maxLength={140}
              placeholder="Sunset boat ride off Capri"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="stop-category">Category</label>
              <select
                id="stop-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as StopCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="stop-cost">Est. cost ({trip.currency})</label>
              <input
                id="stop-cost"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="stop-location">Location (optional)</label>
            <input
              id="stop-location"
              type="text"
              maxLength={200}
              placeholder="Marina Grande, Capri"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="stop-notes">Notes (optional)</label>
            <textarea
              id="stop-notes"
              rows={3}
              maxLength={1500}
              placeholder="Confirmation number, dress code, or tips…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            id="save-stop-btn"
            type="submit"
            className="btn btn-primary"
            disabled={saving}
          >
            <Plus size={15} />
            <span>{saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Stop'}</span>
          </button>
        </form>
      </aside>
    </div>
  );
};
