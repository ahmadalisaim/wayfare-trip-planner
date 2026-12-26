import type { CurrencyCode, Expense, TripMember } from '../types';

export interface MemberBalance {
  uid: string;
  displayName: string;
  photoURL: string;
  totalPaidCents: number;
  totalOwedCents: number;
  netBalanceCents: number;
}

export interface SettlementTransfer {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amountCents: number;
}

export interface TripDay {
  dayNumber: number;
  isoDate: string;
  shortLabel: string;
  longLabel: string;
}

export function formatMoney(amountCents: number, currency: CurrencyCode, signed = false): string {
  const isNegative = amountCents < 0;
  const absMajor = Math.abs(amountCents) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(currency === 'JPY' ? Math.round(absMajor) : absMajor);

  if (isNegative) return `-${formatted}`;
  if (signed && amountCents > 0) return `+${formatted}`;
  return formatted;
}

export function formatMajorEstimate(amount: number, currency: CurrencyCode): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function computeEqualSplits(amountCents: number, participantUids: string[]): Record<string, number> {
  const unique = Array.from(new Set(participantUids));
  if (unique.length === 0 || amountCents <= 0) return {};
  const base = Math.floor(amountCents / unique.length);
  const remainder = amountCents - base * unique.length;
  const splits: Record<string, number> = {};
  unique.forEach((uid, index) => {
    splits[uid] = base + (index < remainder ? 1 : 0);
  });
  return splits;
}

export function calculateBalances(
  expenses: Expense[],
  members: TripMember[],
  memberIds: string[],
): {
  balances: MemberBalance[];
  transfers: SettlementTransfer[];
  totalGroupSpendCents: number;
  perPersonAverageCents: number;
} {
  const memberMap = new Map<string, TripMember>();
  members.forEach((m) => memberMap.set(m.uid, m));

  const uidSet = new Set<string>(memberIds);
  members.forEach((m) => uidSet.add(m.uid));
  expenses.forEach((e) => {
    uidSet.add(e.paidByUid);
    e.splitBetweenUids.forEach((uid) => uidSet.add(uid));
  });

  const paidBy = new Map<string, number>();
  const owedBy = new Map<string, number>();
  const fallbackNames = new Map<string, string>();

  uidSet.forEach((uid) => {
    paidBy.set(uid, 0);
    owedBy.set(uid, 0);
  });

  let totalGroupSpendCents = 0;

  for (const exp of expenses) {
    if (!fallbackNames.has(exp.paidByUid)) {
      fallbackNames.set(exp.paidByUid, exp.paidByName);
    }
    paidBy.set(exp.paidByUid, (paidBy.get(exp.paidByUid) ?? 0) + exp.amountCents);
    if (exp.splitType !== 'settlement' && exp.category !== 'settlement') {
      totalGroupSpendCents += exp.amountCents;
    }

    for (const uid of exp.splitBetweenUids) {
      const share = exp.splits?.[uid] ?? 0;
      owedBy.set(uid, (owedBy.get(uid) ?? 0) + share);
    }
  }

  const balances: MemberBalance[] = Array.from(uidSet).map((uid) => {
    const member = memberMap.get(uid);
    const totalPaidCents = paidBy.get(uid) ?? 0;
    const totalOwedCents = owedBy.get(uid) ?? 0;
    return {
      uid,
      displayName: member?.displayName || fallbackNames.get(uid) || 'Traveler',
      photoURL: member?.photoURL || '',
      totalPaidCents,
      totalOwedCents,
      netBalanceCents: totalPaidCents - totalOwedCents,
    };
  });

  balances.sort((a, b) => b.netBalanceCents - a.netBalanceCents || a.displayName.localeCompare(b.displayName));

  const debtors = balances
    .filter((b) => b.netBalanceCents < 0)
    .map((b) => ({ uid: b.uid, name: b.displayName, amount: -b.netBalanceCents }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netBalanceCents > 0)
    .map((b) => ({ uid: b.uid, name: b.displayName, amount: b.netBalanceCents }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settleAmount = Math.min(debtor.amount, creditor.amount);
    if (settleAmount > 0) {
      transfers.push({
        fromUid: debtor.uid,
        fromName: debtor.name,
        toUid: creditor.uid,
        toName: creditor.name,
        amountCents: settleAmount,
      });
    }
    debtor.amount -= settleAmount;
    creditor.amount -= settleAmount;
    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  const headcount = Math.max(1, memberIds.length || balances.length);
  const perPersonAverageCents = Math.round(totalGroupSpendCents / headcount);

  return {
    balances,
    transfers,
    totalGroupSpendCents,
    perPersonAverageCents,
  };
}

export function generateTripDays(startDate: string, endDate: string): TripDay[] {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end || end < start) {
    return [
      {
        dayNumber: 1,
        isoDate: startDate || todayIso(),
        shortLabel: 'Day 1',
        longLabel: 'Day 1',
      },
    ];
  }

  const diffDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const totalDays = Math.min(90, Math.max(1, diffDays));
  const days: TripDay[] = [];

  for (let d = 0; d < totalDays; d += 1) {
    const current = new Date(start.getTime() + d * 24 * 60 * 60 * 1000);
    const isoDate = toIsoDate(current);
    const shortDate = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(current);
    const longDate = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(current);

    days.push({
      dayNumber: d + 1,
      isoDate,
      shortLabel: `Day ${d + 1} · ${shortDate}`,
      longLabel: `Day ${d + 1} — ${longDate}`,
    });
  }

  return days;
}

export function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  const now = new Date();
  return toIsoDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDaysIso(isoDate: string, days: number): string {
  const base = parseIsoDate(isoDate) ?? new Date();
  return toIsoDate(new Date(base.getTime() + days * 24 * 60 * 60 * 1000));
}

export function formatDateRange(startDate: string, endDate: string): string {
  const s = parseIsoDate(startDate);
  const e = parseIsoDate(endDate);
  if (!s || !e) return `${startDate} – ${endDate}`;
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  const fmtStart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(s);
  const fmtEnd = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(e);
  return `${fmtStart} – ${fmtEnd}`;
}

export function normalizeEmailList(raw: string, excludeEmail?: string | null): string[] {
  const exclude = excludeEmail ? excludeEmail.trim().toLowerCase() : '';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 0 && p.length <= 254 && emailRegex.test(p) && p !== exclude);
  return Array.from(new Set(parts)).slice(0, 50);
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'T';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}
