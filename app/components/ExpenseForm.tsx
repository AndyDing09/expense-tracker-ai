'use client';

import { useState, useEffect } from 'react';
import { ExpenseFormData, Expense, CATEGORIES, Category } from '../types/expense';
import { getTodayString } from '../lib/utils';
import { DollarSign, Tag, FileText, Calendar } from 'lucide-react';

interface Props {
  onSubmit: (data: ExpenseFormData) => void;
  onCancel?: () => void;
  editingExpense?: Expense | null;
}

const EMPTY_FORM: ExpenseFormData = {
  amount: '',
  category: 'Food',
  description: '',
  date: getTodayString(),
};

interface Errors {
  amount?: string;
  description?: string;
  date?: string;
}

export default function ExpenseForm({ onSubmit, onCancel, editingExpense }: Props) {
  const [form, setForm] = useState<ExpenseFormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingExpense) {
      setForm({
        amount: editingExpense.amount.toString(),
        category: editingExpense.category,
        description: editingExpense.description,
        date: editingExpense.date,
      });
    } else {
      setForm({ ...EMPTY_FORM, date: getTodayString() });
    }
    setErrors({});
  }, [editingExpense]);

  function validate(): boolean {
    const errs: Errors = {};
    const amt = parseFloat(form.amount);
    if (!form.amount || isNaN(amt) || amt <= 0) {
      errs.amount = 'Enter a valid amount greater than $0';
    } else if (amt > 1_000_000) {
      errs.amount = 'Amount cannot exceed $1,000,000';
    }
    if (!form.description.trim()) {
      errs.description = 'Description is required';
    } else if (form.description.trim().length < 2) {
      errs.description = 'Description must be at least 2 characters';
    }
    if (!form.date) {
      errs.date = 'Date is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 150));
    onSubmit(form);
    if (!editingExpense) setForm({ ...EMPTY_FORM, date: getTodayString() });
    setSubmitting(false);
  }

  function field(key: keyof ExpenseFormData, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof Errors]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Amount */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Amount
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <DollarSign className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => field('amount', e.target.value)}
            className={`w-full pl-9 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${
              errors.amount ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
        </div>
        {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Category</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Tag className="h-4 w-4 text-gray-400" />
          </div>
          <select
            value={form.category}
            onChange={(e) => field('category', e.target.value as Category)}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition appearance-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <FileText className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="What did you spend on?"
            value={form.description}
            onChange={(e) => field('description', e.target.value)}
            className={`w-full pl-9 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${
              errors.description ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
        </div>
        {errors.description && (
          <p className="mt-1 text-xs text-red-600">{errors.description}</p>
        )}
      </div>

      {/* Date */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Calendar className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="date"
            value={form.date}
            max={getTodayString()}
            onChange={(e) => field('date', e.target.value)}
            className={`w-full pl-9 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${
              errors.date ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
        </div>
        {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          {submitting ? 'Saving…' : editingExpense ? 'Update Expense' : 'Add Expense'}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
