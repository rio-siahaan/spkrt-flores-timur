import { describe, expect, it } from 'vitest';
import { normalize } from '../lib/match/normalize';

describe('normalize', () => {
  it('huruf besar, hapus diakritik, tanda baca menjadi spasi', () => {
    expect(normalize('  Bèras   Merah!! ')).toBe('BERAS MERAH');
  });

  it('mengubah & menjadi DAN', () => {
    expect(normalize('Minyak & Gula')).toBe('MINYAK DAN GULA');
  });

  it('menerapkan sinonim MIE → MI', () => {
    expect(normalize('mie instan')).toBe('MI INSTAN');
  });

  it('menyatukan angka dan simbol', () => {
    expect(normalize('118-SUPER (2M)')).toBe('118 SUPER 2M');
  });
});
