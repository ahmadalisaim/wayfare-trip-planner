import React, { useState } from 'react';
import { CalendarDays, CheckSquare, Receipt, Sparkles } from 'lucide-react';
import type { CurrencyCode, NewTripInput, TripTheme } from '../types';
import { addDaysIso, normalizeEmailList, todayIso } from '../utils/balances';

interface LandingStudioProps {
  onStartTrip: (input: NewTripInput) => Promise<void>;
  submitting: boolean;
  linkedTripId: string | null;
  onSignInForLinkedTrip: () => void;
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

export const LandingStudio: React.FC<LandingStudioProps> = ({
  onStartTrip,
  submitting,
  linkedTripId,
  onSignInForLinkedTrip,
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
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !destination.trim()) {
      setFormError('Please enter both a trip title and destination.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setFormError('End date must be on or after the start date.');
      return;
    }

    await onStartTrip({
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
    <section className="landing-grid">
      <div>
        {linkedTripId && (
          <div className="banner banner-invite" role="status">
            <span>You opened a shared trip link. Sign in with Google to view or accept your invitation.</span>
            <button
              id="landing-join-signin-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onSignInForLinkedTrip}
            >
              Sign in with Google
            </button>
          </div>
        )}

        <div className="hero-visual-wrap">
          <img
            src="/hero-journey.jpg"
            alt="Sunlit Mediterranean coastal cliffside village overlooking calm water with sailboats"
            className="hero-visual"
          />
        </div>

        <h1 className="landing-headline">Plan every day together, split every bill fairly.</h1>
        <p className="landing-sub">
          Wayfare brings your group itinerary, shared packing checklist, and running expense balances into one calm, private space scoped exclusively to invited Google Account travelers.
        </p>

        <div className="feature-list">
          <div className="feature-item">
            <span className="feature-item-icon" aria-hidden="true">
              <CalendarDays size={18} />
            </span>
            <h3>Day-by-day stops</h3>
            <p>Organize flights, stays, dinners, and outings with times, notes, and estimated costs.</p>
          </div>
          <div className="feature-item">
            <span className="feature-item-icon" aria-hidden="true">
              <CheckSquare size={18} />
            </span>
            <h3>Shared packing list</h3>
            <p>Assign group gear, track quantities, and check items off together in real time.</p>
          </div>
          <div className="feature-item">
            <span className="feature-item-icon" aria-hidden="true">
              <Receipt size={18} />
            </span>
            <h3>Auto-split balances</h3>
            <p>Log expenses equally or exactly and see simplified settle-up transfers instantly.</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: '1.55rem', marginBottom: 4 }}>Start a trip</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            Fill in your trip details and invite friends by Google Account email. You&apos;ll sign in with Google when saving.
          </p>
        </div>

        {formError && (
          <div className="banner banner-error" role="alert" style={{ marginBottom: 14 }}>
            <span>{formError}</span>
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="landing-trip-title">Trip title</label>
            <input
              id="landing-trip-title"
              type="text"
              maxLength={100}
              placeholder="Amalfi Coast Escape"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="landing-trip-destination">Destination</label>
            <input
              id="landing-trip-destination"
              type="text"
              maxLength={120}
              placeholder="Positano & Capri, Italy"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              required
            />
          </div>

          <div className="form-row-3">
            <div className="field">
              <label htmlFor="landing-trip-start">Start date</label>
              <input
                id="landing-trip-start"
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
              <label htmlFor="landing-trip-end">End date</label>
              <input
                id="landing-trip-end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="landing-trip-currency">Currency</label>
              <select
                id="landing-trip-currency"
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
            <label htmlFor="landing-trip-invites">Invite friends (Google Account emails)</label>
            <input
              id="landing-trip-invites"
              type="text"
              placeholder="alex@gmail.com, maya@gmail.com"
              value={emailsRaw}
              onChange={(e) => setEmailsRaw(e.target.value)}
            />
            <span className="field-hint">Separate emails with commas or spaces. You can invite more travelers later.</span>
          </div>

          <div className="field">
            <label htmlFor="landing-trip-notes">Trip overview (optional)</label>
            <textarea
              id="landing-trip-notes"
              rows={2}
              maxLength={1000}
              placeholder="Ferry notes, neighborhood ideas, or pace for the trip…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Card theme</label>
            <div className="theme-picker" role="radiogroup" aria-label="Trip theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  id={`landing-theme-${t.id}`}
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

          <button
            id="landing-create-trip-btn"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 18px', marginTop: 4 }}
            disabled={submitting}
          >
            <Sparkles size={16} />
            <span>{submitting ? 'Creating trip…' : 'Create Trip & Continue with Google'}</span>
          </button>
        </form>
      </div>
    </section>
  );
};
