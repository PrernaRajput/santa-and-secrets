import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  DEFAULT_EVENT_ID,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AdminAccount,
  InvitationRecord,
  MatchAssignment,
  ParticipantAddress,
  ParticipantProfile,
  SantaIdentityReveal,
  SecretSantaEvent,
  ThemeId,
  GenderCategory,
} from '../types/secretSanta';
import {
  generateSecureTokenHex,
  generateUnbiasedDerangement,
  sha256Hex,
} from '../utils/crypto';

function toDateSafe(val: unknown, fallback: Date): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return fallback;
}

export function buildDefaultEventTemplate(): SecretSantaEvent {
  const now = new Date();
  const regDeadline = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 12); // +12 days
  const gifteeReveal = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 14); // +14 days
  const giftDeadline = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 24); // +24 days
  const santaIdentityReveal = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 26); // +26 days
  return {
    id: DEFAULT_EVENT_ID,
    name: 'Secret Santa 2026',
    timezone: 'Asia/Kolkata',
    registrationOpen: true,
    registrationDeadline: regDeadline,
    gifteeRevealAt: gifteeReveal,
    giftDeadline,
    santaIdentityRevealAt: santaIdentityReveal,
    isMatched: false,
    matchedAt: null,
    participantCount: 0,
    createdBy: 'system',
  };
}

function mapEventDoc(id: string, data: Record<string, unknown>): SecretSantaEvent {
  const fallback = buildDefaultEventTemplate();
  return {
    id,
    name: String(data.name || fallback.name),
    timezone: String(data.timezone || 'Asia/Kolkata'),
    registrationOpen: Boolean(data.registrationOpen),
    registrationDeadline: toDateSafe(data.registrationDeadline, fallback.registrationDeadline),
    gifteeRevealAt: toDateSafe(data.gifteeRevealAt, fallback.gifteeRevealAt),
    giftDeadline: toDateSafe(data.giftDeadline, fallback.giftDeadline),
    santaIdentityRevealAt: toDateSafe(data.santaIdentityRevealAt, fallback.santaIdentityRevealAt),
    isMatched: Boolean(data.isMatched),
    matchedAt: data.matchedAt ? toDateSafe(data.matchedAt, new Date()) : null,
    participantCount: Number(data.participantCount || 0),
    createdBy: String(data.createdBy || ''),
  };
}

export async function fetchEvent(eventId = DEFAULT_EVENT_ID): Promise<SecretSantaEvent | null> {
  const path = `events/${eventId}`;
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (!snap.exists()) return null;
    return mapEventDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeToEvent(
  eventId: string,
  onChange: (event: SecretSantaEvent | null) => void
) {
  const path = `events/${eventId}`;
  return onSnapshot(
    doc(db, 'events', eventId),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(mapEventDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAdminEventConfig(
  adminUid: string,
  config: {
    eventId?: string;
    name: string;
    timezone: string;
    registrationOpen: boolean;
    registrationDeadline: Date;
    gifteeRevealAt: Date;
    giftDeadline: Date;
    santaIdentityRevealAt: Date;
  }
): Promise<void> {
  const eventId = config.eventId || DEFAULT_EVENT_ID;
  const path = `events/${eventId}`;
  try {
    const ref = doc(db, 'events', eventId);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        name: config.name.trim().slice(0, 120),
        timezone: config.timezone.trim().slice(0, 64),
        registrationOpen: config.registrationOpen,
        registrationDeadline: Timestamp.fromDate(config.registrationDeadline),
        gifteeRevealAt: Timestamp.fromDate(config.gifteeRevealAt),
        giftDeadline: Timestamp.fromDate(config.giftDeadline),
        santaIdentityRevealAt: Timestamp.fromDate(config.santaIdentityRevealAt),
        isMatched: false,
        matchedAt: null,
        participantCount: 0,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: config.name.trim().slice(0, 120),
        timezone: config.timezone.trim().slice(0, 64),
        registrationOpen: config.registrationOpen,
        registrationDeadline: Timestamp.fromDate(config.registrationDeadline),
        gifteeRevealAt: Timestamp.fromDate(config.gifteeRevealAt),
        giftDeadline: Timestamp.fromDate(config.giftDeadline),
        santaIdentityRevealAt: Timestamp.fromDate(config.santaIdentityRevealAt),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function generatePersonalInvitation(
  eventId: string,
  label: string,
  expiresInDays = 30
): Promise<{ rawToken: string; tokenHash: string; inviteUrl: string }> {
  const rawToken = generateSecureTokenHex(32); // 256-bit cryptographically secure secret
  const tokenHash = await sha256Hex(rawToken);
  const path = `invitations/${tokenHash}`;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  try {
    await setDoc(doc(db, 'invitations', tokenHash), {
      eventId,
      label: label.trim().slice(0, 100) || 'Secret Santa Guest',
      status: 'pending',
      participantKey: '',
      expiresAt: Timestamp.fromDate(expiresAt),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const baseUrl = window.location.origin + window.location.pathname;
    return {
      rawToken,
      tokenHash,
      inviteUrl: `${baseUrl}?token=${rawToken}`,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listInvitations(eventId = DEFAULT_EVENT_ID): Promise<InvitationRecord[]> {
  const path = 'invitations';
  try {
    const q = query(collection(db, 'invitations'), where('eventId', '==', eventId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          tokenHash: d.id,
          eventId: String(data.eventId),
          label: String(data.label || 'Guest'),
          status: (data.status as InvitationRecord['status']) || 'pending',
          participantKey: String(data.participantKey || ''),
          expiresAt: toDateSafe(data.expiresAt, new Date()),
          createdAt: toDateSafe(data.createdAt, new Date()),
          claimedAt: data.claimedAt ? toDateSafe(data.claimedAt, new Date()) : null,
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function revokeInvitation(tokenHash: string): Promise<void> {
  const path = `invitations/${tokenHash}`;
  try {
    await updateDoc(doc(db, 'invitations', tokenHash), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function validateAndClaimInvitation(rawToken: string): Promise<{
  ok: boolean;
  reason?: string;
  eventId?: string;
  tokenHash?: string;
  participantKey?: string;
  label?: string;
}> {
  const trimmed = rawToken.trim();
  if (!/^[a-f0-9]{64}$/i.test(trimmed)) {
    return { ok: false, reason: 'This invitation link looks invalid or incomplete.' };
  }
  const tokenHash = await sha256Hex(trimmed.toLowerCase());
  const path = `invitations/${tokenHash}`;
  try {
    const ref = doc(db, 'invitations', tokenHash);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: 'Invitation not found. Please ask the organizer for a fresh link.' };
    }
    const data = snap.data();
    if (data.status === 'revoked') {
      return { ok: false, reason: 'This invitation link was revoked by the organizer.' };
    }
    const expiresAt = toDateSafe(data.expiresAt, new Date(0));
    if (expiresAt.getTime() <= Date.now()) {
      return { ok: false, reason: 'This invitation link has expired.' };
    }
    if (data.status === 'claimed') {
      return {
        ok: false,
        reason:
          'This one-time invitation has already been claimed on another browser. Ask the admin to reissue a recovery link if needed.',
      };
    }

    // Generate a fresh 256-bit participant capability key bound to this session
    const participantKey = await sha256Hex(generateSecureTokenHex(32));
    await updateDoc(ref, {
      status: 'claimed',
      participantKey,
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      eventId: String(data.eventId),
      tokenHash,
      participantKey,
      label: String(data.label || ''),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveParticipantProfile(
  participantKey: string,
  payload: {
    eventId: string;
    invitationHash: string;
    name: string;
    address: ParticipantAddress;
    hobbies: string[];
    avatarId: string;
    genderPreference: GenderCategory;
    selectedTheme: ThemeId;
    hasJoined: boolean;
  }
): Promise<void> {
  const path = `participants/${participantKey}`;
  try {
    const ref = doc(db, 'participants', participantKey);
    const snap = await getDoc(ref);
    const sanitizedAddress: ParticipantAddress = {
      line1: payload.address.line1.trim().slice(0, 200),
      line2: payload.address.line2.trim().slice(0, 200),
      landmark: payload.address.landmark.trim().slice(0, 120),
      city: payload.address.city.trim().slice(0, 80),
      state: payload.address.state.trim().slice(0, 80),
      postalCode: payload.address.postalCode.trim().slice(0, 12),
      phone: payload.address.phone.trim().slice(0, 20),
    };
    const sanitizedHobbies = payload.hobbies
      .map((h) => h.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 5);

    if (!snap.exists()) {
      await setDoc(ref, {
        eventId: payload.eventId,
        invitationHash: payload.invitationHash,
        name: payload.name.trim().slice(0, 100),
        address: sanitizedAddress,
        hobbies: sanitizedHobbies,
        avatarId: payload.avatarId,
        genderPreference: payload.genderPreference,
        selectedTheme: payload.selectedTheme,
        hasJoined: payload.hasJoined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: payload.name.trim().slice(0, 100),
        address: sanitizedAddress,
        hobbies: sanitizedHobbies,
        avatarId: payload.avatarId,
        genderPreference: payload.genderPreference,
        selectedTheme: payload.selectedTheme,
        hasJoined: payload.hasJoined,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchParticipantProfile(
  participantKey: string
): Promise<ParticipantProfile | null> {
  const path = `participants/${participantKey}`;
  try {
    const snap = await getDoc(doc(db, 'participants', participantKey));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      eventId: String(d.eventId),
      invitationHash: String(d.invitationHash || ''),
      name: String(d.name || ''),
      address: {
        line1: String(d.address?.line1 || ''),
        line2: String(d.address?.line2 || ''),
        landmark: String(d.address?.landmark || ''),
        city: String(d.address?.city || ''),
        state: String(d.address?.state || ''),
        postalCode: String(d.address?.postalCode || ''),
        phone: String(d.address?.phone || ''),
      },
      hobbies: Array.isArray(d.hobbies) ? d.hobbies.map(String) : [],
      avatarId: String(d.avatarId || 'santa-hat-girl'),
      genderPreference: (d.genderPreference as GenderCategory) || 'all',
      selectedTheme: (d.selectedTheme as ThemeId) || 'santa',
      hasJoined: Boolean(d.hasJoined),
      createdAt: d.createdAt ? toDateSafe(d.createdAt, new Date()) : null,
      updatedAt: d.updatedAt ? toDateSafe(d.updatedAt, new Date()) : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listParticipants(eventId = DEFAULT_EVENT_ID): Promise<ParticipantProfile[]> {
  const path = 'participants';
  try {
    const q = query(collection(db, 'participants'), where('eventId', '==', eventId));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        eventId: String(d.eventId),
        invitationHash: String(d.invitationHash || ''),
        name: String(d.name || ''),
        address: {
          line1: String(d.address?.line1 || ''),
          line2: String(d.address?.line2 || ''),
          landmark: String(d.address?.landmark || ''),
          city: String(d.address?.city || ''),
          state: String(d.address?.state || ''),
          postalCode: String(d.address?.postalCode || ''),
          phone: String(d.address?.phone || ''),
        },
        hobbies: Array.isArray(d.hobbies) ? d.hobbies.map(String) : [],
        avatarId: String(d.avatarId || 'santa-hat-girl'),
        genderPreference: (d.genderPreference as GenderCategory) || 'all',
        selectedTheme: (d.selectedTheme as ThemeId) || 'santa',
        hasJoined: Boolean(d.hasJoined),
        createdAt: d.createdAt ? toDateSafe(d.createdAt, new Date()) : null,
        updatedAt: d.updatedAt ? toDateSafe(d.updatedAt, new Date()) : null,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function removeParticipant(participantKey: string): Promise<void> {
  const path = `participants/${participantKey}`;
  try {
    await deleteDoc(doc(db, 'participants', participantKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedFestiveParticipants(eventId = DEFAULT_EVENT_ID): Promise<number> {
  const sampleGuests = [
    {
      name: 'Meera Sharma',
      avatarId: 'holly-princess',
      genderPreference: 'female' as GenderCategory,
      hobbies: ['Reading', 'Coffee', 'Chocolate', 'Baking'],
      address: {
        line1: 'Flat 804, Emerald Heights, Sector 62',
        line2: 'Golf Course Extension Road',
        landmark: 'Near WorldMark Mall',
        city: 'Gurugram',
        state: 'Haryana',
        postalCode: '122011',
        phone: '+91 98112 34091',
      },
    },
    {
      name: 'Aarav Verma',
      avatarId: 'holiday-nerd-boy',
      genderPreference: 'male' as GenderCategory,
      hobbies: ['Gaming', 'Technology', 'Anime', 'Coffee'],
      address: {
        line1: '21B, Indiranagar 12th Main',
        line2: 'HAL 2nd Stage',
        landmark: 'Opposite Third Wave Coffee',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        phone: '+91 98450 21839',
      },
    },
    {
      name: 'Ananya Kapoor',
      avatarId: 'earmuffs-bookworm',
      genderPreference: 'female' as GenderCategory,
      hobbies: ['Skincare', 'Plants', 'Photography', 'K-Dramas'],
      address: {
        line1: 'C-502, Hiranandani Meadows',
        line2: 'Powai Lake Road',
        landmark: 'Near Galleria Plaza',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400076',
        phone: '+91 98201 77412',
      },
    },
    {
      name: 'Kabir Malhotra',
      avatarId: 'green-beanie-boy',
      genderPreference: 'male' as GenderCategory,
      hobbies: ['Travelling', 'Fitness', 'Music', 'Cooking'],
      address: {
        line1: 'House 42, Greater Kailash Part 2',
        line2: 'M-Block Enclave',
        landmark: 'Near M-Block Market',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110048',
        phone: '+91 98109 65218',
      },
    },
    {
      name: 'Riya Nair',
      avatarId: 'reindeer-hoodie-girl',
      genderPreference: 'female' as GenderCategory,
      hobbies: ['Art', 'Pets', 'Chocolate', 'Movies'],
      address: {
        line1: 'Apt 301, Palm Breeze Residency',
        line2: 'Koregaon Park Lane 7',
        landmark: 'Behind German Bakery',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
        phone: '+91 97654 88103',
      },
    },
  ];

  const batch = writeBatch(db);
  for (const guest of sampleGuests) {
    const key = await sha256Hex(generateSecureTokenHex(32));
    batch.set(doc(db, 'participants', key), {
      eventId,
      invitationHash: '',
      name: guest.name,
      address: guest.address,
      hobbies: guest.hobbies,
      avatarId: guest.avatarId,
      genderPreference: guest.genderPreference,
      selectedTheme: 'santa',
      hasJoined: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return sampleGuests.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'participants');
  }
}

/**
 * Executes unbiased cryptographic derangement matching across all joined participants
 * and writes time-locked /matches and /santaReveals documents atomically.
 */
export async function runCryptographicMatching(
  eventId = DEFAULT_EVENT_ID
): Promise<{ matchedCount: number }> {
  const participants = (await listParticipants(eventId)).filter((p) => p.hasJoined);
  if (participants.length < 2) {
    throw new Error(
      `Need at least 2 joined participants to run Secret Santa matching (currently ${participants.length}).`
    );
  }

  const event = await fetchEvent(eventId);
  if (!event) {
    throw new Error('Event configuration not found. Initialize the event first.');
  }
  if (event.isMatched) {
    throw new Error('This event is already matched! Use "Reset Matches" first if you are testing.');
  }

  const recipients = generateUnbiasedDerangement(participants);
  const batch = writeBatch(db);

  participants.forEach((giver, index) => {
    const recipient = recipients[index];
    // 1. Giver's time-locked Giftee reveal (unlocks at gifteeRevealAt)
    batch.set(doc(db, 'matches', giver.id), {
      eventId,
      giverKey: giver.id,
      recipientName: recipient.name,
      recipientAvatarId: recipient.avatarId,
      recipientHobbies: recipient.hobbies,
      recipientAddress: recipient.address,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Recipient's time-locked Secret Santa identity reveal (unlocks at santaIdentityRevealAt)
    batch.set(doc(db, 'santaReveals', recipient.id), {
      eventId,
      recipientKey: recipient.id,
      santaName: giver.name,
      santaAvatarId: giver.avatarId,
      santaHobbies: giver.hobbies,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch.update(doc(db, 'events', eventId), {
    isMatched: true,
    matchedAt: serverTimestamp(),
    participantCount: participants.length,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { matchedCount: participants.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${eventId}`);
  }
}

export async function resetMatchesForTesting(eventId = DEFAULT_EVENT_ID): Promise<void> {
  try {
    const matchesSnap = await getDocs(
      query(collection(db, 'matches'), where('eventId', '==', eventId))
    );
    const revealsSnap = await getDocs(
      query(collection(db, 'santaReveals'), where('eventId', '==', eventId))
    );
    const batch = writeBatch(db);
    matchesSnap.docs.forEach((d) => batch.delete(d.ref));
    revealsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'events', eventId), {
      isMatched: false,
      matchedAt: null,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `matches/${eventId}`);
  }
}

export async function clearAllParticipantsAndMatches(
  eventId = DEFAULT_EVENT_ID
): Promise<{ deletedParticipants: number; deletedMatches: number; deletedReveals: number }> {
  try {
    const [participantsSnap, matchesSnap, revealsSnap, eventSnap] = await Promise.all([
      getDocs(query(collection(db, 'participants'), where('eventId', '==', eventId))),
      getDocs(query(collection(db, 'matches'), where('eventId', '==', eventId))),
      getDocs(query(collection(db, 'santaReveals'), where('eventId', '==', eventId))),
      getDoc(doc(db, 'events', eventId)),
    ]);

    const refsToDelete = [
      ...participantsSnap.docs.map((d) => d.ref),
      ...matchesSnap.docs.map((d) => d.ref),
      ...revealsSnap.docs.map((d) => d.ref),
    ];

    // Commit in safe chunks below Firestore's 500-operation batch limit
    const CHUNK_SIZE = 420;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    if (eventSnap.exists()) {
      await updateDoc(doc(db, 'events', eventId), {
        isMatched: false,
        matchedAt: null,
        participantCount: 0,
        registrationOpen: true,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      deletedParticipants: participantsSnap.size,
      deletedMatches: matchesSnap.size,
      deletedReveals: revealsSnap.size,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `participants/${eventId}`);
  }
}

export async function fetchMyGifteeMatch(
  participantKey: string
): Promise<{ locked: boolean; match: MatchAssignment | null }> {
  try {
    const snap = await getDoc(doc(db, 'matches', participantKey));
    if (!snap.exists()) return { locked: false, match: null };
    const d = snap.data();
    return {
      locked: false,
      match: {
        eventId: String(d.eventId),
        giverKey: String(d.giverKey),
        recipientName: String(d.recipientName),
        recipientAvatarId: String(d.recipientAvatarId),
        recipientHobbies: Array.isArray(d.recipientHobbies) ? d.recipientHobbies.map(String) : [],
        recipientAddress: {
          line1: String(d.recipientAddress?.line1 || ''),
          line2: String(d.recipientAddress?.line2 || ''),
          landmark: String(d.recipientAddress?.landmark || ''),
          city: String(d.recipientAddress?.city || ''),
          state: String(d.recipientAddress?.state || ''),
          postalCode: String(d.recipientAddress?.postalCode || ''),
          phone: String(d.recipientAddress?.phone || ''),
        },
      },
    };
  } catch (err) {
    // Expected server-clock lock before gifteeRevealAt!
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission')) {
      return { locked: true, match: null };
    }
    handleFirestoreError(err, OperationType.GET, `matches/${participantKey}`);
  }
}

export async function fetchMySecretSantaIdentity(
  participantKey: string
): Promise<{ locked: boolean; reveal: SantaIdentityReveal | null }> {
  try {
    const snap = await getDoc(doc(db, 'santaReveals', participantKey));
    if (!snap.exists()) return { locked: false, reveal: null };
    const d = snap.data();
    return {
      locked: false,
      reveal: {
        eventId: String(d.eventId),
        recipientKey: String(d.recipientKey),
        santaName: String(d.santaName),
        santaAvatarId: String(d.santaAvatarId),
        santaHobbies: Array.isArray(d.santaHobbies) ? d.santaHobbies.map(String) : [],
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission')) {
      return { locked: true, reveal: null };
    }
    handleFirestoreError(err, OperationType.GET, `santaReveals/${participantKey}`);
  }
}

export async function checkIsAuthorizedAdmin(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified || !email) return false;
  const normalized = email.trim().toLowerCase();
  if (normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }

  try {
    const emailHash = await sha256Hex(normalized);
    const [byUid, byEmailHash] = await Promise.all([
      getDoc(doc(db, 'admins', uid)),
      getDoc(doc(db, 'admins', emailHash)),
    ]);
    return byUid.exists() || byEmailHash.exists();
  } catch {
    return false;
  }
}

export async function listAdminAccounts(): Promise<AdminAccount[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: String(data.email || ''),
          displayName: String(data.displayName || ''),
          createdAt: toDateSafe(data.createdAt, new Date()),
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addCoAdminAccount(
  email: string,
  displayName: string
): Promise<AdminAccount> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 160) {
    throw new Error('Please enter a valid Google email address.');
  }
  if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('This email is already the primary organizer.');
  }

  const emailHash = await sha256Hex(normalizedEmail);
  const path = `admins/${emailHash}`;
  const cleanName = displayName.trim().slice(0, 100);
  try {
    await setDoc(doc(db, 'admins', emailHash), {
      email: normalizedEmail,
      displayName: cleanName,
      createdAt: serverTimestamp(),
    });
    return {
      id: emailHash,
      email: normalizedEmail,
      displayName: cleanName,
      createdAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeCoAdminAccount(adminId: string): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await deleteDoc(doc(db, 'admins', adminId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
