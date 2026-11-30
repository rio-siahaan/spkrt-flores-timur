import Fuse from 'fuse.js';
import { MATCH_CONFIG, type MatchStatus } from './config';
import { normalize, tokenize } from './normalize';
import type { MasterEntry, MasterJSON } from '../master/types';

interface InternalEntry extends MasterEntry {
  normKua: string;
  normKom: string;
  normCombined: string;
}

interface CommodityRef {
  k: string;
  n: string;
  norm: string;
}

interface Scored {
  entry: InternalEntry;
  score: number;
  exact: boolean;
}

export interface MatchCandidate {
  full: string;
  komKode: string;
  komNama: string;
  kuaKode: string;
  kuaNama: string;
  score: number;
  exact: boolean;
}

export interface MatchResult {
  input: string;
  normalized: string;
  status: MatchStatus;
  best: MatchCandidate | null;
  recommendations: MatchCandidate[];
  alasan?: string;
}

function tokenCoverage(queryTokens: string[], targetNorm: string): number {
  if (!queryTokens.length || !targetNorm) return 0;
  const target = new Set(targetNorm.split(' '));
  let total = 0;
  let hit = 0;
  for (const token of queryTokens) {
    const weight = /^\d+$/.test(token) ? MATCH_CONFIG.NUMERIC_TOKEN_WEIGHT : 1;
    total += weight;
    if (target.has(token)) hit += weight;
  }
  return total === 0 ? 0 : hit / total;
}

function combineScore(fuseScore: number, coverage: number): number {
  const base = 0.6 * (1 - fuseScore) + 0.4 * coverage;
  return Math.max(0, Math.min(1, base));
}

function toCandidate(item: Scored): MatchCandidate {
  return {
    full: item.entry.full,
    komKode: item.entry.komKode,
    komNama: item.entry.komNama,
    kuaKode: item.entry.kuaKode,
    kuaNama: item.entry.kuaNama,
    score: item.score,
    exact: item.exact,
  };
}

function diversifyByCommodity(items: Scored[], limit: number): Scored[] {
  const result: Scored[] = [];
  const rest: Scored[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!seen.has(item.entry.komKode)) {
      seen.add(item.entry.komKode);
      result.push(item);
    } else {
      rest.push(item);
    }
  }
  return [...result, ...rest].slice(0, limit);
}

export class Matcher {
  private entries: InternalEntry[] = [];
  private byKom = new Map<string, InternalEntry[]>();
  private commodityExact = new Map<string, CommodityRef[]>();
  private qualityExact = new Map<string, InternalEntry[]>();
  private combinedExact = new Map<string, InternalEntry>();
  private commodityFuse: Fuse<CommodityRef>;
  private globalFuse: Fuse<InternalEntry>;
  private qualityFuseCache = new Map<string, Fuse<InternalEntry>>();

  /** Jumlah entri kualitas yang diindeks. */
  readonly size: number;

  constructor(master: MasterJSON) {
    for (const kom of master.komoditas) {
      const normKom = normalize(kom.n);
      const list: InternalEntry[] = [];
      for (const [kuaKode, kuaNama] of kom.q) {
        const full = `${kom.k}${kuaKode}`;
        const normKua = normalize(kuaNama);
        const entry: InternalEntry = {
          komKode: kom.k,
          komNama: kom.n,
          kuaKode,
          kuaNama,
          full,
          combined: `${kom.n} ${kuaNama}`.trim(),
          normKua,
          normKom,
          normCombined: `${normKom} ${normKua}`.trim(),
        };
        this.entries.push(entry);
        list.push(entry);

        const qList = this.qualityExact.get(normKua);
        if (qList) qList.push(entry);
        else this.qualityExact.set(normKua, [entry]);

        if (!this.combinedExact.has(entry.normCombined)) {
          this.combinedExact.set(entry.normCombined, entry);
        }
      }
      this.byKom.set(kom.k, list);

      const ref: CommodityRef = { k: kom.k, n: kom.n, norm: normKom };
      const existing = this.commodityExact.get(normKom);
      if (existing) existing.push(ref);
      else this.commodityExact.set(normKom, [ref]);
    }
    this.size = this.entries.length;

    const commodityRefs = [...this.commodityExact.values()].flat();
    this.commodityFuse = new Fuse(commodityRefs, {
      keys: ['norm'],
      includeScore: true,
      ignoreLocation: true,
      threshold: MATCH_CONFIG.FUSE_COMMODITY_THRESHOLD,
      minMatchCharLength: 3,
    });

    this.globalFuse = new Fuse(this.entries, {
      keys: ['normCombined', 'normKua'],
      includeScore: true,
      ignoreLocation: true,
      threshold: MATCH_CONFIG.FUSE_GLOBAL_THRESHOLD,
      minMatchCharLength: 2,
    });
  }

  private getQualityFuse(komKode: string): Fuse<InternalEntry> {
    const cached = this.qualityFuseCache.get(komKode);
    if (cached) return cached;
    const fuse = new Fuse(this.byKom.get(komKode) ?? [], {
      keys: ['normKua'],
      includeScore: true,
      ignoreLocation: true,
      threshold: MATCH_CONFIG.FUSE_GLOBAL_THRESHOLD,
      minMatchCharLength: 1,
    });
    this.qualityFuseCache.set(komKode, fuse);
    return fuse;
  }

  private detectCommodity(
    tokens: string[],
  ): { refs: CommodityRef[]; consumed: number; exact: boolean } | null {
    const maxN = Math.min(MATCH_CONFIG.COMMODITY_NGRAM_MAX, tokens.length);
    for (let n = maxN; n >= 1; n--) {
      const phrase = tokens.slice(0, n).join(' ');
      if (phrase.length < 3) continue;

      const exact = this.commodityExact.get(phrase);
      if (exact && exact.length) {
        return { refs: exact, consumed: n, exact: true };
      }

      if (n <= 3) {
        const results = this.commodityFuse.search(phrase, { limit: 5 });
        const accepted = results.filter(
          (r) => (r.score ?? 1) <= MATCH_CONFIG.FUSE_COMMODITY_THRESHOLD,
        );
        if (accepted.length) {
          return {
            refs: accepted.map((r) => r.item),
            consumed: n,
            exact: false,
          };
        }
      }
    }
    return null;
  }

  private globalSearch(tokens: string[], queryNorm: string): Scored[] {
    const map = new Map<string, Scored>();

    const add = (entry: InternalEntry, score: number, exact: boolean) => {
      const prev = map.get(entry.full);
      if (!prev || score > prev.score) map.set(entry.full, { entry, score, exact });
    };

    for (const entry of this.qualityExact.get(queryNorm) ?? []) add(entry, 1, true);
    const combined = this.combinedExact.get(queryNorm);
    if (combined) add(combined, 1, true);

    const results = this.globalFuse.search(queryNorm, { limit: 60 });
    for (const result of results) {
      const entry = result.item;
      const fuseScore = result.score ?? 1;
      const coverage = Math.max(
        tokenCoverage(tokens, entry.normKua),
        tokenCoverage(tokens, entry.normCombined),
      );
      add(entry, combineScore(fuseScore, coverage), false);
    }

    return [...map.values()].sort((a, b) => b.score - a.score);
  }

  private padFromCommodities(items: Scored[], komCodes: string[]): Scored[] {
    if (items.length >= MATCH_CONFIG.MIN_RECOMMENDATIONS) return items;
    const used = new Set(items.map((item) => item.entry.full));
    const padded = [...items];
    for (const komKode of komCodes) {
      for (const entry of this.byKom.get(komKode) ?? []) {
        if (used.has(entry.full)) continue;
        used.add(entry.full);
        padded.push({ entry, score: 0.4, exact: false });
        if (padded.length >= MATCH_CONFIG.MIN_RECOMMENDATIONS) {
          return padded;
        }
      }
    }
    return padded;
  }

  private finalize(
    ranked: Scored[],
    komCodes: string[],
    ambiguousQuality: boolean,
    alasan: string | undefined,
    input: string,
    normalized: string,
  ): MatchResult {
    const best = ranked[0] ?? null;
    const second = ranked[1];
    let status: MatchStatus;

    if (!best || best.score < MATCH_CONFIG.CEK_MIN) {
      status = 'tidak-cocok';
    } else if (ambiguousQuality) {
      status = 'perlu-dicek';
    } else if (best.exact) {
      status = 'cocok';
    } else if (
      best.score >= MATCH_CONFIG.COCOK_MIN &&
      (!second || best.score - second.score >= MATCH_CONFIG.MARGIN_MIN)
    ) {
      status = 'cocok';
    } else {
      status = 'perlu-dicek';
    }

    let recommendations = ranked;
    if (komCodes.length) {
      recommendations = this.padFromCommodities(ranked, komCodes);
    }
    if (ambiguousQuality) {
      recommendations = diversifyByCommodity(recommendations, MATCH_CONFIG.MAX_RECOMMENDATIONS);
    } else {
      recommendations = recommendations.slice(0, MATCH_CONFIG.MAX_RECOMMENDATIONS);
    }

    let finalAlasan = alasan;
    if (status === 'tidak-cocok') {
      finalAlasan = 'Tidak ada kecocokan yang cukup kuat.';
    }

    return {
      input,
      normalized,
      status,
      best: best ? toCandidate(best) : null,
      recommendations: recommendations.map(toCandidate),
      alasan: finalAlasan,
    };
  }

  match(input: string): MatchResult {
    const normalized = normalize(input);
    const tokens = tokenize(normalized);
    if (!tokens.length) {
      return {
        input,
        normalized,
        status: 'tidak-cocok',
        best: null,
        recommendations: [],
        alasan: 'Input kosong.',
      };
    }

    const detected = this.detectCommodity(tokens);
    let candidates: Scored[] = [];
    let ambiguousQuality = false;
    let alasan: string | undefined;

    // Nama kualitas yang persis sama harus diprioritaskan di atas fuzzy
    // komoditas. Contoh: "zara" adalah nama kualitas, bukan komoditas.
    const exactQualityFirst =
      (this.qualityExact.get(normalized)?.length ?? 0) > 0 &&
      !this.commodityExact.has(normalized);

    if (detected && !exactQualityFirst) {
      const komCodes = [...new Set(detected.refs.map((ref) => ref.k))];
      const restTokens = tokens.slice(detected.consumed);
      const restNorm = restTokens.join(' ');

      if (!restNorm) {
        alasan = 'Kualitas belum disebutkan.';
        for (const komKode of komCodes) {
          for (const entry of this.byKom.get(komKode) ?? []) {
            candidates.push({ entry, score: 0.95, exact: false });
          }
        }
      } else {
        for (const komKode of komCodes) {
          const entries = this.byKom.get(komKode) ?? [];
          for (const entry of entries) {
            if (entry.normKua === restNorm) {
              candidates.push({ entry, score: 1, exact: true });
            }
          }
          const fuse = this.getQualityFuse(komKode);
          for (const result of fuse.search(restNorm, { limit: 40 })) {
            const entry = result.item;
            const coverage = tokenCoverage(restTokens, entry.normKua);
            const score = combineScore(result.score ?? 1, coverage);
            const exact = entry.normKua === restNorm;
            candidates.push({ entry, score: exact ? 1 : score, exact });
          }
        }

        if (!candidates.length || Math.max(...candidates.map((c) => c.score)) < MATCH_CONFIG.CEK_MIN) {
          // Fallback global bila pencarian di dalam komoditas tidak menghasilkan apa pun.
          const global = this.globalSearch(tokens, normalized);
          candidates.push(...global);
        }
      }

      const ranked = this.dedupe(candidates);
      return this.finalize(
        ranked,
        komCodes,
        false,
        alasan,
        input,
        normalized,
      );
    }

    // Tidak ada komoditas terdeteksi → pencarian global.
    candidates = this.globalSearch(tokens, normalized);

    const exactQualityEntries = this.qualityExact.get(normalized) ?? [];
    const distinctKom = new Set(exactQualityEntries.map((entry) => entry.komKode));
    if (distinctKom.size > 1) {
      ambiguousQuality = true;
      alasan = `Nama kualitas ini muncul di ${distinctKom.size} komoditas. Sebutkan nama komoditasnya.`;
    }

    const ranked = this.dedupe(candidates);
    return this.finalize(ranked, [], ambiguousQuality, alasan, input, normalized);
  }

  private dedupe(items: Scored[]): Scored[] {
    const map = new Map<string, Scored>();
    for (const item of items) {
      const prev = map.get(item.entry.full);
      if (!prev || item.score > prev.score) map.set(item.entry.full, item);
    }
    return [...map.values()].sort(
      (a, b) => b.score - a.score || a.entry.full.localeCompare(b.entry.full),
    );
  }
}
