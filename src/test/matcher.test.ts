import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Matcher } from '../lib/match/engine';
import type { MasterJSON } from '../lib/master/types';

const SEED_PATH = resolve(process.cwd(), 'public/seed/master.json');
const seedTersedia = existsSync(SEED_PATH);
const master: MasterJSON | null = seedTersedia
  ? (JSON.parse(readFileSync(SEED_PATH, 'utf8')) as MasterJSON)
  : null;

describe('matcher dengan data master nyata', () => {
  it.skipIf(!seedTersedia)('beras 118 super → 0111001006, Cocok', () => {
    const matcher = new Matcher(master as MasterJSON);
    const result = matcher.match('beras 118 super');
    expect(result.status).toBe('cocok');
    expect(result.best?.full).toBe('0111001006');
    expect(result.best?.komNama).toBe('BERAS');
    expect(result.best?.kuaNama).toBe('118 SUPER');
  });

  it.skipIf(!seedTersedia)('zara tanpa komoditas → Perlu dicek lintas komoditas', () => {
    const matcher = new Matcher(master as MasterJSON);
    const result = matcher.match('zara');
    expect(result.status).toBe('perlu-dicek');
    expect(result.best?.kuaNama).toBe('ZARA');
    const komoditas = new Set(result.recommendations.map((item) => item.komKode));
    expect(komoditas.size).toBeGreaterThan(1);
  });

  it.skipIf(!seedTersedia)('asdfghjk → Tidak cocok', () => {
    const matcher = new Matcher(master as MasterJSON);
    const result = matcher.match('asdfghjk');
    expect(result.status).toBe('tidak-cocok');
  });

  it.skipIf(!seedTersedia)('menghasilkan 5–8 rekomendasi unik bila tersedia', () => {
    const matcher = new Matcher(master as MasterJSON);
    const result = matcher.match('beras 118 super');
    expect(result.recommendations.length).toBeGreaterThanOrEqual(5);
    expect(result.recommendations.length).toBeLessThanOrEqual(8);
    const unik = new Set(result.recommendations.map((item) => item.full));
    expect(unik.size).toBe(result.recommendations.length);
  });
});
