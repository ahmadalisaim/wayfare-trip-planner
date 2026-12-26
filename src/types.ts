import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD' | 'CHF';

export type TripTheme = 'coastal' | 'alpine' | 'terracotta' | 'botanical' | 'twilight' | 'sandstone';

export type StopCategory = 'sightseeing' | 'food' | 'lodging' | 'transit' | 'activity' | 'note';

export type PackingCategory = 'essentials' | 'clothing' | 'gear' | 'toiletries' | 'food' | 'shared' | 'other';

export type ExpenseCategory = 'lodging' | 'food' | 'transit' | 'activities' | 'groceries' | 'settlement' | 'other';

export type SplitType = 'equal' | 'exact' | 'settlement';

export interface Trip {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: CurrencyCode;
  description: string;
  theme: TripTheme;
  ownerId: string;
  ownerName: string;
  memberIds: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TripInvite {
  id: string;
  tripId: string;
  email: string;
  tripTitle: string;
  tripDestination: string;
  tripStartDate: string;
  tripEndDate: string;
  ownerId: string;
  ownerName: string;
  createdAt?: Timestamp | null;
}

export interface TripMember {
  uid: string;
  tripId: string;
  displayName: string;
  photoURL: string;
  role: 'owner' | 'member';
  joinedAt?: Timestamp | null;
}

export interface ItineraryStop {
  id: string;
  tripId: string;
  dayNumber: number;
  title: string;
  category: StopCategory;
  startTime: string;
  location: string;
  notes: string;
  estimatedCost: number;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PackingItem {
  id: string;
  tripId: string;
  name: string;
  category: PackingCategory;
  quantity: number;
  packed: boolean;
  packedByUid: string;
  packedByName: string;
  assignedToUid: string;
  assignedToName: string;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  category: ExpenseCategory;
  amountCents: number;
  paidByUid: string;
  paidByName: string;
  splitType: SplitType;
  splitBetweenUids: string[];
  splits: Record<string, number>;
  expenseDate: string;
  notes: string;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NewTripInput {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: CurrencyCode;
  description: string;
  theme: TripTheme;
  invitedEmails: string[];
}

export interface NewStopInput {
  dayNumber: number;
  title: string;
  category: StopCategory;
  startTime: string;
  location: string;
  notes: string;
  estimatedCost: number;
}

export interface NewPackingInput {
  name: string;
  category: PackingCategory;
  quantity: number;
  assignedToUid: string;
  assignedToName: string;
}

export interface NewExpenseInput {
  title: string;
  category: ExpenseCategory;
  amountCents: number;
  paidByUid: string;
  paidByName: string;
  splitType: SplitType;
  splitBetweenUids: string[];
  splits: Record<string, number>;
  expenseDate: string;
  notes: string;
}
