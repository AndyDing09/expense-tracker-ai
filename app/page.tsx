'use client';

import { useState } from 'react';
import { useExpenses } from './hooks/useExpenses';
import ExpenseForm from './components/ExpenseForm';
import ExpenseList from './components/ExpenseList';
import Dashboard from './components/Dashboard';
import EditModal from './components/EditModal';
import { Expense, ExpenseFormData } from './types/expense';
import { BarChart2, List, PlusCircle, Wallet } from 'lucide-react';

type Tab = 'dashboard' | 'expenses' | 'add';

export default function Home() {
  const { expenses, isLoaded, addExpense, updateExpense, deleteExpense } = useExpenses();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  function handleAdd(data: ExpenseFormData) {
    addExpense(data);
    showToast('Expense added!');
    setTab('expenses');
  }

  function handleUpdate(id: string, data: ExpenseFormData) {
    updateExpense(id, data);
    showToast('Expense updated!');
  }

  function handleDelete(id: string) {
    deleteExpense(id);
    showToast('Expense deleted');
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <BarChart2 className="h-4 w-4" /> },
    { id: 'expenses', label: 'Expenses', icon: <List className="h-4 w-4" /> },
    { id: 'add', label: 'Add', icon: <PlusCircle className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-600 text-white p-1.5 rounded-lg">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="text-base font-bold text-gray-900 tracking-tight">ExpenseTracker</span>
          </div>
          <div className="text-sm text-gray-400">
            {isLoaded && `${expenses.length} expense${expenses.length !== 1 ? 's' : ''}`}
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {/* Tabs */}
        <div className="flex gap-1 bg-gray-200/60 rounded-xl p-1 mb-6 w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {!isLoaded ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard expenses={expenses} />}

            {tab === 'expenses' && (
              <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6">
                <ExpenseList
                  expenses={expenses}
                  onEdit={(exp) => setEditingExpense(exp)}
                  onDelete={handleDelete}
                />
              </div>
            )}

            {tab === 'add' && (
              <div className="max-w-md mx-auto bg-white border border-gray-200 rounded-2xl p-6">
                <h2 className="text-base font-semibold text-gray-900 mb-5">New Expense</h2>
                <ExpenseForm onSubmit={handleAdd} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit modal */}
      <EditModal
        expense={editingExpense}
        onSave={handleUpdate}
        onClose={() => setEditingExpense(null)}
      />

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm font-medium px-5 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
