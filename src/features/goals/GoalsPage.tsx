import { Calendar, CheckCircle2, History, Pencil, Plus, Tags, Target, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { CategoryManagerModal } from '../../components/ui/CategoryManagerModal';
import {
  createGoal,
  createGoalCategory,
  deleteGoal,
  deleteGoalCategory,
  listGoalCategories,
  listGoals,
  updateGoal,
  updateGoalCategory,
} from '../../services/goalService';
import type { Category, Goal, GoalStatus } from '../../types/domain';
import { daysBetween, formatReadableDate, toLocalDateString } from '../../utils/dates';

export function GoalsPage() {
  const { user, isOnline, refreshProfile } = useAuth();
  const today = toLocalDateString();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [formOpen, setFormOpen] = useState(false);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<GoalStatus>('Not Started');
  const [progress, setProgress] = useState(0);
  const [targetDate, setTargetDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [g, c] = await Promise.all([listGoals(user.id), listGoalCategories(user.id)]);
      setGoals(g);
      setCategories(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setStatus('Not Started');
    setProgress(0);
    setTargetDate('');
    setCategoryId('');
    setFormOpen(true);
  };

  const openEditForm = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description);
    setStatus(goal.status);
    setProgress(goal.progress_percent);
    setTargetDate(goal.target_date ?? '');
    setCategoryId(goal.category_id ?? '');
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      const payload = {
        title,
        description,
        status,
        progress_percent: progress,
        target_date: targetDate || null,
        category_id: categoryId || null,
      };
      if (editingGoal) {
        const res = await updateGoal(user.id, editingGoal, payload);
        setGoals((prev) => prev.map((g) => (g.id === res.goal.id ? res.goal : g)));
      } else {
        const res = await createGoal(user.id, payload);
        setGoals((prev) => [res.goal, ...prev]);
      }
      setFormOpen(false);
      setEditingGoal(null);
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save goal');
    }
  };

  const handleAddCategory = async () => {
    if (!user || !newCategoryName.trim() || !isOnline) return;
    try {
      const created = await createGoalCategory(user.id, { name: newCategoryName });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryId(created.id);
      setNewCategoryName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create category');
    }
  };

  const handleProgressChange = async (goal: Goal, nextProgress: number) => {
    if (!user || !isOnline) return;
    const nextStatus: GoalStatus =
      nextProgress === 100 ? 'Completed' : nextProgress > 0 ? 'In Progress' : 'Not Started';
    try {
      const res = await updateGoal(user.id, goal, {
        progress_percent: nextProgress,
        status: nextStatus,
      });
      setGoals((prev) => prev.map((g) => (g.id === res.goal.id ? res.goal : g)));
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update goal');
    }
  };

  const handleDelete = async (goalId: string) => {
    if (!user || !isOnline) return;
    try {
      await deleteGoal(user.id, goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete goal');
    }
  };

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const activeCount = useMemo(() => goals.filter((g) => g.status !== 'Completed').length, [goals]);
  const completedCount = useMemo(() => goals.filter((g) => g.status === 'Completed').length, [goals]);

  const displayedGoals = useMemo(
    () =>
      goals.filter((g) => {
        const matchesTab = showHistory ? g.status === 'Completed' : g.status !== 'Completed';
        const matchesCat = categoryFilter === 'All' || g.category_id === categoryFilter;
        return matchesTab && matchesCat;
      }),
    [goals, showHistory, categoryFilter],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Goals &amp; History</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track long-term goals by category, countdowns, and completed goal history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCatManagerOpen(true)}
            disabled={!isOnline}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Tags className="h-4 w-4" />
            Manage Categories
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            disabled={!isOnline}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Goal
          </button>
        </div>
      </div>

      {/* Tabs + Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setShowHistory(false)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              !showHistory
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            Active Goals ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              showHistory
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Goal History ({completedCount})
          </button>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter goals by category"
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-900 dark:bg-slate-900"
        >
          <h2 className="text-lg font-semibold">{editingGoal ? 'Edit Goal' : 'Create Goal'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">Goal Title</label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Run a half marathon"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {isOnline && (
              <div>
                <label className="mb-1 block text-sm font-medium">Add New Category</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New goal category..."
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium">Target Date</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">Progress ({progress}%)</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Why this goal matters..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading goals...
        </div>
      ) : displayedGoals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Target className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="font-medium">
            {showHistory ? 'No completed goals in history yet.' : 'No active goals yet.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedGoals.map((goal) => {
            const cat = goal.category_id ? categoryMap.get(goal.category_id) : undefined;
            const remainingDays = goal.target_date ? daysBetween(today, goal.target_date) : null;

            return (
              <div
                key={goal.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{goal.title}</h3>
                        {cat && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: cat.color }}
                          >
                            {cat.name}
                          </span>
                        )}
                      </div>
                      {goal.description && (
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                          {goal.description}
                        </p>
                      )}
                    </div>

                    {isOnline && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(goal)}
                          aria-label="Edit goal"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(goal.id)}
                          aria-label="Delete goal"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>{goal.status}</span>
                      <span>{goal.progress_percent}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${goal.progress_percent}%` }}
                      />
                    </div>
                    {isOnline && goal.status !== 'Completed' && (
                      <div className="flex items-center justify-between pt-1">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={goal.progress_percent}
                          onChange={(e) => void handleProgressChange(goal, Number(e.target.value))}
                          aria-label={`Update progress for ${goal.title}`}
                          className="w-3/4 accent-indigo-600"
                        />
                        <button
                          type="button"
                          onClick={() => void handleProgressChange(goal, 100)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {goal.target_date ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Target: {formatReadableDate(goal.target_date)}
                    </span>
                  ) : (
                    <span>No target date</span>
                  )}

                  {goal.status === 'Completed' && goal.completed_at ? (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Completed {new Date(goal.completed_at).toLocaleDateString()}
                    </span>
                  ) : (
                    remainingDays !== null && (
                      <span
                        className={`font-semibold ${
                          remainingDays < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {remainingDays < 0
                          ? `${Math.abs(remainingDays)} days overdue`
                          : remainingDays === 0
                            ? 'Due today'
                            : `${remainingDays} days left`}
                      </span>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {catManagerOpen && user && (
        <CategoryManagerModal
          title="Manage Goal Categories"
          categories={categories}
          onCreate={async (input) => {
            const created = await createGoalCategory(user.id, input);
            setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
          }}
          onUpdate={async (id, input) => {
            const updated = await updateGoalCategory(user.id, id, input);
            setCategories((prev) =>
              prev.map((c) => (c.id === id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name)),
            );
          }}
          onDelete={async (id) => {
            await deleteGoalCategory(user.id, id);
            setCategories((prev) => prev.filter((c) => c.id !== id));
            setGoals((prev) => prev.map((g) => (g.category_id === id ? { ...g, category_id: null } : g)));
            if (categoryFilter === id) setCategoryFilter('All');
          }}
          onClose={() => setCatManagerOpen(false)}
        />
      )}
    </div>
  );
}
