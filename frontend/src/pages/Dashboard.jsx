
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import {
  BookOpen,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Plus,
  Search,
  SlidersHorizontal,
  LogOut,
  Moon,
  Sun,
  CalendarDays,
  LayoutDashboard
} from 'lucide-react';

import api from '../api';
import { SOCKET_URL } from '../config/realtime';
import { useAuth } from '../context/AuthContext';
import TaskCard from '../components/TaskCard';
import TaskModal from '../components/TaskModal';

export default function Dashboard() {
  const { user, logout } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [page, setPage] = useState(1);
  const [activeView, setActiveView] = useState('dashboard');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    highPriority: 0,
    completionRate: 0
  });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [sort, setSort] = useState('createdAt');
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');

  const [dark, setDark] = useState(
    localStorage.getItem('studyflow_theme') === 'dark'
  );

  const [busy, setBusy] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);

  const loadRef = useRef(null);

  // Load tasks and statistics
  const load = useCallback(async () => {
    setBusy(true);
    setError('');

    try {
      const params = { search, sort, page, limit: 10 };

      if (status !== 'All') {
        params.status = status;
      }

      if (priority !== 'All') {
        params.priority = priority;
      }

      const [taskResponse, statsResponse] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/tasks/stats')
      ]);

      setTasks(taskResponse.data.tasks);
      setPagination(taskResponse.data.pagination || { page, limit: 10, total: taskResponse.data.tasks.length, totalPages: 1 });
      setStats(statsResponse.data.stats);
    } catch (e) {
      setError(
        e.response?.data?.message || 'Could not load tasks.'
      );
    } finally {
      setBusy(false);
    }
  }, [search, status, priority, sort, page]);

  // Initial loading and filter changes
  useEffect(() => {
    const timer = setTimeout(load, 250);

    return () => clearTimeout(timer);
  }, [load]);

  // Keep latest load function for Socket.IO events
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // Socket.IO real-time connection
  useEffect(() => {
    const token = localStorage.getItem('studyflow_token');

    if (!user || !token) {
      return;
    }

    const socket = io(
      SOCKET_URL,
      {
        auth: { token },
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000
      }
    );

    socket.on('connect', () => {
      console.log('Socket.IO connected:', socket.id);
      setLiveConnected(true);
      // Re-fetch after reconnect so changes made while offline are not missed.
      loadRef.current?.();
    });

    socket.on('disconnect', () => {
      console.log('Socket.IO disconnected');
      setLiveConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('Socket.IO connection error:', err.message);
      setLiveConnected(false);
    });

    // Refresh tasks when another device changes them
    const refreshTasks = () => {
      if (loadRef.current) {
        loadRef.current();
      }
    };

    socket.on('task:created', refreshTasks);
    socket.on('task:updated', refreshTasks);
    socket.on('task:deleted', refreshTasks);

    return () => {
      socket.disconnect();
      setLiveConnected(false);
    };
  }, [user]);

  // Theme management
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';

    localStorage.setItem(
      'studyflow_theme',
      dark ? 'dark' : 'light'
    );
  }, [dark]);

  // Create or update task
  async function save(data) {
    if (modal?.task) {
      await api.put(`/tasks/${modal.task._id}`, data);
    } else {
      await api.post('/tasks', data);
    }
    setModal(null);
    await load();
  }

  // Delete task
  async function remove(id) {
    if (!window.confirm('Delete this task? This cannot be undone.')) {
      return;
    }

    try {
      await api.delete(`/tasks/${id}`);
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message || 'Could not delete task.'
      );
    }
  }

  // Change task status
  async function cycle(task) {
    const next =
      task.status === 'Pending'
        ? 'In Progress'
        : task.status === 'In Progress'
          ? 'Completed'
          : 'Pending';

    try {
      await api.put(`/tasks/${task._id}`, {
        status: next
      });

      await load();
    } catch (e) {
      setError('Could not update task status.');
    }
  }

  // Chart data
  const chart = useMemo(() => [
    {
      name: 'Pending',
      tasks: stats.pending
    },
    {
      name: 'In progress',
      tasks: stats.inProgress
    },
    {
      name: 'Completed',
      tasks: stats.completed
    }
  ], [stats]);

  // Upcoming deadlines
  const upcoming = tasks
    .filter(t => t.dueDate && t.status !== 'Completed')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);

  const visibleTasks = activeView === 'upcoming'
    ? tasks.filter(t =>
        t.dueDate &&
        t.status !== 'Completed' &&
        new Date(t.dueDate) >= new Date(new Date().setHours(0, 0, 0, 0))
      )
    : tasks;

  return (
    <div className="app-shell">

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-mark">
            <BookOpen size={21} />
          </div>
          <span>StudySync</span>
        </div>

        <div className="side-label">WORKSPACE</div>

        <button type="button" className={`side-link ${activeView === "dashboard" ? "active" : ""}`} onClick={() => { setActiveView("dashboard"); setPage(1); }}>
          <LayoutDashboard size={18} />
          Dashboard
        </button>

        <button type="button" className={`side-link ${activeView === "mytasks" ? "active" : ""}`} onClick={() => { setActiveView("mytasks"); setPage(1); }}>
          <CheckCircle2 size={18} />
          My tasks
        </button>

        <button type="button" className={`side-link ${activeView === "upcoming" ? "active" : ""}`} onClick={() => { setActiveView("upcoming"); setPage(1); }}>
          <CalendarDays size={18} />
          Upcoming
        </button>

        <div className="sidebar-bottom">

          <div className="avatar">
            {user?.name?.[0]?.toUpperCase()}
          </div>

          <div className="user-mini">
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
          </div>

          <button
            className="icon-btn"
            title="Log out"
            onClick={logout}
          >
            <LogOut size={17} />
          </button>

        </div>
      </aside>

      <main className="main-area">

        <header className="topbar">

          <div>
            <p className="eyebrow">STUDENT WORKSPACE</p>

            <h1>
              Good to see you, {user?.name?.split(' ')[0]}.
            </h1>

            <p className="muted">
              Here's your study progress at a glance.
            </p>
          </div>

          <div className="top-actions">

            <span
              style={{
                fontSize: '12px',
                color: liveConnected ? '#16a34a' : '#d97706',
                marginRight: '10px'
              }}
            >
              {liveConnected ? 'Live connected' : 'Connecting...'}
            </span>

            <button
              className="icon-btn theme-btn"
              onClick={() => setDark(!dark)}
              title="Toggle theme"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              className="primary-btn"
              onClick={() => setModal({ task: null })}
            >
              <Plus size={17} />
              New task
            </button>

          </div>
        </header>

        {error && (
          <div className="notice-error">
            {error}

            <button onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}

        <section className="stats-grid">

          <Stat
            icon={<BookOpen />}
            label="Total tasks"
            value={stats.total}
            tone="violet"
          />

          <Stat
            icon={<Clock3 />}
            label="In progress"
            value={stats.inProgress}
            tone="blue"
          />

          <Stat
            icon={<CircleDashed />}
            label="Pending"
            value={stats.pending}
            tone="amber"
          />

          <Stat
            icon={<CheckCircle2 />}
            label="Completed"
            value={stats.completed}
            extra={`${stats.completionRate}% completion`}
            tone="green"
          />

        </section>

        <section className="content-grid">

          <div className="primary-column" id="tasks-section">

            <div className="section-heading">

              <div>
                <h2>Your tasks</h2>
                <p className="muted">
                  Keep your academic work moving forward.
                </p>
              </div>

              <span className="count-pill">
                {pagination.total} total
              </span>

            </div>

            <div className="toolbar">

              <div className="search-box">
                <Search size={17} />

                <input
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search tasks..."
                />
              </div>

              <div className="filter-wrap">

                <SlidersHorizontal size={16} />

                <select
                  value={status}
                  onChange={e => { setStatus(e.target.value); setPage(1); }}
                >
                  <option>All</option>
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>

                <select
                  value={priority}
                  onChange={e => { setPriority(e.target.value); setPage(1); }}
                >
                  <option>All</option>
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>

                <select
                  value={sort}
                  onChange={e => { setSort(e.target.value); setPage(1); }}
                >
                  <option value="createdAt">Newest</option>
                  <option value="dueDate">Due date</option>
                  <option value="priority">Priority</option>
                </select>

              </div>
            </div>

            {busy ? (
              <div className="empty-state">
                Loading your tasks...
              </div>
            ) : visibleTasks.length ? (

              <div className="task-grid">

                {visibleTasks.map(task => (
                  <TaskCard
                    key={task._id}
                    task={task}
                    onEdit={task => setModal({ task })}
                    onDelete={remove}
                    onStatus={cycle}
                  />
                ))}

              </div>

            ) : (

              <div className="empty-state">

                <div className="empty-icon">
                  <BookOpen />
                </div>

                <h3>No tasks found</h3>

                <p>
                  Try another filter or create your first task.
                </p>

                <button
                  className="primary-btn"
                  onClick={() => setModal({ task: null })}
                >
                  <Plus size={16} />
                  Create a task
                </button>

              </div>

            )}

            {!busy && pagination.totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 20 }}>
                <button
                  className="icon-btn"
                  disabled={page <= 1}
                  onClick={() => setPage(current => Math.max(1, current - 1))}
                  aria-label="Previous page"
                >
                  Previous
                </button>
                <span className="muted" style={{ fontSize: 13 }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  className="icon-btn"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage(current => Math.min(pagination.totalPages, current + 1))}
                  aria-label="Next page"
                >
                  Next
                </button>
              </div>
            )}

          </div>

          <aside className="right-column">

            <section className="panel progress-panel">

              <div className="panel-heading">
                <div>
                  <h2>Task overview</h2>
                  <p className="muted">Your current workload</p>
                </div>
              </div>

              <div className="chart-wrap">

                <ResponsiveContainer width="100%" height="190">

                  <BarChart
                    data={chart}
                    margin={{
                      top: 8,
                      right: 4,
                      left: -24,
                      bottom: 0
                    }}
                  >

                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />

                    <XAxis
                      dataKey="name"
                      tick={{
                        fontSize: 11,
                        fill: 'var(--muted)'
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{
                        fontSize: 11,
                        fill: 'var(--muted)'
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <Tooltip
                      cursor={{ fill: 'var(--soft)' }}
                      contentStyle={{
                        background: 'var(--panel)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        color: 'var(--text)'
                      }}
                    />

                    <Bar
                      dataKey="tasks"
                      fill="#7567e8"
                      radius={[6, 6, 0, 0]}
                    />

                  </BarChart>

                </ResponsiveContainer>

              </div>

              <div className="progress-meta">
                <span>Completion rate</span>
                <strong>{stats.completionRate}%</strong>
              </div>

              <div className="progress-track">
                <div
                  style={{
                    width: `${stats.completionRate}%`
                  }}
                />
              </div>

              <div className="mini-stats">
                <span>
                  <i className="dot dot-red" />
                  {stats.overdue} overdue
                </span>

                <span>
                  <i className="dot dot-amber" />
                  {stats.highPriority} high priority
                </span>
              </div>

            </section>

            <section className="panel upcoming-panel" id="upcoming-section">

              <div className="panel-heading">

                <div>
                  <h2>Upcoming deadlines</h2>
                  <p className="muted">
                    Stay ahead of your schedule.
                  </p>
                </div>

                <CalendarDays size={19} />

              </div>

              {upcoming.length ? (

                upcoming.map(t => (
                  <div className="upcoming-item" key={t._id}>

                    <div className="upcoming-date">
                      {new Date(t.dueDate).toLocaleDateString(
                        undefined,
                        {
                          month: 'short',
                          day: 'numeric'
                        }
                      )}
                    </div>

                    <div className="upcoming-title">
                      <strong>{t.title}</strong>
                      <span>{t.priority} priority</span>
                    </div>

                  </div>
                ))

              ) : (

                <p className="muted small-note">
                  No upcoming deadlines. Add a due date to a task.
                </p>

              )}

            </section>

          </aside>

        </section>

        <footer className="footer-note">
          StudyFlow Â· Built to help students stay organized.
        </footer>

      </main>

      {modal && (
        <TaskModal
          task={modal.task}
          onClose={() => setModal(null)}
          onSave={save}
        />
      )}

    </div>
  );
}

function Stat({ icon, label, value, extra, tone }) {
  return (
    <article className="stat-card">

      <div className={`stat-icon ${tone}`}>
        {icon}
      </div>

      <div>
        <p>{label}</p>
        <strong>{value}</strong>

        {extra && <span>{extra}</span>}
      </div>

    </article>
  );
}



