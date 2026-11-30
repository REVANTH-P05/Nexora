import { CheckCircle2, Circle, Flame, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { CategoryManagerModal } from '../../components/ui/CategoryManagerModal';
import {
  calculateHabitConsistencyRate,
  calculateHabitStreaks,
  isHabitScheduledOnDate,
} from '../../services/habitLogic';
import {
  createHabit,
  createHabitCategory,
  deleteHabit,
  deleteHabitCategory,
  listHabitCategories,
  listHabitCompletions,
  listHabits,
  toggleHabitCompletion,
  updateHabit,
  updateHabitCategory,
} from '../../services/habitService';
import type { Category, Habit, HabitCompletion, HabitScheduleType } from '../../types/domain';
import { toLocalDateString } from '../../utils/dates';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function HabitsPage() {
  const { user, isOnline, refreshPendingSync, refreshProfile } = useAuth();
  const today = toLocalDateString();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [scheduleDays, setScheduleDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [h, hc, cats] = await Promise.all([
        listHabits(user.id),
        listHabitCompletions(user.id),
        listHabitCategories(user.id),
      ]);
      setHabits(h);
      setCompletions(hc);
      setCategories(cats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load habits');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingHabit(null);
    setTitle('');
    setCategoryId('');
    setScheduleType('daily');
    setScheduleDays([1, 2, 3, 4, 5]);
    setFormOpen(true);
  };

  const openEditForm = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setCategoryId(habit.category_id ?? '');
    setScheduleType(habit.schedule_type);
    setScheduleDays(habit.schedule_days);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      const payload = {
        title,
        category_id: categoryId || null,
        schedule_type: scheduleType,
        schedule_days: scheduleType === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : scheduleDays,
      };
      if (editingHabit) {
        const updated = await updateHabit(user.id, editingHabit, payload);
        setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
      } else {
        const created = await createHabit(user.id, payload);
        setHabits((prev) => [...prev, created]);
      }
      setFormOpen(false);
      setEditingHabit(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save habit');
    }
  };

  const handleToggleToday = async (habitId: string) => {
    if (!user) return;
    try {
      await toggleHabitCompletion(user.id, habitId, today);
      const updated = await listHabitCompletions(user.id);
      setCompletions(updated);
      await refreshPendingSync();
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update habit completion');
    }
  };

  const handleDelete = async (habitId: string) => {
    if (!user || !isOnline) return;
    try {
      await deleteHabit(user.id, habitId);
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete habit');
    }
  };

  const handleAddCategory = async () => {
    if (!user || !newCategoryName.trim() || !isOnline) return;
    try {
      const created = await createHabitCategory(user.id, { name: newCategoryName });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryId(created.id);
      setNewCategoryName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create category');
    }
  };

  const toggleDay = (dayIndex: number) => {
    setScheduleDays((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex],
    );
  };

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const completedTodayIds = useMemo(
    () => new Set(completions.filter((c) => c.completion_date === today).map((c) => c.habit_id)),
    [completions, today],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Habits</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Build daily consistency and track streaks (offline check-offs supported).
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
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Habit
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900"
        >
          <h2 className="text-lg font-semibold">{editingHabit ? 'Edit Habit' : 'Create Habit'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Habit Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Read 20 pages"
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
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium">Add New Category</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New habit category..."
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
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Schedule</label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setScheduleType('daily')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  scheduleType === 'daily'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-300 dark:border-slate-700'
                }`}
              >
                Every Day
              </button>
              <button
                type="button"
                onClick={() => setScheduleType('weekly_days')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  scheduleType === 'weekly_days'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-300 dark:border-slate-700'
                }`}
              >
                Specific Days
              </button>
            </div>

            {scheduleType === 'weekly_days' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {DAY_LABELS.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      scheduleDays.includes(idx)
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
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
              {editingHabit ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading habits...
        </div>
      ) : habits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="font-medium">No habits yet.</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create your first daily habit to start building streaks.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {habits.map((habit) => {
            const doneToday = completedTodayIds.has(habit.id);
            const scheduledToday = isHabitScheduledOnDate(habit, today);
            const streaks = calculateHabitStreaks(habit, completions, today);
            const consistency30 = calculateHabitConsistencyRate(habit, completions, 30, today);
            const cat = habit.category_id ? categoryMap.get(habit.category_id) : undefined;
            const recentDates = completions
              .filter((c) => c.habit_id === habit.id)
              .slice(0, 5)
              .map((c) => c.completion_date);

            return (
              <div
                key={habit.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleToday(habit.id)}
                        aria-label={`Mark ${habit.title} completed today`}
                        className="mt-0.5"
                      >
                        {doneToday ? (
                          <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-6 w-6 text-slate-400 hover:text-indigo-600" />
                        )}
                      </button>
                      <div>
                        <h3 className="font-semibold">{habit.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {habit.schedule_type === 'daily'
                              ? 'Every day'
                              : habit.schedule_days.map((d) => DAY_LABELS[d]).join(', ')}
                          </span>
                          {!scheduledToday && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">
                              Rest day
                            </span>
                          )}
                          {cat && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
                              style={{ backgroundColor: cat.color }}
                            >
                              {cat.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isOnline && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(habit)}
                          aria-label="Edit habit"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(habit.id)}
                          aria-label="Delete habit"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
                    <div>
                      <p className="flex items-center justify-center gap-1 text-base font-bold text-amber-600 dark:text-amber-400">
                        <Flame className="h-4 w-4" />
                        {streaks.currentStreak}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Current Streak</p>
                    </div>
                    <div>
                      <p className="text-base font-bold">{streaks.bestStreak}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Best Streak</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {consistency30}%
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">30-Day Rate</p>
                    </div>
                  </div>
                </div>

                {recentDates.length > 0 && (
                  <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Recent history: {recentDates.join(', ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {catManagerOpen && user && (
        <CategoryManagerModal
          title="Manage Habit Categories"
          categories={categories}
          onCreate={async (input) => {
            const created = await createHabitCategory(user.id, input);
            setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
          }}
          onUpdate={async (id, input) => {
            const updated = await updateHabitCategory(user.id, id, input);
            setCategories((prev) =>
              prev.map((c) => (c.id === id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name)),
            );
          }}
          onDelete={async (id) => {
            await deleteHabitCategory(user.id, id);
            setCategories((prev) => prev.filter((c) => c.id !== id));
            setHabits((prev) => prev.map((h) => (h.category_id === id ? { ...h, category_id: null } : h)));
          }}
          onClose={() => setCatManagerOpen(false)}
        />
      )}
    </div>
  );
}
