import { describe, expect, it } from 'vitest';
import { splitItems } from '../lib/match/split';

describe('splitItems', () => {
  it('memisah baris baru, koma, titik koma, dan titik', () => {
    const { items } = splitItems('beras 2.5 kg, gula pasir. minyak');
    expect(items).toEqual(['beras 2.5 kg', 'gula pasir', 'minyak']);
  });

  it('tidak memisah titik desimal', () => {
    const { items } = splitItems('seng 2.5 kg; kawat 1.25 mm');
    expect(items).toEqual(['seng 2.5 kg', 'kawat 1.25 mm']);
  });

  it('membuang item kosong dan membatasi 300', () => {
    const text = Array.from({ length: 320 }, (_, index) => `item ${index}`).join('\n');
    const result = splitItems(text);
    expect(result.items).toHaveLength(300);
    expect(result.truncated).toBe(true);
  });

  it('memisah titik di akhir kalimat', () => {
    const { items } = splitItems('beras. gula; minyak');
    expect(items).toEqual(['beras', 'gula', 'minyak']);
  });
});
