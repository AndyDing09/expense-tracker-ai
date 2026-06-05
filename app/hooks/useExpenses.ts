'use client';

import { useState, useEffect, useCallback } from 'react';
import { Expense, ExpenseFormData } from '../types/expense';
import { loadExpenses, saveExpenses, generateId } from '../lib/storage';
import { getTodayString } from '../lib/utils';

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setExpenses(loadExpenses());
    setIsLoaded(true);
  }, []);

  const persist = useCallback((updated: Expense[]) => {
    setExpenses(updated);
    saveExpenses(updated);
  }, []);

  const addExpense = useCallback(
    (data: ExpenseFormData) => {
      const expense: Expense = {
        id: generateId(),
        amount: parseFloat(data.amount),
        category: data.category,
        description: data.description.trim(),
        date: data.date || getTodayString(),
        createdAt: new Date().toISOString(),
      };
      persist([expense, ...expenses]);
      return expense;
    },
    [expenses, persist]
  );

  const updateExpense = useCallback(
    (id: string, data: ExpenseFormData) => {
      const updated = expenses.map((exp) =>
        exp.id === id
          ? {
              ...exp,
              amount: parseFloat(data.amount),
              category: data.category,
              description: data.description.trim(),
              date: data.date,
            }
          : exp
      );
      persist(updated);
    },
    [expenses, persist]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist(expenses.filter((exp) => exp.id !== id));
    },
    [expenses, persist]
  );

  return { expenses, isLoaded, addExpense, updateExpense, deleteExpense };
}
