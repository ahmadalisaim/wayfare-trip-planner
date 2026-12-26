import { useEffect, useState, useCallback } from 'react';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { NewTripInput, Trip, TripInvite } from '../types';

function sortTripsByUpdatedDesc(items: Trip[]): Trip[] {
  return [...items].sort((a, b) => {
    const tA = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
    const tB = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
    if (tB !== tA) return tB - tA;
    return a.title.localeCompare(b.title);
  });
}

function mapTripDoc(id: string, data: Record<string, unknown>): Trip {
  return {
    id,
    title: String(data.title ?? ''),
    destination: String(data.destination ?? ''),
    startDate: String(data.startDate ?? ''),
    endDate: String(data.endDate ?? ''),
    currency: (data.currency as Trip['currency']) ?? 'USD',
    description: String(data.description ?? ''),
    theme: (data.theme as Trip['theme']) ?? 'coastal',
    ownerId: String(data.ownerId ?? ''),
    ownerName: String(data.ownerName ?? 'Organizer'),
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    createdAt: (data.createdAt as Trip['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Trip['updatedAt']) ?? null,
  };
}

function mapInviteDoc(id: string, data: Record<string, unknown>): TripInvite {
  return {
    id,
    tripId: String(data.tripId ?? ''),
    email: String(data.email ?? ''),
    tripTitle: String(data.tripTitle ?? 'Trip'),
    tripDestination: String(data.tripDestination ?? ''),
    tripStartDate: String(data.tripStartDate ?? ''),
    tripEndDate: String(data.tripEndDate ?? ''),
    ownerId: String(data.ownerId ?? ''),
    ownerName: String(data.ownerName ?? 'Organizer'),
    createdAt: (data.createdAt as TripInvite['createdAt']) ?? null,
  };
}

export function useTrips(user: User | null) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [invites, setInvites] = useState<TripInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setTrips([]);
      setInvites([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    let memberLoaded = false;
    let inviteLoaded = !(user.email && user.emailVerified);

    const markLoaded = () => {
      if (memberLoaded && inviteLoaded) {
        setLoading(false);
      }
    };

    const unsubs: Unsubscribe[] = [];

    const memberQuery = query(
      collection(db, 'trips'),
      where('memberIds', 'array-contains', user.uid),
    );
    unsubs.push(
      onSnapshot(
        memberQuery,
        (snapshot) => {
          const list = snapshot.docs.map((d) => mapTripDoc(d.id, d.data()));
          setTrips(sortTripsByUpdatedDesc(list));
          memberLoaded = true;
          markLoaded();
        },
        (err) => {
          setError('Could not load your trips. Please try again.');
          memberLoaded = true;
          markLoaded();
          try {
            handleFirestoreError(err, OperationType.LIST, 'trips');
          } catch {
            // logged cleanly
          }
        },
      ),
    );

    if (user.email && user.emailVerified) {
      const normalizedEmail = user.email.trim().toLowerCase();
      const inviteQuery = query(
        collection(db, 'tripInvites'),
        where('email', '==', normalizedEmail),
      );
      unsubs.push(
        onSnapshot(
          inviteQuery,
          (snapshot) => {
            const list = snapshot.docs.map((d) => mapInviteDoc(d.id, d.data()));
            list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
            setInvites(list);
            inviteLoaded = true;
            markLoaded();
          },
          (err) => {
            inviteLoaded = true;
            markLoaded();
            try {
              handleFirestoreError(err, OperationType.LIST, 'tripInvites');
            } catch {
              // logged cleanly
            }
          },
        ),
      );
    } else {
      setInvites([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user]);

  const sendInvites = useCallback(async (activeUser: User, trip: Pick<Trip, 'id' | 'title' | 'destination' | 'startDate' | 'endDate' | 'ownerId' | 'ownerName'>, emails: string[]) => {
    const ownerEmail = activeUser.email?.trim().toLowerCase() ?? '';
    const unique = Array.from(
      new Set(
        emails
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.length >= 5 && e.length <= 254 && e !== ownerEmail),
      ),
    ).slice(0, 50);

    for (const email of unique) {
      const inviteId = `${trip.id}_${email}`;
      try {
        await setDoc(doc(db, 'tripInvites', inviteId), {
          tripId: trip.id,
          email,
          tripTitle: trip.title.slice(0, 100),
          tripDestination: trip.destination.slice(0, 120),
          tripStartDate: trip.startDate,
          tripEndDate: trip.endDate,
          ownerId: trip.ownerId,
          ownerName: trip.ownerName.slice(0, 100),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `tripInvites/${inviteId}`);
      }
    }
  }, []);

  const revokeInvite = useCallback(async (inviteId: string) => {
    try {
      await deleteDoc(doc(db, 'tripInvites', inviteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tripInvites/${inviteId}`);
    }
  }, []);

  const createTrip = useCallback(async (activeUser: User, input: NewTripInput): Promise<string> => {
    const tripRef = doc(collection(db, 'trips'));
    const displayName = (activeUser.displayName || activeUser.email?.split('@')[0] || 'Organizer').slice(0, 100);
    const photoURL = activeUser.photoURL && activeUser.photoURL.startsWith('https://')
      ? activeUser.photoURL.slice(0, 1024)
      : '';

    const cleanTitle = input.title.trim().slice(0, 100);
    const cleanDest = input.destination.trim().slice(0, 120);

    try {
      await setDoc(tripRef, {
        title: cleanTitle,
        destination: cleanDest,
        startDate: input.startDate,
        endDate: input.endDate,
        currency: input.currency,
        description: input.description.trim().slice(0, 1000),
        theme: input.theme,
        ownerId: activeUser.uid,
        ownerName: displayName,
        memberIds: [activeUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trips/${tripRef.id}`);
    }

    try {
      await setDoc(doc(db, 'trips', tripRef.id, 'members', activeUser.uid), {
        uid: activeUser.uid,
        tripId: tripRef.id,
        displayName,
        photoURL,
        role: 'owner',
        joinedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trips/${tripRef.id}/members/${activeUser.uid}`);
    }

    if (input.invitedEmails.length > 0) {
      await sendInvites(
        activeUser,
        {
          id: tripRef.id,
          title: cleanTitle,
          destination: cleanDest,
          startDate: input.startDate,
          endDate: input.endDate,
          ownerId: activeUser.uid,
          ownerName: displayName,
        },
        input.invitedEmails,
      );
    }

    return tripRef.id;
  }, [sendInvites]);

  const removeMember = useCallback(async (trip: Trip, targetUid: string) => {
    if (targetUid === trip.ownerId) return;
    try {
      await deleteDoc(doc(db, 'trips', trip.id, 'members', targetUid));
    } catch {
      // member profile doc may already be absent
    }
    try {
      const nextMemberIds = trip.memberIds.filter((id) => id !== targetUid);
      await updateDoc(doc(db, 'trips', trip.id), {
        memberIds: nextMemberIds,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trips/${trip.id}`);
    }
  }, []);

  const joinTrip = useCallback(async (activeUser: User, invite: TripInvite) => {
    if (!activeUser.email || !activeUser.emailVerified) {
      throw new Error('A verified Google Account email is required to accept this invitation.');
    }
    const email = activeUser.email.trim().toLowerCase();
    const tripRef = doc(db, 'trips', invite.tripId);

    try {
      const batch = writeBatch(db);
      batch.update(tripRef, {
        memberIds: arrayUnion(activeUser.uid),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'tripInvites', invite.id));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trips/${invite.tripId}`);
    }

    const displayName = (activeUser.displayName || email.split('@')[0] || 'Traveler').slice(0, 100);
    const photoURL = activeUser.photoURL && activeUser.photoURL.startsWith('https://')
      ? activeUser.photoURL.slice(0, 1024)
      : '';

    try {
      await setDoc(doc(db, 'trips', invite.tripId, 'members', activeUser.uid), {
        uid: activeUser.uid,
        tripId: invite.tripId,
        displayName,
        photoURL,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trips/${invite.tripId}/members/${activeUser.uid}`);
    }
  }, []);

  const declineInvite = useCallback(async (invite: TripInvite) => {
    try {
      await deleteDoc(doc(db, 'tripInvites', invite.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tripInvites/${invite.id}`);
    }
  }, []);

  const leaveTrip = useCallback(async (activeUser: User, trip: Trip) => {
    if (trip.ownerId === activeUser.uid) return;
    try {
      await deleteDoc(doc(db, 'trips', trip.id, 'members', activeUser.uid));
    } catch {
      // member doc may not exist
    }
    try {
      const nextMemberIds = trip.memberIds.filter((id) => id !== activeUser.uid);
      await updateDoc(doc(db, 'trips', trip.id), {
        memberIds: nextMemberIds,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trips/${trip.id}`);
    }
  }, []);

  const deleteTrip = useCallback(async (activeUser: User, tripId: string) => {
    try {
      const inviteSnap = await getDocs(query(collection(db, 'tripInvites'), where('ownerId', '==', activeUser.uid)));
      const matching = inviteSnap.docs.filter((d) => String(d.data().tripId ?? '') === tripId);
      await Promise.all(matching.map((d) => deleteDoc(d.ref)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tripInvites`);
    }

    const subcollections = ['itinerary', 'packingItems', 'expenses', 'members'];
    for (const sub of subcollections) {
      try {
        const snap = await getDocs(collection(db, 'trips', tripId, sub));
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `trips/${tripId}/${sub}`);
      }
    }
    try {
      await deleteDoc(doc(db, 'trips', tripId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trips/${tripId}`);
    }
  }, []);

  return {
    trips,
    invites,
    loading,
    error,
    createTrip,
    sendInvites,
    revokeInvite,
    removeMember,
    joinTrip,
    declineInvite,
    leaveTrip,
    deleteTrip,
  };
}
