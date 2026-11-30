export interface KodeNama {
  k: string;
  n: string;
}

/** [kodeKualitas(3), namaKualitas] */
export type KualitasPair = [string, string];

export interface Komoditas {
  /** 7 digit: kelompok(2) + subkelompok(1) + kelas(1) + komoditas(3) */
  k: string;
  n: string;
  q: KualitasPair[];
}

export interface MasterJSON {
  versi: string;
  kelompok: KodeNama[];
  subkelompok: KodeNama[];
  kelas: KodeNama[];
  komoditas: Komoditas[];
}

export interface ParseIssue {
  row?: number;
  code?: string;
  message: string;
}

export interface DuplicateInfo {
  code: string;
  rows: number[];
  names: string[];
}

export interface ParseReport {
  counts: {
    kelompok: number;
    subkelompok: number;
    kelas: number;
    komoditas: number;
    kualitas: number;
  };
  warnings: ParseIssue[];
  errors: ParseIssue[];
  duplicates: DuplicateInfo[];
  commodityNameConflicts: DuplicateInfo[];
}

export interface MasterParseResult {
  master: MasterJSON;
  report: ParseReport;
}

export interface MasterEntry {
  komKode: string;
  komNama: string;
  kuaKode: string;
  kuaNama: string;
  full: string;
  combined: string;
}
