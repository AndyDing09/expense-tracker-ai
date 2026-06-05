import { Expense } from '../types/expense';

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAsCSV(expenses: Expense[], filename: string): void {
  const headers = ['Date', 'Category', 'Amount', 'Description'];
  const rows = expenses.map((exp) => [
    exp.date,
    exp.category,
    exp.amount.toFixed(2),
    `"${exp.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadBlob(csv, `${filename}.csv`, 'text/csv;charset=utf-8;');
}

export function exportAsJSON(expenses: Expense[], filename: string): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    totalRecords: expenses.length,
    totalAmount: parseFloat(expenses.reduce((s, e) => s + e.amount, 0).toFixed(2)),
    expenses: expenses.map(({ id: _id, createdAt: _c, ...rest }) => rest),
  };
  downloadBlob(JSON.stringify(payload, null, 2), `${filename}.json`, 'application/json');
}

export function exportAsPDF(expenses: Expense[], filename: string): void {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const rows = expenses
    .map(
      (exp) => `
      <tr>
        <td>${exp.date}</td>
        <td><span class="badge" style="background:${categoryColor(exp.category)}">${exp.category}</span></td>
        <td class="amount">$${exp.amount.toFixed(2)}</td>
        <td class="desc">${exp.description.replace(/</g, '&lt;')}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${filename}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, Arial, sans-serif; padding: 32px; color: #111827; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #e5e7eb; }
    h1 { font-size: 22px; font-weight: 700; color: #111827; }
    .meta { color: #6b7280; font-size: 12px; margin-top: 4px; }
    .summary { text-align: right; }
    .summary .total { font-size: 24px; font-weight: 800; color: #4f46e5; }
    .summary .count { font-size: 12px; color: #6b7280; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { background: #f9fafb; }
    th { text-align: left; padding: 10px 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; border-bottom: 1px solid #e5e7eb; }
    td { padding: 9px 12px; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; color: #fff; font-size: 11px; font-weight: 600; }
    .amount { font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; }
    th:last-child, td.desc { max-width: 240px; }
    .footer { margin-top: 20px; padding-top: 12px; border-top: 1px solid #e5e7eb; display: flex; justify-content: flex-end; }
    .footer .grand-total { font-size: 15px; font-weight: 700; color: #111827; }
    .footer .grand-total span { color: #4f46e5; }
    @media print { @page { margin: 1.5cm; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Expense Report</h1>
      <p class="meta">Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
    </div>
    <div class="summary">
      <div class="total">$${total.toFixed(2)}</div>
      <div class="count">${expenses.length} expense${expenses.length !== 1 ? 's' : ''}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr><th>Date</th><th>Category</th><th style="text-align:right">Amount</th><th>Description</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="footer">
    <div class="grand-total">Total &nbsp;<span>$${total.toFixed(2)}</span></div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 300);
  }
}

function categoryColor(category: string): string {
  const colors: Record<string, string> = {
    Food: '#f59e0b',
    Transportation: '#3b82f6',
    Entertainment: '#8b5cf6',
    Shopping: '#ec4899',
    Bills: '#ef4444',
    Other: '#6b7280',
  };
  return colors[category] ?? '#6b7280';
}
