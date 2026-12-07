/**
 * Pure simulation clock service computing simulated time progression, deadlines, and formatted clock readouts.
 */
export const ClockService = {
  /**
   * Computes elapsed simulated minutes from simulatedStartTime to currentTime.
   */
  getElapsedMinutes(startTimeIso: string, currentTimeIso: string): number {
    const startMs = Date.parse(startTimeIso);
    const currentMs = Date.parse(currentTimeIso);
    if (Number.isNaN(startMs) || Number.isNaN(currentMs)) {
      return 0;
    }
    return Math.max(0, Math.floor((currentMs - startMs) / 60_000));
  },

  /**
   * Resolves an offset in minutes from simulatedStartTime into an ISO timestamp.
   */
  addMinutes(baseTimeIso: string, minutes: number): string {
    const baseMs = Date.parse(baseTimeIso);
    if (Number.isNaN(baseMs)) {
      return new Date().toISOString();
    }
    return new Date(baseMs + Math.max(0, minutes) * 60_000).toISOString();
  },

  /**
   * Advances simulatedCurrentTime by minutesToAdvance, clamped at simulatedEndTime.
   */
  advanceClock(
    currentTimeIso: string,
    endTimeIso: string,
    minutesToAdvance: number,
  ): { readonly nextTimeIso: string; readonly reachedEnd: boolean } {
    const currentMs = Date.parse(currentTimeIso);
    const endMs = Date.parse(endTimeIso);
    const deltaMs = Math.max(0, minutesToAdvance) * 60_000;

    if (Number.isNaN(currentMs) || Number.isNaN(endMs)) {
      return { nextTimeIso: currentTimeIso, reachedEnd: false };
    }

    const candidateMs = Math.min(endMs, currentMs + deltaMs);
    return {
      nextTimeIso: new Date(candidateMs).toISOString(),
      reachedEnd: candidateMs >= endMs,
    };
  },

  /**
   * Computes overall shift progression percentage between start and end times.
   */
  getProgressPercent(
    startTimeIso: string,
    currentTimeIso: string,
    endTimeIso: string,
  ): number {
    const startMs = Date.parse(startTimeIso);
    const currentMs = Date.parse(currentTimeIso);
    const endMs = Date.parse(endTimeIso);
    if (
      Number.isNaN(startMs) ||
      Number.isNaN(currentMs) ||
      Number.isNaN(endMs) ||
      endMs <= startMs
    ) {
      return 0;
    }
    const ratio = (currentMs - startMs) / (endMs - startMs);
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  },

  /**
   * Formats a simulated ISO timestamp into HH:MM workplace shift clock format (UTC-neutral).
   */
  formatClockDisplay(timeIso: string): string {
    const parsed = new Date(timeIso);
    if (Number.isNaN(parsed.getTime())) {
      return '--:--';
    }
    const hours = String(parsed.getUTCHours()).padStart(2, '0');
    const minutes = String(parsed.getUTCMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  },

  /**
   * Determines whether a due timestamp has passed relative to the current simulation clock.
   */
  isOverdue(dueAtIso: string, currentTimeIso: string): boolean {
    const dueMs = Date.parse(dueAtIso);
    const currentMs = Date.parse(currentTimeIso);
    if (Number.isNaN(dueMs) || Number.isNaN(currentMs)) {
      return false;
    }
    return currentMs > dueMs;
  },
} as const;
