/**
 * The scheduled job sends either a dedicated secret (preferred: MAINTENANCE_SECRET, at least 32
 * characters) or the service key exactly as the function has it.
 */
export function jobAllowed(token: string, maintenanceSecret: string, serviceKey: string): boolean {
  if (!token) return false;
  return same(token, serviceKey) || (maintenanceSecret.length >= 32 && same(token, maintenanceSecret));
}

function same(a: string, b: string) {
  if (!b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
