export interface ExportRecord {
  id: string;
  timestamp: string;
  templateId: string;
  templateName: string;
  templateIcon: string;
  format: string;
  destination: string;
  destinationLabel: string;
  recordCount: number;
  totalAmount: number;
  status: 'completed' | 'failed';
  filename: string;
}

const KEY = 'expense_export_history';

export function getExportHistory(): ExportRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function addExportRecord(record: Omit<ExportRecord, 'id'>): void {
  const history = getExportHistory();
  history.unshift({ ...record, id: Math.random().toString(36).slice(2, 10) });
  localStorage.setItem(KEY, JSON.stringify(history.slice(0, 50)));
}

export function clearExportHistory(): void {
  localStorage.removeItem(KEY);
}
