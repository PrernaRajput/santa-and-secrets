export type ThemeId = 'santa' | 'chocolate' | 'funny';

export type GenderCategory = 'all' | 'female' | 'male' | 'neutral';

export type AppStep =
  | 'invitation'
  | 'start'
  | 'join'
  | 'avatar'
  | 'details'
  | 'hub';

export type ImportProvider = 'blinkit' | 'amazon' | 'zomato' | 'flipkart';

export interface ParticipantAddress {
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
}

export interface ParticipantProfile {
  id: string;
  eventId: string;
  invitationHash: string;
  name: string;
  address: ParticipantAddress;
  hobbies: string[];
  avatarId: string;
  genderPreference: GenderCategory;
  selectedTheme: ThemeId;
  hasJoined: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface SecretSantaEvent {
  id: string;
  name: string;
  timezone: string;
  registrationOpen: boolean;
  registrationDeadline: Date;
  gifteeRevealAt: Date;
  giftDeadline: Date;
  santaIdentityRevealAt: Date;
  isMatched: boolean;
  matchedAt: Date | null;
  participantCount: number;
  createdBy: string;
}

export interface InvitationRecord {
  tokenHash: string;
  eventId: string;
  label: string;
  status: 'pending' | 'claimed' | 'revoked';
  participantKey: string;
  expiresAt: Date;
  createdAt: Date;
  claimedAt: Date | null;
}

export interface MatchAssignment {
  eventId: string;
  giverKey: string;
  recipientName: string;
  recipientAvatarId: string;
  recipientHobbies: string[];
  recipientAddress: ParticipantAddress;
}

export interface SantaIdentityReveal {
  eventId: string;
  recipientKey: string;
  santaName: string;
  santaAvatarId: string;
  santaHobbies: string[];
}

export interface AvatarDefinition {
  id: string;
  name: string;
  category: 'female' | 'male' | 'neutral';
  bgFrom: string;
  bgTo: string;
  skin: string;
  hairColor: string;
  hatStyle:
    | 'santa'
    | 'beanie'
    | 'reindeer'
    | 'elf'
    | 'penguin'
    | 'hijab-santa'
    | 'headphones'
    | 'earmuffs'
    | 'bow'
    | 'goggles'
    | 'holly'
    | 'antlers'
    | 'buns'
    | 'gingerbread'
    | 'snowman'
    | 'none';
  sweaterColor: string;
  scarfColor?: string;
  hasGlasses?: boolean;
  hasBeard?: boolean;
  hasRedNose?: boolean;
  hairStyle: 'long' | 'short' | 'curly' | 'bun' | 'twin-buns' | 'braids' | 'none';
  expression: 'happy' | 'wink' | 'excited' | 'cozy';
}

export interface HobbyOption {
  id: string;
  label: string;
  emoji: string;
}

export interface AdminAccount {
  id: string;
  email: string;
  displayName: string;
  createdAt: Date;
}
