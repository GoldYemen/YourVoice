import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

/**
 * Password hashing built on Node's native scrypt.
 *
 * Zero external dependencies (no native build step), and the stored format is
 * self-describing so the parameters can be changed later without breaking
 * existing hashes:
 *
 *   scrypt$<saltHex>$<derivedKeyHex>
 */
const PREFIX = 'scrypt';
const SALT_BYTES = 16;
const KEY_BYTES = 64;

/** Hash a plain-text password into a storable string. */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(password, salt, KEY_BYTES);
  return `${PREFIX}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/** Constant-time verification of a password against a stored hash. */
export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== PREFIX) return false;

  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (salt.length === 0 || expected.length === 0) return false;

  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
