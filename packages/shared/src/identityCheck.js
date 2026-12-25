// Plain JavaScript on purpose: Expo reads app.config.ts with Node, which cannot load a TypeScript file from it.
const MADE_UP = /placeholder|change-?me|(your|my)[-_]?(company|domain|name|app|email|org|college)|@(domain|company)\./i;

/** What still has to be filled in before real people may use the app. Empty means ready. */
exports.identityProblems = function identityProblems(identity) {
  const { bundleId, supportEmail } = identity;
  const problems = [];
  if (/\.(invalid|test|example|localhost)$|@example\./i.test(supportEmail) || MADE_UP.test(supportEmail) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(supportEmail)) {
    problems.push('supportEmail is a placeholder');
  }
  if (/^com\.example\b/i.test(bundleId) || MADE_UP.test(bundleId) || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(bundleId)) {
    problems.push('bundleId is a placeholder');
  }
  return problems;
};
