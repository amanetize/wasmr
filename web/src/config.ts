// Build-time settings, from environment variables (GitHub repository variables in CI).

/**
 * Sentry DSN for error reports. Empty means error reporting is off: nothing is sent and the
 * Sentry code is never downloaded. Set VITE_SENTRY_DSN to turn it on (see README).
 */
export const SENTRY_DSN: string = (import.meta.env.VITE_SENTRY_DSN ?? "").trim();

/** Release name attached to error reports: the commit the site was built from. Empty outside CI. */
export const RELEASE: string = (import.meta.env.VITE_RELEASE ?? "").trim();
