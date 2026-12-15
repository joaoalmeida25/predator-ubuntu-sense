export const MIN_POLL_INTERVAL_SECONDS = 3;
export const MAX_POLL_INTERVAL_SECONDS = 60;
export const DEFAULT_POLL_INTERVAL_SECONDS = 5;

export const clampPollInterval = (seconds: number): number => {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_POLL_INTERVAL_SECONDS;
  }

  return Math.min(
    MAX_POLL_INTERVAL_SECONDS,
    Math.max(MIN_POLL_INTERVAL_SECONDS, Math.round(seconds)),
  );
};
