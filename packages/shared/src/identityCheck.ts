const MADE_UP = /placeholder|change-?me|(your|my)[-_]?(company|domain|name|app|email|org|college)|@(domain|company)\./i;

/** What still has to be filled in before real people may use the app. Empty means ready. */
export function identityProblems(identity: { bundleId: string; supportEmail: string }): string[] {
  const problems: string[] = [];
  if ((/\.(invalid|test|example|localhost)$|@example\./i.test(identity.supportEmail) || MADE_UP.test(identity.supportEmail)) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identity.supportEmail)) {
    problems.push('supportEmail is a placeholder');
  }
  if ((/^com\.example\b/i.test(identity.bundleId) || MADE_UP.test(identity.bundleId)) || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(identity.bundleId)) {
    problems.push('bundleId is a placeholder');
  }
  return problems;
}
