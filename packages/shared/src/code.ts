/** A join code is 4 characters for the event plus 6 (rotating) or 16 (poster). */
const CODE = /^[2-9A-HJKMNP-TV-Z]{10}([2-9A-HJKMNP-TV-Z]{10})?$/;

export function parseJoinCode(input: string): string | null {
  let text = input.trim();
  const link = text.match(/[?&]code=([^&#\s]+)/i);
  if (link) text = link[1]!;
  else if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return null;
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE.test(code) ? code : null;
}

export const joinLink = (scheme: string, code: string) => `${scheme}://join?code=${code}`;

/** Shown under the QR for people typing it in. */
export const spacedCode = (code: string) => code.replace(/(.{4})(?=.)/g, '$1 ');
