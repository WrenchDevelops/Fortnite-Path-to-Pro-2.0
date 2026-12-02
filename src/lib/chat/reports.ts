/** Shared player-report categories and validation helpers. */

export const REPORT_CATEGORIES = [
  { id: 'harassment', label: 'Harassment or abuse' },
  { id: 'spam', label: 'Spam or scam' },
  { id: 'inaccurate_pr', label: 'Inaccurate PR' },
  { id: 'other', label: 'Something else' },
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number]['id'];
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export type AdminReport = {
  id: string;
  category: string;
  categoryLabel: string;
  reason: string;
  evidenceKeys: string[];
  evidenceUrl: string;
  status: ReportStatus;
  createdAt: number;
  resolution?: string;
  reporter: { uid: string; username: string; displayName: string };
  reported: {
    uid: string;
    username: string;
    displayName: string;
    powerRanking?: string;
    trackerUrl?: string;
    trioFinderRestricted?: boolean;
    profileHref?: string;
  };
};

export const MAX_REPORT_EVIDENCE = 3;
export const MAX_REPORT_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const REPORT_EVIDENCE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export function isReportCategory(value: unknown): value is ReportCategory {
  return typeof value === 'string' && REPORT_CATEGORIES.some((item) => item.id === value);
}

export function reportCategoryLabel(category: string) {
  return REPORT_CATEGORIES.find((item) => item.id === category)?.label || 'Something else';
}

export function evidenceRequired(category: ReportCategory) {
  return category === 'inaccurate_pr';
}
