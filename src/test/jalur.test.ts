import { describe, expect, it } from 'vitest';
import { JALUR_SEP, buildJalurKomoditas } from '../lib/master/path';
import type { MasterJSON } from '../lib/master/types';

const master: MasterJSON = {
  versi: 'test',
  kelompok: [{ k: '01', n: 'MAKANAN' }],
  subkelompok: [{ k: '011', n: 'SEREAL' }],
  kelas: [{ k: '0111', n: 'SEREAL-SEREALAN' }],
  komoditas: [{ k: '0111001', n: 'BERAS', q: [['006', '118 SUPER']] }],
};

describe('jalur komoditas', () => {
  it('membangun jalur kelompok › subkelompok › kelas', () => {
    const map = buildJalurKomoditas(master);
    expect(map.get('0111001')).toBe(['MAKANAN', 'SEREAL', 'SEREAL-SEREALAN'].join(JALUR_SEP));
  });

  it('mengembalikan peta kosong bila master belum tersedia', () => {
    expect(buildJalurKomoditas(null).size).toBe(0);
  });
});
