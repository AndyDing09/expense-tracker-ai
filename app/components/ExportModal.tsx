'use client';

import { useState, useMemo } from 'react';
import { Expense, CATEGORIES, Category, CATEGORY_COLORS } from '../types/expense';
import { formatCurrency, formatDate } from '../lib/utils';
import { exportAsCSV, exportAsJSON, exportAsPDF } from '../lib/exportFormats';
import {
  X,
  Download,
  Calendar,
  Tag,
  Eye,
  EyeOff,
  FileText,
  Code,
  Printer,
} from 'lucide-react';

type ExportFormat = 'csv' | 'json' | 'pdf';

interface FormatOption {
  id: ExportFormat;
  label: string;
  ext: string;
  description: string;
  icon: React.ReactNode;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: 'csv',
    label: 'CSV',
    ext: '.csv',
    description: 'Excel & Sheets compatible',
    icon: <FileText className="h-5 w-5" />,
  },
  {
    id: 'json',
    label: 'JSON',
    ext: '.json',
    description: 'Structured data format',
    icon: <Code className="h-5 w-5" />,
  },
  {
    id: 'pdf',
    label: 'PDF',
    ext: '.pdf',
    description: 'Print-ready report',
    icon: <Printer className="h-5 w-5" />,
  },
];

interface Props {
  expenses: Expense[];
  isOpen: boolean;
  onClose: () => void;
}

export default function ExportModal({ expenses, isOpen, onClose }: Props) {
  const today = new Date().toISOString().slice(0, 10);

  const [format, setFormat] = useState<ExportFormat>('csv');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Set<Category>>(
    new Set(CATEGORIES)
  );
  const [filename, setFilename] = useState(`expenses_${today}`);
  const [isExporting, setIsExporting] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filtered = useMemo(() => {
    return expenses.filter((exp) => {
      if (dateFrom && exp.date < dateFrom) return false;
      if (dateTo && exp.date > dateTo) return false;
      if (!selectedCategories.has(exp.category)) return false;
      return true;
    });
  }, [expenses, dateFrom, dateTo, selectedCategories]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered]
  );

  function toggleCategory(cat: Category) {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  }

  function toggleAllCategories() {
    if (selectedCategories.size === CATEGORIES.length) {
      setSelectedCategories(new Set());
    } else {
      setSelectedCategories(new Set(CATEGORIES));
    }
  }

  async function handleExport() {
    if (filtered.length === 0 || !filename.trim() || dateRangeInvalid) return;
    setIsExporting(true);
    await new Promise((r) => setTimeout(r, 500));
    try {
      const name = filename.trim();
      if (format === 'csv') exportAsCSV(filtered, name);
      else if (format === 'json') exportAsJSON(filtered, name);
      else exportAsPDF(filtered, name);
      if (format !== 'pdf') onClose();
    } finally {
      setIsExporting(false);
    }
  }

  if (!isOpen) return null;

  const selectedFmt = FORMAT_OPTIONS.find((f) => f.id === format)!;
  const canExport = filtered.length > 0 && filename.trim() && !dateRangeInvalid;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative bg-white w-full sm:max-w-xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[88vh] rounded-t-2xl">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900 leading-tight">Export Expenses</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {expenses.length} total record{expenses.length !== 1 ? 's' : ''} available
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors -mr-1 mt-0.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">
          {/* Format picker */}
          <section>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Format
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {FORMAT_OPTIONS.map((opt) => {
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setFormat(opt.id)}
                    className={`flex flex-col items-center gap-2.5 py-4 px-2 rounded-xl border-2 transition-all ${
                      active
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-xl transition-colors ${
                        active ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {opt.icon}
                    </div>
                    <div className="text-center">
                      <p
                        className={`text-sm font-bold leading-tight ${
                          active ? 'text-indigo-700' : 'text-gray-700'
                        }`}
                      >
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5 leading-snug">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Date range */}
          <section>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Date Range
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1.5">From</label>
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || today}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1.5">To</label>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  max={today}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 transition-colors"
                />
              </div>
            </div>
            {dateRangeInvalid && (
              <p className="text-xs text-red-500 mt-1.5">Start date must be before end date.</p>
            )}
            {(dateFrom || dateTo) && !dateRangeInvalid && (
              <button
                onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="text-xs text-gray-400 hover:text-gray-600 mt-1.5 transition-colors"
              >
                Clear dates
              </button>
            )}
          </section>

          {/* Category filter */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" />
                Categories
              </p>
              <button
                onClick={toggleAllCategories}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                {selectedCategories.size === CATEGORIES.length ? 'Deselect all' : 'Select all'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = selectedCategories.has(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all ${
                      active
                        ? 'text-white border-transparent'
                        : 'text-gray-500 border-gray-200 bg-white hover:border-gray-300'
                    }`}
                    style={active ? { backgroundColor: CATEGORY_COLORS[cat] } : {}}
                  >
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 transition-colors ${
                        active ? 'bg-white/60' : ''
                      }`}
                      style={!active ? { backgroundColor: CATEGORY_COLORS[cat] } : {}}
                    />
                    {cat}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Filename */}
          <section>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Filename
            </p>
            <div
              className={`flex items-center border rounded-lg overflow-hidden transition-all focus-within:ring-2 focus-within:ring-indigo-300 focus-within:border-indigo-400 ${
                !filename.trim() ? 'border-red-300' : 'border-gray-200'
              }`}
            >
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="flex-1 text-sm px-3 py-2.5 focus:outline-none min-w-0"
                placeholder="expenses_export"
                spellCheck={false}
              />
              <span className="px-3 py-2.5 bg-gray-50 border-l border-gray-200 text-sm text-gray-400 font-medium select-none shrink-0">
                {selectedFmt.ext}
              </span>
            </div>
            {!filename.trim() && (
              <p className="text-xs text-red-500 mt-1.5">Filename is required.</p>
            )}
          </section>

          {/* Summary banner */}
          <section>
            {filtered.length === 0 ? (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-amber-500 text-xl">⚠️</div>
                <p className="text-sm text-amber-700 font-medium">
                  No records match the current filters. Adjust the date range or categories.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-indigo-900">
                    {filtered.length} record{filtered.length !== 1 ? 's' : ''} ready to export
                  </p>
                  <p className="text-xs text-indigo-500 mt-0.5">
                    {selectedCategories.size} of {CATEGORIES.length} categories
                    {dateFrom || dateTo
                      ? ` · ${dateFrom || '…'} → ${dateTo || '…'}`
                      : ' · All dates'}
                  </p>
                </div>
                <p className="text-2xl font-extrabold text-indigo-700 shrink-0">
                  {formatCurrency(totalAmount)}
                </p>
              </div>
            )}
          </section>

          {/* Data preview */}
          {filtered.length > 0 && (
            <section>
              <button
                onClick={() => setShowPreview((p) => !p)}
                className="flex items-center gap-2 w-full text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors mb-3"
              >
                {showPreview ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                Data Preview
                <span className="ml-auto normal-case font-normal text-gray-400">
                  {showPreview ? 'Hide' : `Show first 5 of ${filtered.length}`}
                </span>
              </button>

              {showPreview && (
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200">
                          {['Date', 'Category', 'Amount', 'Description'].map((col) => (
                            <th
                              key={col}
                              className="text-left px-3 py-2.5 font-semibold text-gray-500 whitespace-nowrap"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filtered.slice(0, 5).map((exp) => (
                          <tr key={exp.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-3 py-2.5 text-gray-500 whitespace-nowrap">
                              {formatDate(exp.date)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold text-white"
                                style={{ backgroundColor: CATEGORY_COLORS[exp.category] }}
                              >
                                {exp.category}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-bold text-gray-900 tabular-nums whitespace-nowrap">
                              {formatCurrency(exp.amount)}
                            </td>
                            <td className="px-3 py-2.5 text-gray-500 max-w-[160px] truncate">
                              {exp.description}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filtered.length > 5 && (
                    <div className="px-3 py-2 bg-gray-50 border-t border-gray-100 text-center text-[11px] text-gray-400">
                      + {filtered.length - 5} more record{filtered.length - 5 !== 1 ? 's' : ''} not shown
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors rounded-lg hover:bg-gray-200"
          >
            Cancel
          </button>

          <button
            onClick={handleExport}
            disabled={!canExport || isExporting}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-all shadow-sm"
          >
            {isExporting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Exporting…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export {filtered.length > 0 ? `${filtered.length} Record${filtered.length !== 1 ? 's' : ''}` : ''}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
