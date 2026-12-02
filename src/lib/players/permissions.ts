import { accessForCourse, type PaymentRecord } from '../masterclass-access';

export type TrioTier = 'beginner' | 'intermediate' | 'advanced' | 'premium' | 'fighting';
export const tierOrder: TrioTier[] = ['premium', 'fighting', 'advanced', 'intermediate', 'beginner'];
export function trioTier(records: PaymentRecord[], ids: Record<TrioTier, string>, now = Date.now()): TrioTier | null {
  for (const tier of tierOrder) {
    if (!ids[tier]) continue;
    const own = records.filter(record => record.roomType !== 'trio');
    const state = accessForCourse(ids[tier], own, now);
    if (state === 'owned' || state === 'subscribed') return tier;
  }
  return null;
}
export function canDiscover(viewer: TrioTier, player: TrioTier) {
  if (viewer === 'advanced' || viewer === 'premium' || viewer === 'fighting') return true;
  return player === 'premium' || player === 'fighting' || player === 'beginner' || (viewer === 'intermediate' && player === 'intermediate');
}

/** Directory browsing is a paid capability; the tier itself does not limit who a paid member can see. */
export function canBrowseDirectory(viewer: TrioTier | null): viewer is TrioTier {
  return viewer !== null;
}

/** Starting a Trio invitation is intentionally stricter than receiving one. */
export function canInitiateTrioInvite(viewer: TrioTier | null): viewer is TrioTier {
  return viewer !== null;
}
