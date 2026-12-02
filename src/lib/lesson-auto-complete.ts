export const AUTO_COMPLETE_RATIO = 0.9;
export const AUTO_COMPLETE_REARM_BELOW = 0.8;

export type AutoCompleteInput = {
  position: number;
  duration: number;
  armed: boolean;
  completed: boolean;
  completeAt?: number;
  rearmBelow?: number;
};

export type AutoCompleteResult = {
  nextArmed: boolean;
  shouldComplete: boolean;
  ratio: number;
};

/** Pure watch-progress gate used by Classroom to auto-mark video lessons complete. */
export function evaluateAutoComplete({
  position,
  duration,
  armed,
  completed,
  completeAt = AUTO_COMPLETE_RATIO,
  rearmBelow = AUTO_COMPLETE_REARM_BELOW,
}: AutoCompleteInput): AutoCompleteResult {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) {
    return { nextArmed: armed, shouldComplete: false, ratio: 0 };
  }

  const ratio = Math.min(1, Math.max(0, position / duration));
  let nextArmed = armed;
  if (ratio < rearmBelow) nextArmed = true;

  const shouldComplete = !completed && nextArmed && ratio >= completeAt;
  if (shouldComplete) nextArmed = false;

  return { nextArmed, shouldComplete, ratio };
}

/** After a manual uncomplete, decide whether auto-complete may fire again at the current playhead. */
export function armedAfterUncomplete(position: number, duration: number, completeAt = AUTO_COMPLETE_RATIO) {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return true;
  return position / duration < completeAt;
}
