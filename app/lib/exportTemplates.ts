import { Expense } from '../types/expense';
import { format, parseISO, startOfMonth, endOfMonth, subMonths, isWithinInterval } from 'date-fns';

export interface GeneratedExport {
  content: string;
  filename: string;
  mimeType: string;
  format: 'csv' | 'json';
}

export interface ExportTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  badgeClass: string;
  accentColor: string;
  defaultFormat: 'csv' | 'json';
  generate: (expenses: Expense[]) => GeneratedExport;
}

function csv(content: string, filename: string): GeneratedExport {
  return { content, filename, mimeType: 'text/csv;charset=utf-8;', format: 'csv' };
}

function json(obj: unknown, filename: string): GeneratedExport {
  return { content: JSON.stringify(obj, null, 2), filename, mimeType: 'application/json', format: 'json' };
}

export const TEMPLATES: ExportTemplate[] = [
  {
    id: 'tax-report',
    name: 'Tax Report',
    description: 'Categorized expenses with subtotals, ready for filing',
    icon: '🧾',
    badgeClass: 'bg-blue-100 text-blue-700',
    accentColor: '#3b82f6',
    defaultFormat: 'csv',
    generate: (expenses) => {
      const byCategory: Record<string, Expense[]> = {};
      expenses.forEach((e) => { (byCategory[e.category] ??= []).push(e); });
      const rows = ['Category,Date,Description,Amount'];
      let grandTotal = 0;
      Object.entries(byCategory)
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([cat, exps]) => {
          const sub = exps.reduce((s, e) => s + e.amount, 0);
          grandTotal += sub;
          exps
            .sort((a, b) => a.date.localeCompare(b.date))
            .forEach((e) => {
              rows.push(`${cat},${e.date},"${e.description.replace(/"/g, '""')}",${e.amount.toFixed(2)}`);
            });
          rows.push(`,,,Subtotal: $${sub.toFixed(2)}`);
          rows.push('');
        });
      rows.push(`GRAND TOTAL,,,${grandTotal.toFixed(2)}`);
      return csv(rows.join('\n'), `tax_report_${new Date().getFullYear()}`);
    },
  },
  {
    id: 'monthly-summary',
    name: 'Monthly Summary',
    description: 'Month-by-month totals with transaction counts and top category',
    icon: '📅',
    badgeClass: 'bg-emerald-100 text-emerald-700',
    accentColor: '#10b981',
    defaultFormat: 'csv',
    generate: (expenses) => {
      const byMonth: Record<string, Expense[]> = {};
      expenses.forEach((e) => { (byMonth[e.date.slice(0, 7)] ??= []).push(e); });
      const rows = ['Month,Transactions,Total ($),Avg per Transaction ($),Top Category'];
      Object.entries(byMonth)
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([month, exps]) => {
          const total = exps.reduce((s, e) => s + e.amount, 0);
          const catMap: Record<string, number> = {};
          exps.forEach((e) => { catMap[e.category] = (catMap[e.category] ?? 0) + e.amount; });
          const top = Object.entries(catMap).sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';
          rows.push(
            `${format(parseISO(`${month}-01`), 'MMMM yyyy')},${exps.length},${total.toFixed(2)},${(total / exps.length).toFixed(2)},${top}`
          );
        });
      return csv(rows.join('\n'), `monthly_summary_${new Date().getFullYear()}`);
    },
  },
  {
    id: 'category-analysis',
    name: 'Category Analysis',
    description: 'Spending distribution with percentages and per-transaction averages',
    icon: '📊',
    badgeClass: 'bg-violet-100 text-violet-700',
    accentColor: '#8b5cf6',
    defaultFormat: 'json',
    generate: (expenses) => {
      const total = expenses.reduce((s, e) => s + e.amount, 0);
      const byCategory: Record<string, { count: number; amount: number; percentage: number; avgTransaction: number }> = {};
      expenses.forEach((e) => {
        const c = (byCategory[e.category] ??= { count: 0, amount: 0, percentage: 0, avgTransaction: 0 });
        c.count++;
        c.amount += e.amount;
      });
      Object.values(byCategory).forEach((c) => {
        c.percentage = parseFloat(((c.amount / total) * 100).toFixed(1));
        c.avgTransaction = parseFloat((c.amount / c.count).toFixed(2));
        c.amount = parseFloat(c.amount.toFixed(2));
      });
      return json(
        {
          generatedAt: new Date().toISOString(),
          totalAmount: parseFloat(total.toFixed(2)),
          totalTransactions: expenses.length,
          categories: Object.fromEntries(
            Object.entries(byCategory).sort(([, a], [, b]) => b.amount - a.amount)
          ),
        },
        'category_analysis'
      );
    },
  },
  {
    id: 'full-backup',
    name: 'Full Backup',
    description: 'Complete snapshot with all fields and metadata for safe-keeping',
    icon: '💾',
    badgeClass: 'bg-gray-100 text-gray-600',
    accentColor: '#6b7280',
    defaultFormat: 'json',
    generate: (expenses) => {
      const total = expenses.reduce((s, e) => s + e.amount, 0);
      const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
      return json(
        {
          version: '1.0',
          application: 'ExpenseTracker',
          exportedAt: new Date().toISOString(),
          summary: {
            totalRecords: expenses.length,
            totalAmount: parseFloat(total.toFixed(2)),
            dateRange: expenses.length
              ? { from: sorted[0].date, to: sorted[sorted.length - 1].date }
              : null,
          },
          expenses,
        },
        `expense_backup_${format(new Date(), 'yyyy-MM-dd')}`
      );
    },
  },
  {
    id: 'budget-overview',
    name: 'Budget Overview',
    description: 'Current month vs last month with change indicators per category',
    icon: '💰',
    badgeClass: 'bg-amber-100 text-amber-700',
    accentColor: '#f59e0b',
    defaultFormat: 'csv',
    generate: (expenses) => {
      const now = new Date();
      const thisRange = { start: startOfMonth(now), end: endOfMonth(now) };
      const lastRange = { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) };
      const inRange = (e: Expense, r: { start: Date; end: Date }) => {
        try { return isWithinInterval(parseISO(e.date), r); } catch { return false; }
      };
      const curr = expenses.filter((e) => inRange(e, thisRange));
      const last = expenses.filter((e) => inRange(e, lastRange));
      const cats = ['Food', 'Transportation', 'Entertainment', 'Shopping', 'Bills', 'Other'];
      const rows = ['Category,Last Month ($),This Month ($),Change ($),Change (%)'];
      cats.forEach((cat) => {
        const l = last.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
        const c = curr.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
        const d = c - l;
        const pct = l > 0 ? `${d >= 0 ? '+' : ''}${((d / l) * 100).toFixed(1)}%` : '—';
        rows.push(`${cat},${l.toFixed(2)},${c.toFixed(2)},${d >= 0 ? '+' : ''}${d.toFixed(2)},${pct}`);
      });
      const lt = last.reduce((s, e) => s + e.amount, 0);
      const ct = curr.reduce((s, e) => s + e.amount, 0);
      const dt = ct - lt;
      rows.push(`TOTAL,${lt.toFixed(2)},${ct.toFixed(2)},${dt >= 0 ? '+' : ''}${dt.toFixed(2)},${lt > 0 ? `${dt >= 0 ? '+' : ''}${((dt / lt) * 100).toFixed(1)}%` : '—'}`);
      return csv(rows.join('\n'), `budget_overview_${format(now, 'MMM_yyyy').toLowerCase()}`);
    },
  },
];
