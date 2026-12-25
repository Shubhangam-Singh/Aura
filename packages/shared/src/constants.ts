/** The fixed vibe tags. The database holds the same list; a test keeps them in step. */
export const VIBE_TAGS = [
  { id: 'music', label: 'Music', color: '#FF5A36' },
  { id: 'dance', label: 'Dance', color: '#FFB22E' },
  { id: 'foodie', label: 'Foodie', color: '#F2784B' },
  { id: 'chai', label: 'Chai', color: '#C9833F' },
  { id: 'outdoors', label: 'Outdoors', color: '#5E9E6E' },
  { id: 'gamer', label: 'Gaming', color: '#4FA8E8' },
  { id: 'bookish', label: 'Books', color: '#8FBF6A' },
  { id: 'sporty', label: 'Sports', color: '#6FD6C0' },
  { id: 'artsy', label: 'Art', color: '#E9604F' },
  { id: 'techie', label: 'Tech', color: '#35B7B1' },
  { id: 'film', label: 'Films', color: '#D9A441' },
  { id: 'comedy', label: 'Comedy', color: '#F4D35E' },
] as const;

export type VibeTag = (typeof VIBE_TAGS)[number]['id'];

export const tagInfo = (id: string) => VIBE_TAGS.find((t) => t.id === id);

export const INTENTS = [
  { id: 'dating', label: 'Dating' },
  { id: 'friends', label: 'Friends' },
  { id: 'open', label: 'Seeing where it goes' },
] as const;
export type Intent = (typeof INTENTS)[number]['id'];

export const GENDERS = [
  { id: 'woman', label: 'Woman', plural: 'Women' },
  { id: 'man', label: 'Man', plural: 'Men' },
  { id: 'nonbinary', label: 'Non-binary', plural: 'Non-binary people' },
] as const;
export type Gender = (typeof GENDERS)[number]['id'];

export const REPORT_REASONS = [
  { id: 'under_18', label: 'Seems under 18' },
  { id: 'harassment', label: 'Harassment' },
  { id: 'threats', label: 'Threats or violence' },
  { id: 'sexual_content', label: 'Sexual content' },
  { id: 'intimate_images', label: 'Intimate images shared without consent' },
  { id: 'fake_profile', label: 'Fake profile' },
  { id: 'spam_scam', label: 'Spam or scam' },
  { id: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['id'];

export const POSES: Record<string, string> = {
  left_cheek: 'Put your hand on your left cheek',
  thumbs_up: 'Give a thumbs up next to your face',
  peace_sign: 'Hold a peace sign next to your face',
  hand_on_head: 'Rest your hand on top of your head',
  cover_one_eye: 'Cover one eye with your hand',
  touch_nose: 'Touch the tip of your nose',
};

export const TERMS_VERSION = '1';
export const MAX_MESSAGE = 500;
export const MAX_BIO = 120;
export const MAX_NAME = 30;
/** Below this many visible people the room says it is still filling up. */
export const FEW_PEOPLE = 8;
export const ROOM_REFRESH_MS = 25_000;
export const EMERGENCY_NUMBER = '112';

export const LEGAL_PAGES = [
  { slug: 'terms', title: 'Terms' },
  { slug: 'privacy', title: 'Privacy Policy' },
  { slug: 'guidelines', title: 'Community Guidelines' },
  { slug: 'child-safety', title: 'Child Safety Standards' },
] as const;
