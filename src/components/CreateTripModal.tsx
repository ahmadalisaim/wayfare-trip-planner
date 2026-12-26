import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { CurrencyCode, NewTripInput, TripTheme } from '../types';
import { addDaysIso, normalizeEmailList, todayIso } from '../utils/balances';

interface CreateTripModalProps {
  onClose: () => void;
  onCreate: (input: NewTripInput) => Promise<void>;
  submitting: boolean;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'];
const THEMES: { id: TripTheme; label: string; color: string }[] = [
  { id: 'coastal', label: 'Coastal', color: '#1b4d3e' },
  { id: 'terracotta', label: 'Terracotta', color: '#c2593f' },
  { id: 'alpine', label: 'Alpine', color: '#35506b' },
  { id: 'botanical', label: 'Botanical', color: '#3c6b42' },
  { id: 'sandstone', label: 'Sandstone', color: '#9a7140' },
  { id: 'twilight', label: 'Twilight', color: '#414c66' },
];

export const CreateTripModal: React.FC<CreateTripModalProps> = ({
  onClose,
  onCreate,
  submitting,
}) => {
  const defaultStart = addDaysIso(todayIso(), 14);
  const defaultEnd = addDaysIso(defaultStart, 5);

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [theme, setTheme] = useState<TripTheme>('coastal');
  const [description, setDescription] = useState('');
  const [emailsRaw, setEmailsRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !destination.trim()) {
      setError('Trip title and destination are required.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }

    await onCreate({
      title: title.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      currency,
      description: description.trim(),
      theme,
      invitedEmails: normalizeEmailList(emailsRaw),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-trip-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="new-trip-modal-title" style={{ fontSize: '1.5rem' }}>
            Create a new trip
          </h2>
          <button
            id="close-new-trip-modal-btn"
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="banner banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="modal-trip-title">Trip title</label>
            <input
              id="modal-trip-title"
              type="text"
              maxLength={100}
              placeholder="Kyoto Autumn Week"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="modal-trip-destination">Destination</label>
            <input
              id="modal-trip-destination"
              type="text"
              maxLength={120}
              placeholder="Kyoto & Nara, Japan"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              required
            />
          </div>

          <div className="form-row-3">
            <div className="field">
              <label htmlFor="modal-trip-start">Start date</label>
              <input
                id="modal-trip-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="modal-trip-end">End date</label>
              <input
                id="modal-trip-end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="modal-trip-currency">Currency</label>
              <select
                id="modal-trip-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="modal-trip-invites">Invite friends by Google Account email</label>
            <input
              id="modal-trip-invites"
              type="text"
              placeholder="sam@gmail.com, priya@gmail.com"
              value={emailsRaw}
              onChange={(e) => setEmailsRaw(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="modal-trip-notes">Overview (optional)</label>
            <textarea
              id="modal-trip-notes"
              rows={2}
              maxLength={1000}
              placeholder="Lodging area, goals, or travel notes…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Card theme</label>
            <div className="theme-picker">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  id={`modal-theme-${t.id}`}
                  type="button"
                  className={`theme-swatch ${theme === t.id ? 'active' : ''}`}
                  style={{ backgroundColor: t.color }}
                  title={t.label}
                  aria-label={t.label}
                  onClick={() => setTheme(t.id)}
                />
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              id="modal-create-trip-submit"
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Creating…' : 'Create Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
