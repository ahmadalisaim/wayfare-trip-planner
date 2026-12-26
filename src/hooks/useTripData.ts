import { useEffect, useState, useCallback } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Expense,
  ItineraryStop,
  NewExpenseInput,
  NewPackingInput,
  NewStopInput,
  PackingItem,
  Trip,
  TripMember,
} from '../types';

export function useTripData(user: User | null, trip: Trip | null) {
  const [members, setMembers] = useState<TripMember[]>([]);
  const [stops, setStops] = useState<ItineraryStop[]>([]);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);

  const isMember = Boolean(user && trip && trip.memberIds.includes(user.uid));
  const tripId = trip?.id ?? null;

  useEffect(() => {
    if (!user || !tripId || !isMember || !trip) {
      setMembers([]);
      setStops([]);
      setPackingItems([]);
      setExpenses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let membersReady = false;
    let stopsReady = false;
    let packingReady = false;
    let expensesReady = false;
    let autoHealAttempted = false;

    const doneCheck = () => {
      if (membersReady && stopsReady && packingReady && expensesReady) {
        setLoading(false);
      }
    };

    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'trips', tripId, 'members'),
        (snap) => {
          const list: TripMember[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid ?? d.id),
              tripId: String(data.tripId ?? tripId),
              displayName: String(data.displayName ?? 'Traveler'),
              photoURL: String(data.photoURL ?? ''),
              role: data.role === 'owner' ? 'owner' : 'member',
              joinedAt: (data.joinedAt as TripMember['joinedAt']) ?? null,
            };
          });
          list.sort((a, b) => {
            if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
            return a.displayName.localeCompare(b.displayName);
          });
          setMembers(list);

          if (!autoHealAttempted && !list.some((m) => m.uid === user.uid)) {
            autoHealAttempted = true;
            const displayName = (user.displayName || user.email?.split('@')[0] || 'Traveler').slice(0, 100);
            const photoURL = user.photoURL && user.photoURL.startsWith('https://')
              ? user.photoURL.slice(0, 1024)
              : '';
            setDoc(doc(db, 'trips', tripId, 'members', user.uid), {
              uid: user.uid,
              tripId,
              displayName,
              photoURL,
              role: trip.ownerId === user.uid ? 'owner' : 'member',
              joinedAt: serverTimestamp(),
            }).catch(() => {
              // ignore transient heal error
            });
          }

          membersReady = true;
          doneCheck();
        },
        (err) => {
          membersReady = true;
          doneCheck();
          try {
            handleFirestoreError(err, OperationType.LIST, `trips/${tripId}/members`);
          } catch {
            // logged cleanly
          }
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'trips', tripId, 'itinerary'),
        (snap) => {
          const list: ItineraryStop[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              tripId: String(data.tripId ?? tripId),
              dayNumber: Number(data.dayNumber ?? 1),
              title: String(data.title ?? ''),
              category: (data.category as ItineraryStop['category']) ?? 'sightseeing',
              startTime: String(data.startTime ?? ''),
              location: String(data.location ?? ''),
              notes: String(data.notes ?? ''),
              estimatedCost: Number(data.estimatedCost ?? 0),
              createdBy: String(data.createdBy ?? ''),
              createdByName: String(data.createdByName ?? 'Traveler'),
              createdAt: (data.createdAt as ItineraryStop['createdAt']) ?? null,
              updatedAt: (data.updatedAt as ItineraryStop['updatedAt']) ?? null,
            };
          });
          list.sort((a, b) => {
            if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
            const timeA = a.startTime || '99:99';
            const timeB = b.startTime || '99:99';
            if (timeA !== timeB) return timeA.localeCompare(timeB);
            const cA = a.createdAt?.toMillis?.() ?? 0;
            const cB = b.createdAt?.toMillis?.() ?? 0;
            return cA - cB;
          });
          setStops(list);
          stopsReady = true;
          doneCheck();
        },
        (err) => {
          stopsReady = true;
          doneCheck();
          try {
            handleFirestoreError(err, OperationType.LIST, `trips/${tripId}/itinerary`);
          } catch {
            // logged cleanly
          }
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'trips', tripId, 'packingItems'),
        (snap) => {
          const list: PackingItem[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              tripId: String(data.tripId ?? tripId),
              name: String(data.name ?? ''),
              category: (data.category as PackingItem['category']) ?? 'essentials',
              quantity: Number(data.quantity ?? 1),
              packed: Boolean(data.packed),
              packedByUid: String(data.packedByUid ?? ''),
              packedByName: String(data.packedByName ?? ''),
              assignedToUid: String(data.assignedToUid ?? ''),
              assignedToName: String(data.assignedToName ?? ''),
              createdBy: String(data.createdBy ?? ''),
              createdByName: String(data.createdByName ?? 'Traveler'),
              createdAt: (data.createdAt as PackingItem['createdAt']) ?? null,
              updatedAt: (data.updatedAt as PackingItem['updatedAt']) ?? null,
            };
          });
          list.sort((a, b) => {
            if (a.packed !== b.packed) return a.packed ? 1 : -1;
            const cA = a.createdAt?.toMillis?.() ?? 0;
            const cB = b.createdAt?.toMillis?.() ?? 0;
            return cB - cA;
          });
          setPackingItems(list);
          packingReady = true;
          doneCheck();
        },
        (err) => {
          packingReady = true;
          doneCheck();
          try {
            handleFirestoreError(err, OperationType.LIST, `trips/${tripId}/packingItems`);
          } catch {
            // logged cleanly
          }
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'trips', tripId, 'expenses'),
        (snap) => {
          const list: Expense[] = snap.docs.map((d) => {
            const data = d.data();
            const rawSplits = (data.splits && typeof data.splits === 'object')
              ? (data.splits as Record<string, unknown>)
              : {};
            const splits: Record<string, number> = {};
            Object.entries(rawSplits).forEach(([k, v]) => {
              splits[k] = Number(v ?? 0);
            });
            return {
              id: d.id,
              tripId: String(data.tripId ?? tripId),
              title: String(data.title ?? ''),
              category: (data.category as Expense['category']) ?? 'other',
              amountCents: Number(data.amountCents ?? 0),
              paidByUid: String(data.paidByUid ?? ''),
              paidByName: String(data.paidByName ?? 'Traveler'),
              splitType: (data.splitType as Expense['splitType']) ?? 'equal',
              splitBetweenUids: Array.isArray(data.splitBetweenUids)
                ? data.splitBetweenUids.map(String)
                : [],
              splits,
              expenseDate: String(data.expenseDate ?? ''),
              notes: String(data.notes ?? ''),
              createdBy: String(data.createdBy ?? ''),
              createdByName: String(data.createdByName ?? 'Traveler'),
              createdAt: (data.createdAt as Expense['createdAt']) ?? null,
              updatedAt: (data.updatedAt as Expense['updatedAt']) ?? null,
            };
          });
          list.sort((a, b) => {
            const dCmp = b.expenseDate.localeCompare(a.expenseDate);
            if (dCmp !== 0) return dCmp;
            const cA = a.createdAt?.toMillis?.() ?? 0;
            const cB = b.createdAt?.toMillis?.() ?? 0;
            return cB - cA;
          });
          setExpenses(list);
          expensesReady = true;
          doneCheck();
        },
        (err) => {
          expensesReady = true;
          doneCheck();
          try {
            handleFirestoreError(err, OperationType.LIST, `trips/${tripId}/expenses`);
          } catch {
            // logged cleanly
          }
        },
      ),
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, tripId, isMember, trip]);

  const userDisplayName = (u: User) => (u.displayName || u.email?.split('@')[0] || 'Traveler').slice(0, 100);

  const addStop = useCallback(
    async (activeUser: User, input: NewStopInput) => {
      if (!tripId) return;
      const ref = doc(collection(db, 'trips', tripId, 'itinerary'));
      try {
        await setDoc(ref, {
          tripId,
          dayNumber: Math.max(1, Math.min(90, Math.round(input.dayNumber))),
          title: input.title.trim().slice(0, 140),
          category: input.category,
          startTime: input.startTime.trim(),
          location: input.location.trim().slice(0, 200),
          notes: input.notes.trim().slice(0, 1500),
          estimatedCost: Math.max(0, Number.isFinite(input.estimatedCost) ? Number(input.estimatedCost.toFixed(2)) : 0),
          createdBy: activeUser.uid,
          createdByName: userDisplayName(activeUser),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `trips/${tripId}/itinerary/${ref.id}`);
      }
    },
    [tripId],
  );

  const updateStop = useCallback(
    async (stopId: string, input: NewStopInput) => {
      if (!tripId) return;
      try {
        await updateDoc(doc(db, 'trips', tripId, 'itinerary', stopId), {
          dayNumber: Math.max(1, Math.min(90, Math.round(input.dayNumber))),
          title: input.title.trim().slice(0, 140),
          category: input.category,
          startTime: input.startTime.trim(),
          location: input.location.trim().slice(0, 200),
          notes: input.notes.trim().slice(0, 1500),
          estimatedCost: Math.max(0, Number.isFinite(input.estimatedCost) ? Number(input.estimatedCost.toFixed(2)) : 0),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trips/${tripId}/itinerary/${stopId}`);
      }
    },
    [tripId],
  );

  const deleteStop = useCallback(
    async (stopId: string) => {
      if (!tripId) return;
      try {
        await deleteDoc(doc(db, 'trips', tripId, 'itinerary', stopId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `trips/${tripId}/itinerary/${stopId}`);
      }
    },
    [tripId],
  );

  const addPackingItem = useCallback(
    async (activeUser: User, input: NewPackingInput) => {
      if (!tripId) return;
      const ref = doc(collection(db, 'trips', tripId, 'packingItems'));
      try {
        await setDoc(ref, {
          tripId,
          name: input.name.trim().slice(0, 120),
          category: input.category,
          quantity: Math.max(1, Math.min(999, Math.round(input.quantity || 1))),
          packed: false,
          packedByUid: '',
          packedByName: '',
          assignedToUid: input.assignedToUid,
          assignedToName: input.assignedToName.slice(0, 100),
          createdBy: activeUser.uid,
          createdByName: userDisplayName(activeUser),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `trips/${tripId}/packingItems/${ref.id}`);
      }
    },
    [tripId],
  );

  const togglePackingItem = useCallback(
    async (activeUser: User, item: PackingItem) => {
      if (!tripId) return;
      const nextPacked = !item.packed;
      try {
        await updateDoc(doc(db, 'trips', tripId, 'packingItems', item.id), {
          packed: nextPacked,
          packedByUid: nextPacked ? activeUser.uid : '',
          packedByName: nextPacked ? userDisplayName(activeUser) : '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trips/${tripId}/packingItems/${item.id}`);
      }
    },
    [tripId],
  );

  const deletePackingItem = useCallback(
    async (itemId: string) => {
      if (!tripId) return;
      try {
        await deleteDoc(doc(db, 'trips', tripId, 'packingItems', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `trips/${tripId}/packingItems/${itemId}`);
      }
    },
    [tripId],
  );

  const addExpense = useCallback(
    async (activeUser: User, input: NewExpenseInput) => {
      if (!tripId) return;
      const ref = doc(collection(db, 'trips', tripId, 'expenses'));
      try {
        await setDoc(ref, {
          tripId,
          title: input.title.trim().slice(0, 140),
          category: input.category,
          amountCents: Math.max(1, Math.round(input.amountCents)),
          paidByUid: input.paidByUid,
          paidByName: input.paidByName.slice(0, 100),
          splitType: input.splitType,
          splitBetweenUids: Array.from(new Set(input.splitBetweenUids)),
          splits: input.splits,
          expenseDate: input.expenseDate,
          notes: input.notes.trim().slice(0, 500),
          createdBy: activeUser.uid,
          createdByName: userDisplayName(activeUser),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `trips/${tripId}/expenses/${ref.id}`);
      }
    },
    [tripId],
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!tripId) return;
      try {
        await deleteDoc(doc(db, 'trips', tripId, 'expenses', expenseId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `trips/${tripId}/expenses/${expenseId}`);
      }
    },
    [tripId],
  );

  return {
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
  };
}
