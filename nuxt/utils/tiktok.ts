
export const PRIVACY_LEVELS = [
  'PUBLIC_TO_EVERYONE',
  'MUTUAL_FOLLOW_FRIENDS',
  'FOLLOWER_OF_CREATOR',
  'SELF_ONLY',
] as const;

export type PrivacyLevel = (typeof PRIVACY_LEVELS)[number];

export function isPrivacyLevel(value: unknown): value is PrivacyLevel {
  return typeof value === 'string' && (PRIVACY_LEVELS as readonly string[]).includes(value);
}

export type CreatorInfo = {
  nickname: string;
  username: string | null;
  avatarUrl: string | null;
  privacyLevelOptions: PrivacyLevel[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number;
};

export const PRIVACY_LABELS: Record<PrivacyLevel, string> = {
  PUBLIC_TO_EVERYONE: 'Tout le monde',
  MUTUAL_FOLLOW_FRIENDS: 'Amis',
  FOLLOWER_OF_CREATOR: 'Abonnés',
  SELF_ONLY: 'Moi uniquement',
};

export type PublishChoices = {
  privacyLevel: PrivacyLevel | null;
  commercialContent: boolean;
  yourBrand: boolean;
  brandedContent: boolean;
};

export function brandedContentBlockedReason(privacyLevel: PrivacyLevel | null): string | null {
  if (privacyLevel !== 'SELF_ONLY') {
    return null;
  }

  return 'Un contenu sponsorisé ne peut pas être publié en « Moi uniquement ».';
}

export function publishBlockedReason(choices: PublishChoices): string | null {
  if (choices.privacyLevel === null) {
    return 'Choisissez qui peut voir cette publication.';
  }
  if (choices.commercialContent && !choices.yourBrand && !choices.brandedContent) {
    return 'Indiquez s’il s’agit de votre marque ou d’un contenu sponsorisé.';
  }
  if (choices.brandedContent) {
    const blocked = brandedContentBlockedReason(choices.privacyLevel);
    if (blocked !== null) {
      return blocked;
    }
  }

  return null;
}

export function canPublish(choices: PublishChoices): boolean {
  return publishBlockedReason(choices) === null;
}

const STATUS_LABELS: Record<string, string> = {
  PROCESSING_UPLOAD: 'TikTok reçoit la vidéo…',
  PROCESSING_DOWNLOAD: 'TikTok traite la vidéo…',
  SEND_TO_USER_INBOX: 'Brouillon déposé dans votre boîte de réception TikTok.',
  PUBLISH_COMPLETE: 'Publication terminée.',
  FAILED: 'La publication a échoué.',
};

export function statusLabelFor(status: string): string {
  return STATUS_LABELS[status] ?? 'Traitement en cours chez TikTok…';
}

export function postUrlFor(username: string | null, postId: string): string | null {
  if (!username || !postId) {
    return null;
  }

  return `https://www.tiktok.com/@${username}/video/${postId}`;
}
