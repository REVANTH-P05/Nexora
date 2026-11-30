import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Category } from '../../types/domain';

interface CategoryFieldProps {
  categories: Category[];
  value: string;
  onChange: (categoryId: string) => void;
  onAddCategory: (name: string) => Promise<void>;
  disabled?: boolean;
}

export function CategoryField({
  categories,
  value,
  onChange,
  onAddCategory,
  disabled = false,
}: CategoryFieldProps) {
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    try {
      await onAddCategory(trimmed);
      setNewName('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-2 sm:col-span-2">
      <label className="block text-sm font-medium">Category</label>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = value === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onChange(selected ? '' : c.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {!disabled && (
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={40}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleAdd();
              }
            }}
            placeholder="Add category..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => void handleAdd()}
            disabled={adding || !newName.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      )}
    </div>
  );
}
