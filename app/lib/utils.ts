import { Expense, FilterState } from '../types/expense';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export function getTodayString(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function filterExpenses(expenses: Expense[], filters: FilterState): Expense[] {
  return expenses.filter((exp) => {
    if (filters.category !== 'All' && exp.category !== filters.category) return false;

    if (filters.dateFrom && exp.date < filters.dateFrom) return false;
    if (filters.dateTo && exp.date > filters.dateTo) return false;

    if (filters.search) {
      const q = filters.search.toLowerCase();
      if (
        !exp.description.toLowerCase().includes(q) &&
        !exp.category.toLowerCase().includes(q)
      ) {
        return false;
      }
    }

    return true;
  });
}

export function getTotalByCategory(expenses: Expense[]): Record<string, number> {
  return expenses.reduce<Record<string, number>>((acc, exp) => {
    acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
    return acc;
  }, {});
}

export function getMonthlyTotals(expenses: Expense[]): { month: string; total: number }[] {
  const map: Record<string, number> = {};
  expenses.forEach((exp) => {
    const key = exp.date.slice(0, 7); // YYYY-MM
    map[key] = (map[key] || 0) + exp.amount;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, total]) => ({
      month: format(parseISO(`${month}-01`), 'MMM yyyy'),
      total,
    }));
}

export function getCurrentMonthExpenses(expenses: Expense[]): Expense[] {
  const now = new Date();
  const start = startOfMonth(now);
  const end = endOfMonth(now);
  return expenses.filter((exp) => {
    try {
      return isWithinInterval(parseISO(exp.date), { start, end });
    } catch {
      return false;
    }
  });
}

export function exportToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Amount', 'Category', 'Description'];
  const rows = expenses.map((exp) => [
    exp.date,
    exp.amount.toFixed(2),
    exp.category,
    `"${exp.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `expenses_${getTodayString()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
