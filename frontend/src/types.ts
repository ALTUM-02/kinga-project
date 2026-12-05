export type Kind = "email" | "sms" | "link" | "qr" | "app" | "file";

export interface Finding {
  weight: number;
  title: string;
  detail: string;
  tip: string;
  category: string;
}
export interface MetaItem {
  label: string;
  value: string;
}
export interface CategoryScore {
  name: string;
  score: number;
}

/** Shape shared by server scans and local (password / pattern) checks. */
export interface ResultData {
  id?: string;
  kind: string;
  label?: string;
  risk: number;
  verdict: string;
  summary: string;
  findings: Finding[];
  meta: MetaItem[];
  categories: CategoryScore[];
  tips: string[];
  highlights: string[];
  evidence: string;
  live?: boolean;
  createdAt?: string;
}

export interface Scan extends ResultData {
  id: string;
  label: string;
  live: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
}

export interface Stats {
  total: number;
  highRisk: number;
  averageRisk: number;
  byKind: { kind: string; count: number }[];
  trend: number[];
  lastScanAt: string | null;
}
