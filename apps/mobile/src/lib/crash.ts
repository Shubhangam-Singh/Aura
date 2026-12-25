/** Component names from a React component stack. No messages, paths or values. */
export function crashPlace(componentStack: string | null | undefined): string {
  return (componentStack ?? '')
    .split('\n')
    .map((line) => line.trim().match(/^(?:at\s+|in\s+)?([A-Z][A-Za-z]*)/)?.[1])
    .filter(Boolean)
    .slice(0, 12)
    .join('\n');
}
