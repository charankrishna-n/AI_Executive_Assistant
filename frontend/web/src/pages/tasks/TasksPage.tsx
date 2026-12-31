import { useState, useCallback } from 'react';
import {
  CheckSquare, Plus, Search, Filter, X, Check,
  AlertCircle, Clock, ChevronDown, Trash2, Edit2, RefreshCw, Tag,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import { useTasks, useTaskStats, createTask, updateTask, deleteTask } from './useTasks';
import type { Task, TaskStatus, TaskPriority, TaskFilters } from './tasks.types';

// ── Constants ─────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string; bg: string }> = {
  urgent: { label: 'Urgent', color: '#EF4444', bg: '#FEF2F2' },
  high:   { label: 'High',   color: '#F97316', bg: '#FFF7ED' },
  medium: { label: 'Medium', color: '#F59E0B', bg: '#FFFBEB' },
  low:    { label: 'Low',    color: '#22C55E', bg: '#F0FDF4' },
};

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  pending:     { label: 'Pending',     color: '#64748B', bg: '#F1F5F9' },
  in_progress: { label: 'In Progress', color: '#3B82F6', bg: '#EFF6FF' },
  completed:   { label: 'Completed',   color: '#10B981', bg: '#F0FDF4' },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function isOverdue(task: Task): boolean {
  return !!task.due_at && new Date(task.due_at) < new Date() && task.status !== 'completed';
}

function isToday(task: Task): boolean {
  if (!task.due_at) return false;
  const d = new Date(task.due_at);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
}

function formatDue(due_at: string | null): string {
  if (!due_at) return '';
  const d = new Date(due_at);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    (d.getHours() || d.getMinutes()
      ? ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : '');
}

// ── Sub-components ────────────────────────────────────────────────────────────

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const c = PRIORITY_CONFIG[priority];
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ color: c.color, background: c.bg, border: `1px solid ${c.color}30` }}>
      {c.label}
    </span>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const c = STATUS_CONFIG[status];
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ color: c.color, background: c.bg }}>
      {c.label}
    </span>
  );
}

function StatCard({ label, value, color, bg }: { label: string; value: number | string; color: string; bg: string }) {
  return (
    <div className="rounded-2xl p-4" style={{ background: bg, border: '1px solid #E2E8F0' }}>
      <p className="text-2xl font-bold" style={{ color }}>{value}</p>
      <p className="text-xs font-medium mt-0.5" style={{ color: '#64748B' }}>{label}</p>
    </div>
  );
}

// ── Task Form Dialog ──────────────────────────────────────────────────────────

interface TaskFormProps {
  initial?: Task | null;
  onClose: () => void;
  onSaved: () => void;
}

function TaskFormDialog({ initial, onClose, onSaved }: TaskFormProps) {
  const editing = !!initial;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(initial?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(initial?.status ?? 'pending');
  const [dueDate, setDueDate] = useState(initial?.due_at ? initial.due_at.slice(0, 16) : '');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags(prev => [...prev, t]);
    setTagInput('');
  };

  const handleSubmit = async () => {
    if (!title.trim()) { setError('Title is required'); return; }
    setSaving(true);
    setError(null);
    try {
      if (editing && initial) {
        await updateTask(initial.id, {
          title: title.trim(), description: description || null,
          priority, status, due_at: dueDate || null, tags,
        });
      } else {
        await createTask({
          title: title.trim(), description: description || undefined,
          priority, due_at: dueDate || null, tags,
        });
      }
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        style={{ background: '#fff', border: '1px solid #E2E8F0' }}>

        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base" style={{ color: '#172033' }}>
            {editing ? 'Edit Task' : 'New Task'}
          </h3>
          <button onClick={onClose}><X size={18} style={{ color: '#64748B' }} /></button>
        </div>

        {/* Title */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Title *</label>
          <input
            value={title} onChange={e => setTitle(e.target.value)}
            placeholder="Task title"
            className="w-full px-3 py-2 rounded-xl text-sm outline-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }}
            autoFocus
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Description</label>
          <textarea
            value={description} onChange={e => setDescription(e.target.value)}
            placeholder="Optional description"
            rows={3}
            className="w-full px-3 py-2 rounded-xl text-sm outline-none resize-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }}
          />
        </div>

        {/* Priority + Status */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Priority</label>
            <select value={priority} onChange={e => setPriority(e.target.value as TaskPriority)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          {editing && (
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          )}
        </div>

        {/* Due date */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Due Date & Time</label>
          <input
            type="datetime-local" value={dueDate} onChange={e => setDueDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-sm outline-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }}
          />
        </div>

        {/* Tags */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Tags</label>
          <div className="flex gap-2">
            <input
              value={tagInput} onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
              placeholder="Add tag and press Enter"
              className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
            />
            <button onClick={addTag} className="px-3 py-2 rounded-xl text-sm font-semibold"
              style={{ background: '#EEF2FF', color: '#3B82F6' }}>
              Add
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {tags.map(t => (
                <span key={t} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                  style={{ background: '#F1F5F9', color: '#475569' }}>
                  {t}
                  <button onClick={() => setTags(prev => prev.filter(x => x !== t))}>
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose}
            className="flex-1 py-2 rounded-xl text-sm font-semibold"
            style={{ background: '#F5F7FB', color: '#64748B', border: '1px solid #E2E8F0' }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Task Row ──────────────────────────────────────────────────────────────────

function TaskRow({ task, onEdit, onDelete, onToggleComplete, onToggleInProgress }: {
  task: Task;
  onEdit: (t: Task) => void;
  onDelete: (id: string) => void;
  onToggleComplete: (t: Task) => void;
  onToggleInProgress: (t: Task) => void;
}) {
  const overdue = isOverdue(task);
  const today = isToday(task);

  return (
    <div className="group flex items-start gap-3 px-4 py-3 rounded-xl transition-all hover:bg-slate-50"
      style={{ border: '1px solid #F1F5F9' }}>

      {/* Complete checkbox */}
      <button
        onClick={() => onToggleComplete(task)}
        className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
        style={{
          borderColor: task.status === 'completed' ? '#10B981' : '#CBD5E1',
          background: task.status === 'completed' ? '#10B981' : 'transparent',
        }}>
        {task.status === 'completed' && <Check size={11} className="text-white" />}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold"
            style={{ color: '#172033', textDecoration: task.status === 'completed' ? 'line-through' : 'none', opacity: task.status === 'completed' ? 0.5 : 1 }}>
            {task.title}
          </p>
          {overdue && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
              style={{ background: '#FEF2F2', color: '#EF4444' }}>
              Overdue
            </span>
          )}
          {today && !overdue && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
              style={{ background: '#FFF7ED', color: '#F97316' }}>
              Today
            </span>
          )}
        </div>
        {task.description && (
          <p className="text-xs mt-0.5 line-clamp-1" style={{ color: '#94A3B8' }}>{task.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <PriorityBadge priority={task.priority} />
          <StatusBadge status={task.status} />
          {task.due_at && (
            <span className="flex items-center gap-1 text-xs" style={{ color: overdue ? '#EF4444' : '#94A3B8' }}>
              <Clock size={11} />{formatDue(task.due_at)}
            </span>
          )}
          {task.tags.map(tag => (
            <span key={tag} className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full"
              style={{ background: '#F1F5F9', color: '#64748B' }}>
              <Tag size={9} />{tag}
            </span>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {task.status === 'pending' && (
          <button onClick={() => onToggleInProgress(task)}
            className="p-1.5 rounded-lg hover:bg-blue-50 text-xs font-semibold"
            style={{ color: '#3B82F6' }} title="Mark In Progress">
            <ChevronDown size={14} />
          </button>
        )}
        <button onClick={() => onEdit(task)} className="p-1.5 rounded-lg hover:bg-slate-100">
          <Edit2 size={14} style={{ color: '#64748B' }} />
        </button>
        <button onClick={() => onDelete(task.id)} className="p-1.5 rounded-lg hover:bg-red-50">
          <Trash2 size={14} style={{ color: '#EF4444' }} />
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function TasksPage() {
  const [filters, setFilters] = useState<TaskFilters>({ sort: 'created_at', order: 'desc' });
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { tasks, loading, error, refresh } = useTasks(filters);
  const { stats, refresh: refreshStats } = useTaskStats();

  const refreshAll = useCallback(() => { refresh(); refreshStats(); }, [refresh, refreshStats]);

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm('Delete this task permanently?')) return;
    try { await deleteTask(id); refreshAll(); } catch { /* ignore */ }
  }, [refreshAll]);

  const handleToggleComplete = useCallback(async (task: Task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    try { await updateTask(task.id, { status: newStatus }); refreshAll(); } catch { /* ignore */ }
  }, [refreshAll]);

  const handleToggleInProgress = useCallback(async (task: Task) => {
    try { await updateTask(task.id, { status: 'in_progress' }); refreshAll(); } catch { /* ignore */ }
  }, [refreshAll]);

  const setFilter = (key: keyof TaskFilters, value: string) =>
    setFilters(prev => ({ ...prev, [key]: value || undefined }));

  return (
    <div className="max-w-5xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Tasks</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Create and track your tasks</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refreshAll} className="p-2 rounded-xl hover:bg-slate-100 transition-colors">
            <RefreshCw size={15} style={{ color: '#64748B' }} />
          </button>
          <button
            onClick={() => setShowFilters(v => !v)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium"
            style={{ background: showFilters ? '#EEF2FF' : '#F5F7FB', border: '1px solid #E2E8F0', color: showFilters ? '#3B82F6' : '#64748B' }}>
            <Filter size={14} /> Filters
          </button>
          <button
            onClick={() => { setEditingTask(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            <Plus size={15} /> Add Task
          </button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <StatCard label="Total"       value={stats.total}          color="#172033" bg="#F8FAFF" />
          <StatCard label="Pending"     value={stats.pending}        color="#64748B" bg="#F1F5F9" />
          <StatCard label="In Progress" value={stats.in_progress}    color="#3B82F6" bg="#EFF6FF" />
          <StatCard label="Completed"   value={stats.completed}      color="#10B981" bg="#F0FDF4" />
          <StatCard label="Overdue"     value={stats.overdue}        color="#EF4444" bg="#FEF2F2" />
          <StatCard label="Done"        value={`${stats.completion_pct}%`} color="#7C3AED" bg="#F5F3FF" />
        </div>
      )}

      {/* Filters panel */}
      {showFilters && (
        <Card padding="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#94A3B8' }} />
              <input
                value={filters.search ?? ''}
                onChange={e => setFilter('search', e.target.value)}
                placeholder="Search tasks…"
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              />
            </div>
            {/* Status */}
            <select value={filters.status ?? ''} onChange={e => setFilter('status', e.target.value)}
              className="px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}>
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
            {/* Priority */}
            <select value={filters.priority ?? ''} onChange={e => setFilter('priority', e.target.value)}
              className="px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}>
              <option value="">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            {/* Due filter */}
            <select value={filters.due ?? ''} onChange={e => setFilter('due', e.target.value)}
              className="px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}>
              <option value="">All Dates</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due Today</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>
          {/* Sort row */}
          <div className="flex items-center gap-3 mt-3 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: '#64748B' }}>Sort by:</span>
            {(['created_at', 'due_at', 'priority'] as const).map(s => (
              <button key={s} onClick={() => setFilter('sort', s)}
                className="text-xs font-semibold px-3 py-1 rounded-lg transition-all"
                style={{
                  background: filters.sort === s ? '#EEF2FF' : '#F5F7FB',
                  color: filters.sort === s ? '#3B82F6' : '#64748B',
                  border: `1px solid ${filters.sort === s ? '#C7D2FE' : '#E2E8F0'}`,
                }}>
                {s === 'created_at' ? 'Created' : s === 'due_at' ? 'Due Date' : 'Priority'}
              </button>
            ))}
            <button onClick={() => setFilter('order', filters.order === 'asc' ? 'desc' : 'asc')}
              className="text-xs font-semibold px-3 py-1 rounded-lg ml-auto"
              style={{ background: '#F5F7FB', color: '#64748B', border: '1px solid #E2E8F0' }}>
              {filters.order === 'asc' ? '↑ Asc' : '↓ Desc'}
            </button>
          </div>
        </Card>
      )}

      {/* Task list */}
      <Card>
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2">
            <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
            <span className="text-sm" style={{ color: '#64748B' }}>Loading tasks…</span>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-16 gap-2">
            <AlertCircle size={16} style={{ color: '#EF4444' }} />
            <span className="text-sm" style={{ color: '#EF4444' }}>{error}</span>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
              <CheckSquare size={24} style={{ color: '#7C3AED' }} />
            </div>
            <p className="font-semibold text-sm" style={{ color: '#172033' }}>No tasks found</p>
            <p className="text-xs text-center max-w-xs" style={{ color: '#94A3B8' }}>
              {Object.values(filters).some(Boolean)
                ? 'No tasks match your current filters.'
                : 'Create your first task to get started.'}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {tasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={t => { setEditingTask(t); setShowForm(true); }}
                onDelete={handleDelete}
                onToggleComplete={handleToggleComplete}
                onToggleInProgress={handleToggleInProgress}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Form dialog */}
      {showForm && (
        <TaskFormDialog
          initial={editingTask}
          onClose={() => { setShowForm(false); setEditingTask(null); }}
          onSaved={() => { setShowForm(false); setEditingTask(null); refreshAll(); }}
        />
      )}
    </div>
  );
}
