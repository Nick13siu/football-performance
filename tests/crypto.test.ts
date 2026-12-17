import { describe, it, expect } from 'vitest';
import { encryptCalendar, decryptCalendar } from '../src/crypto/calendarCrypto';

describe('Kalender-Verschlüsselung', () => {
  it('Roundtrip und falsches Passwort', async () => {
    const text = 'BEGIN:VCALENDAR\nÄÖÜ ß\nEND:VCALENDAR' + 'x'.repeat(100000);
    const enc = await encryptCalendar(text, 'richtig lang und geheim');
    expect(enc.data).not.toContain('VCALENDAR');
    expect(await decryptCalendar(enc, 'richtig lang und geheim')).toBe(text);
    await expect(decryptCalendar(enc, 'falsch')).rejects.toThrow('Passwort');
  });
});
