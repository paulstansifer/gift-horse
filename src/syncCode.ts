/**
 * Sync code helpers.
 *
 * Generated codes use 20 characters from a 32-character alphabet (Crockford-style lowercase,
 * omitting ambiguous i/l/o/u) = 100 bits of entropy, formatted as `xxxx-xxxx-xxxx-xxxx-xxxx`.
 * Custom codes of 16-64 characters (`[A-Za-z0-9_-]`) are also accepted.
 */

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'; // 32 chars (no i, l, o, u)
const GENERATED_LEN = 20;
const VALID_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** Generate a new random sync code (formatted with hyphens for readability). */
export function generateSyncCode(): string {
  const bytes = new Uint8Array(GENERATED_LEN);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < GENERATED_LEN; i++) {
    raw += ALPHABET[bytes[i] & 31];
  }
  return formatSyncCode(raw);
}

/**
 * Normalize user input into the canonical Firestore document ID:
 * strips whitespace and hyphens, and lowercases 20-char generated codes.
 */
export function normalizeSyncCode(raw: string): string {
  const cleaned = raw.trim().replace(/[\s-]+/g, '');
  // Generated codes are case-insensitive; lowercase if it matches the generated alphabet + length.
  if (cleaned.length === GENERATED_LEN && /^[0-9a-zA-Z]+$/.test(cleaned)) {
    return cleaned.toLowerCase();
  }
  return cleaned;
}

/** Check whether a normalized sync code satisfies Firestore Security Rules. */
export function isValidSyncCode(normalized: string): boolean {
  return VALID_RE.test(normalized);
}

/** Format a canonical 20-char sync code into 4-char groups for display; pass custom codes through. */
export function formatSyncCode(code: string): string {
  const n = normalizeSyncCode(code);
  if (n.length === GENERATED_LEN && /^[0-9a-z]+$/.test(n)) {
    return n.match(/.{1,4}/g)!.join('-');
  }
  return n;
}

/** Build a shareable invite URL with the sync code in the hash fragment (never sent to the server). */
export function inviteUrl(code: string, baseUrl?: string): string {
  const base = baseUrl ?? `${location.origin}${location.pathname}`;
  return `${base}#/join/${encodeURIComponent(formatSyncCode(code))}`;
}
