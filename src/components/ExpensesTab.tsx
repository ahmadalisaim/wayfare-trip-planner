import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Expense,
  ExpenseCategory,
  NewExpenseInput,
  SplitType,
  Trip,
  TripMember,
} from '../types';
import {
  calculateBalances,
  computeEqualSplits,
  formatMoney,
  initials,
  todayIso,
} from '../utils/balances';

interface ExpensesTabProps {
  user: User;
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  onAddExpense: (input: NewExpenseInput) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'food', label: 'Food & Dining' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'transit', label: 'Transit & Fuel' },
  { value: 'activities', label: 'Activities' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'other', label: 'Other' },
];

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  user,
  trip,
  members,
  expenses,
  onAddExpense,
  onDeleteExpense,
}) => {
  const effectiveMembers: TripMember[] = useMemo(() => {
    if (members.length > 0) return members;
    return [
      {
        uid: user.uid,
        tripId: trip.id,
        displayName: user.displayName || user.email?.split('@')[0] || 'You',
        photoURL: user.photoURL || '',
        role: trip.ownerId === user.uid ? 'owner' : 'member',
      },
    ];
  }, [members, user, trip.id, trip.ownerId]);

  const { balances, transfers, totalGroupSpendCents, perPersonAverageCents } = useMemo(
    () => calculateBalances(expenses, effectiveMembers, trip.memberIds),
    [expenses, effectiveMembers, trip.memberIds],
  );

  const myBalance = balances.find((b) => b.uid === user.uid)?.netBalanceCents ?? 0;

  const [title, setTitle] = useState('');
  const [amountMajor, setAmountMajor] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [paidByUid, setPaidByUid] = useState(user.uid);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [selectedUids, setSelectedUids] = useState<string[]>(() => effectiveMembers.map((m) => m.uid));
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedUids((prev) => {
      const valid = prev.filter((uid) => effectiveMembers.some((m) => m.uid === uid));
      if (valid.length === 0) return effectiveMembers.map((m) => m.uid);
      return valid;
    });
  }, [effectiveMembers]);

  const toggleParticipant = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Number(amountMajor);
    if (!title.trim()) {
      setFormError('Please enter a description for this expense.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Amount must be greater than zero.');
      return;
    }
    const amountCents = Math.round(parsedAmount * 100);
    if (amountCents > 100000000) {
      setFormError('Amount exceeds the maximum allowed value.');
      return;
    }
    if (selectedUids.length === 0) {
      setFormError('Select at least one traveler to split with.');
      return;
    }

    let splits: Record<string, number> = {};
    if (splitType === 'exact') {
      let sum = 0;
      for (const uid of selectedUids) {
        const val = Number(exactInputs[uid] ?? 0);
        if (!Number.isFinite(val) || val < 0) {
          setFormError('Exact split values must be zero or positive numbers.');
          return;
        }
        const cents = Math.round(val * 100);
        splits[uid] = cents;
        sum += cents;
      }
      if (sum !== amountCents) {
        setFormError(
          `Exact splits total ${formatMoney(sum, trip.currency)}, but expense is ${formatMoney(amountCents, trip.currency)}.`,
        );
        return;
      }
    } else {
      splits = computeEqualSplits(amountCents, selectedUids);
    }

    const payer = effectiveMembers.find((m) => m.uid === paidByUid) ?? effectiveMembers[0];

    setSaving(true);
    try {
      await onAddExpense({
        title: title.trim(),
        category,
        amountCents,
        paidByUid: payer.uid,
        paidByName: payer.displayName,
        splitType: splitType === 'exact' ? 'exact' : 'equal',
        splitBetweenUids: selectedUids,
        splits,
        expenseDate,
        notes: notes.trim(),
      });
      setTitle('');
      setAmountMajor('');
      setNotes('');
      setExactInputs({});
    } finally {
      setSaving(false);
    }
  };

  const handleSettle = async (fromUid: string, fromName: string, toUid: string, toName: string, amountCents: number) => {
    setSaving(true);
    try {
      await onAddExpense({
        title: `Settlement: ${fromName} → ${toName}`,
        category: 'settlement',
        amountCents,
        paidByUid: fromUid,
        paidByName: fromName,
        splitType: 'settlement',
        splitBetweenUids: [toUid],
        splits: { [toUid]: amountCents },
        expenseDate: todayIso(),
        notes: 'Recorded settle-up payment',
      });
    } finally {
      setSaving(false);
    }
  };

  const isOwner = trip.ownerId === user.uid;

  return (
    <div>
      <div className="stats-strip">
        <div className="stat-box">
          <div className="stat-label">Total group spend</div>
          <div className="stat-value">{formatMoney(totalGroupSpendCents, trip.currency)}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Per-traveler average</div>
          <div className="stat-value">{formatMoney(perPersonAverageCents, trip.currency)}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Your running balance</div>
          <div
            className={`stat-value ${
              myBalance > 0 ? 'stat-positive' : myBalance < 0 ? 'stat-negative' : ''
            }`}
          >
            {formatMoney(myBalance, trip.currency, true)}
          </div>
        </div>
      </div>

      <div className="tab-grid">
        <div className="tab-stack">
          <div className="card card-compact">
            <h3 style={{ fontSize: '1.2rem', marginBottom: 10 }}>Running balances</h3>
            {balances.map((b) => (
              <div key={b.uid} className="balance-row">
                <div className="balance-person">
                  {b.photoURL ? (
                    <img src={b.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="avatar" aria-hidden="true">
                      {initials(b.displayName)}
                    </span>
                  )}
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      {b.displayName}
                      {b.uid === user.uid && (
                        <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}> (you)</span>
                      )}
                    </div>
                    <div className="balance-detail mono">
                      Paid {formatMoney(b.totalPaidCents, trip.currency)} · Share{' '}
                      {formatMoney(b.totalOwedCents, trip.currency)}
                    </div>
                  </div>
                </div>
                <div
                  className={`balance-amount ${
                    b.netBalanceCents > 0
                      ? 'stat-positive'
                      : b.netBalanceCents < 0
                        ? 'stat-negative'
                        : ''
                  }`}
                >
                  {b.netBalanceCents === 0
                    ? 'Settled'
                    : formatMoney(b.netBalanceCents, trip.currency, true)}
                </div>
              </div>
            ))}

            <div style={{ marginTop: 16 }}>
              <h4 style={{ fontSize: '0.9rem', fontFamily: 'var(--font-sans)', fontWeight: 700, marginBottom: 8 }}>
                Suggested settle-up transfers
              </h4>
              {transfers.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--positive)', fontSize: '0.88rem' }}>
                  <CheckCircle2 size={16} />
                  <span>Everyone is all settled up.</span>
                </div>
              ) : (
                transfers.map((t, idx) => (
                  <div key={`${t.fromUid}-${t.toUid}-${idx}`} className="transfer-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong>{t.fromName}</strong>
                      <ArrowRight size={14} color="var(--ink-muted)" />
                      <strong>{t.toName}</strong>
                      <span className="mono" style={{ fontWeight: 700, color: 'var(--brand-pine)' }}>
                        {formatMoney(t.amountCents, trip.currency)}
                      </span>
                    </span>
                    <button
                      id={`settle-transfer-${idx}`}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleSettle(t.fromUid, t.fromName, t.toUid, t.toName, t.amountCents)}
                      disabled={saving}
                    >
                      Mark paid
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Expense ledger ({expenses.length})</h3>
            {expenses.length === 0 ? (
              <div className="empty-state">
                <h3>No expenses logged yet</h3>
                <p>Log shared dinners, lodging, transit, or groceries to calculate who owes whom.</p>
              </div>
            ) : (
              expenses.map((exp) => {
                const canDelete = isOwner || exp.createdBy === user.uid;
                const isSettlement = exp.category === 'settlement' || exp.splitType === 'settlement';
                return (
                  <div key={exp.id} className="expense-row">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: 4 }}>
                        {exp.title}
                      </div>
                      <div className="stop-meta">
                        <span className={`chip chip-${exp.category}`}>
                          {isSettlement ? 'Settlement' : exp.category}
                        </span>
                        <span>Paid by {exp.paidByName}</span>
                        <span className="mono">{exp.expenseDate}</span>
                        {!isSettlement && (
                          <span>
                            Split {exp.splitType} ({exp.splitBetweenUids.length})
                          </span>
                        )}
                      </div>
                      {exp.notes && <p className="stop-notes">{exp.notes}</p>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        className="mono"
                        style={{
                          fontWeight: 700,
                          fontSize: '1rem',
                          color: isSettlement ? 'var(--positive)' : 'var(--ink-primary)',
                        }}
                      >
                        {formatMoney(exp.amountCents, trip.currency)}
                      </span>
                      {canDelete && (
                        <button
                          id={`delete-expense-${exp.id}`}
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onDeleteExpense(exp.id)}
                          aria-label={`Delete ${exp.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <aside className="card card-compact">
          <h3 style={{ fontSize: '1.2rem', marginBottom: 14 }}>Log an expense</h3>
          {formError && (
            <div className="banner banner-error" role="alert" style={{ marginBottom: 12 }}>
              <span>{formError}</span>
            </div>
          )}
          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="exp-title">Description</label>
              <input
                id="exp-title"
                type="text"
                maxLength={140}
                placeholder="Dinner at Da Adolfo"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="exp-amount">Amount ({trip.currency})</label>
                <input
                  id="exp-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="120.00"
                  value={amountMajor}
                  onChange={(e) => setAmountMajor(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="exp-date">Date</label>
                <input
                  id="exp-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="exp-category">Category</label>
                <select
                  id="exp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="exp-payer">Paid by</label>
                <select
                  id="exp-payer"
                  value={paidByUid}
                  onChange={(e) => setPaidByUid(e.target.value)}
                >
                  {effectiveMembers.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Split method</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  id="split-equal-btn"
                  type="button"
                  className={`day-pill ${splitType === 'equal' ? 'active' : ''}`}
                  onClick={() => setSplitType('equal')}
                >
                  Equal split
                </button>
                <button
                  id="split-exact-btn"
                  type="button"
                  className={`day-pill ${splitType === 'exact' ? 'active' : ''}`}
                  onClick={() => setSplitType('exact')}
                >
                  Exact amounts
                </button>
              </div>
            </div>

            <div className="field">
              <label>Split between ({selectedUids.length} selected)</label>
              <div className="split-participant-grid">
                {effectiveMembers.map((m) => {
                  const checked = selectedUids.includes(m.uid);
                  return (
                    <div key={m.uid} className="split-participant-row">
                      <label>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(m.uid)}
                        />
                        <span>{m.displayName}</span>
                      </label>
                      {splitType === 'exact' && checked && (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="split-exact-input"
                          placeholder="0.00"
                          value={exactInputs[m.uid] ?? ''}
                          onChange={(e) =>
                            setExactInputs((prev) => ({ ...prev, [m.uid]: e.target.value }))
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <label htmlFor="exp-notes">Notes (optional)</label>
              <input
                id="exp-notes"
                type="text"
                maxLength={500}
                placeholder="Tip included, receipt shared in chat…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <button
              id="add-expense-btn"
              type="submit"
              className="btn btn-primary"
              disabled={saving}
            >
              <Plus size={15} />
              <span>{saving ? 'Logging…' : 'Log Expense'}</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
