import { getMaster } from '../db';
import { Matcher } from './engine';
import type { MatchResult } from './engine';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

let matcher: Matcher | null = null;
let matcherVersi = '';

async function ensureMatcher(): Promise<Matcher> {
  const master = await getMaster();
  if (!master) {
    throw new Error('Data master belum tersedia di perangkat. Hubungkan internet sekali untuk mengunduh.');
  }
  if (!matcher || matcherVersi !== master.versi) {
    ctx.postMessage({ type: 'building' });
    matcher = new Matcher(master);
    matcherVersi = master.versi;
  }
  return matcher;
}

ctx.onmessage = async (event: MessageEvent) => {
  const data = event.data as { type?: string; items?: string[] };
  if (data?.type !== 'match' || !Array.isArray(data.items)) return;

  const items = data.items;
  try {
    const engine = await ensureMatcher();
    const results: MatchResult[] = [];
    for (let i = 0; i < items.length; i++) {
      results.push(engine.match(items[i]));
      if ((i + 1) % 10 === 0 || i === items.length - 1) {
        ctx.postMessage({ type: 'progress', done: i + 1, total: items.length });
        // Beri kesempatan pesan progres terkirim ke UI.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    ctx.postMessage({ type: 'result', results });
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
