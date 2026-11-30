import { describe, expect, it } from 'vitest';
import { normalizePhone, whatsappDeepLink, whatsappUrl } from '../lib/phone';

describe('normalizePhone', () => {
  it('mengubah 0812… menjadi 62812…', () => {
    expect(normalizePhone('0812-3456-7890').value).toBe('6281234567890');
  });

  it('membiarkan 62… dan +62…', () => {
    expect(normalizePhone('6281234567890').value).toBe('6281234567890');
    expect(normalizePhone('+62 812 3456 7890').value).toBe('6281234567890');
  });

  it('mengubah 812… menjadi 62812…', () => {
    expect(normalizePhone('81234567890').value).toBe('6281234567890');
  });

  it('menolak nomor terlalu pendek', () => {
    const result = normalizePhone('0812');
    expect(result.ok).toBe(false);
  });

  it('menolak nomor tanpa awalan yang dikenal', () => {
    expect(normalizePhone('1234567890').ok).toBe(false);
  });

  it('membuat tautan WhatsApp', () => {
    expect(whatsappUrl('6281234567890')).toBe('https://wa.me/6281234567890');
    expect(whatsappDeepLink('6281234567890')).toBe(
      'whatsapp://send?phone=6281234567890',
    );
  });
});
