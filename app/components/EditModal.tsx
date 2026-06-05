'use client';

import { useEffect } from 'react';
import { Expense, ExpenseFormData } from '../types/expense';
import ExpenseForm from './ExpenseForm';
import { X } from 'lucide-react';

interface Props {
  expense: Expense | null;
  onSave: (id: string, data: ExpenseFormData) => void;
  onClose: () => void;
}

export default function EditModal({ expense, onSave, onClose }: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!expense) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Edit Expense</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">
          <ExpenseForm
            editingExpense={expense}
            onSubmit={(data) => {
              onSave(expense.id, data);
              onClose();
            }}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
}
