import type { Tema } from './types';

export function applyTheme(tema: Tema): void {
  const gelap =
    tema === 'gelap' ||
    (tema === 'sistem' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  document.documentElement.classList.toggle('dark', gelap);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', gelap ? '#0a0a0a' : '#e7a008');
  try {
    localStorage.setItem('spkrt-tema', tema);
  } catch {
    // abaikan
  }
}
