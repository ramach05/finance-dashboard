import { describe, expect, it } from 'vitest';
import { generateRefreshToken, hashPassword, hashToken, verifyPassword } from './password.util';

describe('password.util', () => {
  it('verifies a correct password', () => {
    const stored = hashPassword('DemoPass123!');
    expect(verifyPassword('DemoPass123!', stored)).toBe(true);
  });

  it('rejects a wrong password', () => {
    const stored = hashPassword('DemoPass123!');
    expect(verifyPassword('wrong', stored)).toBe(false);
  });

  it('produces unique salts', () => {
    expect(hashPassword('same')).not.toBe(hashPassword('same'));
  });

  it('rejects malformed hashes', () => {
    expect(verifyPassword('x', 'plain-sha256-hash')).toBe(false);
  });

  it('generates url-safe tokens of 64 chars', () => {
    const token = generateRefreshToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBe(64);
  });

  it('hashes tokens deterministically', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});
