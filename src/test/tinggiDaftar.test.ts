import { createRef } from 'react';
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useTinggiDaftar } from '../lib/useTinggiDaftar';

const deskriptorAsli = Object.getOwnPropertyDescriptor(window, 'innerHeight');

/** Buat elemen tiruan dengan posisi top terhadap dokumen yang diketahui. */
function elemenDenganPosisi(posisiDokumen: number): HTMLDivElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      top: posisiDokumen,
      bottom: 0,
      left: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
    }) as unknown as DOMRect;
  return el;
}

function setTinggiLayar(tinggi: number): void {
  Object.defineProperty(window, 'innerHeight', {
    value: tinggi,
    configurable: true,
    writable: true,
  });
}

describe('useTinggiDaftar', () => {
  afterEach(() => {
    if (deskriptorAsli) Object.defineProperty(window, 'innerHeight', deskriptorAsli);
    else Reflect.deleteProperty(window, 'innerHeight');
  });

  it('menghitung sisa ruang sampai di atas navigasi bawah', () => {
    setTinggiLayar(800);
    const ref = { current: elemenDenganPosisi(100) };

    const { result } = renderHook(() => useTinggiDaftar(ref));

    // 800 − 100 (posisi daftar) − 92 (tab bawah + safe area) = 608
    expect(result.current).toBe(608);
  });

  it('tidak pernah di bawah tinggi minimum meski konten di atas sangat panjang', () => {
    setTinggiLayar(800);
    const ref = { current: elemenDenganPosisi(2000) };

    const { result } = renderHook(() => useTinggiDaftar(ref));

    expect(result.current).toBe(200);
  });

  it('mengembalikan undefined bila daftar belum ada di layar', () => {
    const ref = createRef<HTMLDivElement>();

    const { result } = renderHook(() => useTinggiDaftar(ref));

    expect(result.current).toBeUndefined();
  });
});
