/**
 * Recognized administrator email list (role check only; never stores passwords).
 * Actual authentication is always enforced by Firebase Authentication and Firestore rules.
 */
const ADMIN_EMAILS = new Set(["leopoldremscheid@icloud.com"]);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}
