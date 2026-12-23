export interface BirthdayCelebrationAudioState {
  hasStartedForRun: boolean;
  isCurrentlyPlaying: boolean;
}

export type BirthdaySongTriggerReason = 'countdown_complete' | 'manual_button';

/**
 * Determines whether the birthday celebration music should start or resume,
 * preventing duplicate or overlapping playback when revisiting sections or
 * re-triggering the celebration without an explicit replay.
 */
export function shouldStartBirthdayCelebrationAudio(
  state: BirthdayCelebrationAudioState,
  reason: BirthdaySongTriggerReason
): boolean {
  if (reason === 'manual_button') {
    return !state.isCurrentlyPlaying;
  }
  return !state.hasStartedForRun && !state.isCurrentlyPlaying;
}
