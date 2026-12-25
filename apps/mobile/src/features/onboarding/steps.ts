import type { Me } from '../../lib/api';

export const STEPS = ['birth_date', 'name', 'preferences', 'photos', 'tags', 'intent', 'selfie', 'terms'] as const;
export type Step = (typeof STEPS)[number];

/** Where to resume, worked out from what the server already has, so closing the app loses nothing. */
export function nextStep(me: Me, photosConfirmed: boolean): Step {
  if (!me.has_birth_date) return 'birth_date';
  if (!me.first_name) return 'name';
  if (!me.gender || me.show_me.length === 0) return 'preferences';
  if (me.photos.length === 0) return 'photos';
  const pastPhotos = photosConfirmed || me.vibe_tags.length > 0;
  if (!pastPhotos) return 'photos';
  if (me.vibe_tags.length !== 3) return 'tags';
  if (!me.intent) return 'intent';
  if (me.verification_status === 'none' || me.verification_status === 'rejected') return 'selfie';
  return 'terms';
}

export const stepBefore = (step: Step): Step | null => STEPS[STEPS.indexOf(step) - 1] ?? null;
export const stepAfter = (step: Step): Step | null => STEPS[STEPS.indexOf(step) + 1] ?? null;

/** Someone can look back at an earlier step, but never ahead of what the server has. */
export function stepShown(furthest: Step, lookingAt: Step | null): Step {
  return lookingAt && STEPS.indexOf(lookingAt) < STEPS.indexOf(furthest) ? lookingAt : furthest;
}
