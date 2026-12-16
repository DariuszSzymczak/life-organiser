import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import './App.css';

const COLUMNS = [
  { id: 'todo', title: 'Do zrobienia' },
  { id: 'doing', title: 'W trakcie' },
  { id: 'done', title: 'Zrobione' },
];

function InstallButton() {
  const [deferred, setDeferred] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true,
  );

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setDeferred(null);
    } else {
      setShowHint((s) => !s);
    }
  };

  return (
    <div className="install-wrap">
      <button className="install-btn" onClick={install}>
        📲 Zainstaluj
      </button>
      {showHint && (
        <p className="install-hint">
          Na Androidzie: menu przeglądarki (⋮) → „Zainstaluj aplikację”.
          Na iPhonie: w Safari przycisk Udostępnij → „Do ekranu początkowego”.
        </p>
      )}
    </div>
  );
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const a = new Date(todayStr() + 'T00:00:00');
  const b = new Date(dateStr + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

function deadlineLabel(dateStr) {
  const d = daysUntil(dateStr);
  if (d === null) return 'bez terminu';
  if (d < 0) return `po terminie (${-d} ${-d === 1 ? 'dzień' : 'dni'})`;
  if (d === 0) return 'dziś!';
  if (d === 1) return 'jutro';
  return `za ${d} dni`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}.${m}.${y}`;
}

const money = (n) =>
  Number(n || 0).toLocaleString('pl-PL', { maximumFractionDigits: 2 }) + ' zł';

function fileToPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 900;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = url;
  });
}


function AuthScreen() {
  const [mode, setMode] = useState('login'); // login | register
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState(() => ({
    a: Math.floor(Math.random() * 8) + 2,
    b: Math.floor(Math.random() * 8) + 2,
  }));
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const newCaptcha = () => {
    setCaptcha({ a: Math.floor(Math.random() * 8) + 2, b: Math.floor(Math.random() * 8) + 2 });
    setCaptchaAnswer('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage('');
    if (mode === 'register' && Number(captchaAnswer) !== captcha.a + captcha.b) {
      setMessage('Błędny wynik captcha — spróbuj jeszcze raz.');
      newCaptcha();
      return;
    }
    setBusy(true);
    const fn = mode === 'register' ? 'signUp' : 'signInWithPassword';
    const { error } = await supabase.auth[fn]({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      const map = {
        'Invalid login credentials': 'Błędny e-mail lub hasło.',
        'User already registered': 'Konto z tym e-mailem już istnieje — zaloguj się.',
        'Password should be at least 6 characters.': 'Hasło musi mieć co najmniej 6 znaków.',
      };
      setMessage(map[error.message] || error.message);
      if (mode === 'register') newCaptcha();
    }
  };

  const oauth = async (provider) => {
    setMessage('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) setMessage('Ta metoda logowania nie jest jeszcze włączona. Spróbuj e-mailem.');
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-logo"><span className="logo-mark">◈</span> Life Organiser</div>
        <p className="auth-subtitle">Zaloguj się, aby zobaczyć swoje zadania i cele.</p>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Logowanie</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Rejestracja</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <input type="email" placeholder="E-mail" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="Hasło (min. 6 znaków)"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === 'register' && (
            <label className="captcha-label">
              Ile to {captcha.a} + {captcha.b}?
              <input type="number" inputMode="numeric" required placeholder="Wynik"
                value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} />
            </label>
          )}
          {message && <div className="auth-message">{message}</div>}
          <button className="primary-btn auth-submit" type="submit" disabled={busy}>
            {busy ? 'Chwileczkę…' : mode === 'register' ? 'Załóż konto' : 'Zaloguj się'}
          </button>
        </form>

        <div className="auth-divider"><span>albo</span></div>
        <p className="auth-privacy"><a href="/prywatnosc.html" target="_blank" rel="noopener noreferrer">Polityka prywatności</a></p>
        <div className="oauth-buttons">
          <button onClick={() => oauth('google')}><span className="oauth-icon">G</span> Kontynuuj z Google</button>
          <button onClick={() => oauth('github')}><span className="oauth-icon gh">⌥</span> Kontynuuj z GitHubem</button>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  const [view, setView] = useState('home');
  const [theme, setTheme] = useState(() => localStorage.getItem('lo-theme') || 'dark');
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(undefined); // undefined = sprawdzam sesję, null = wylogowany
  const userName = (user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || '').split(' ')[0];

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  const [error, setError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('lo-theme', theme);
  }, [theme]);

  const load = async () => {
    setLoading(true);
    const [t, g, h] = await Promise.all([
      supabase.from('tasks').select('*').order('created_at', { ascending: true }),
      supabase.from('goals').select('*').order('created_at', { ascending: true }),
      supabase.from('habits').select('*').order('created_at', { ascending: true }),
    ]);
    if (t.error || g.error) setError('Nie udało się pobrać danych z bazy. Sprawdź połączenie i odśwież.');
    else setError('');
    if (t.data) setTasks(t.data);
    if (g.data) setGoals(g.data);
    if (h.data) setHabits(h.data);
    setLoading(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  const sortedTasks = useMemo(() => {
    const byDeadline = (a, b) => {
      const da = a.deadline ? daysUntil(a.deadline) : Infinity;
      const db = b.deadline ? daysUntil(b.deadline) : Infinity;
      if (da !== db) return da - db;
      return new Date(a.created_at) - new Date(b.created_at);
    };
    return [...tasks].sort(byDeadline);
  }, [tasks]);

  const openTasks = tasks.filter((t) => t.status !== 'done');
  const todayTasks = openTasks.filter((t) => daysUntil(t.deadline) === 0);

  return (
    <div className="app">
      <header className="topbar">
        <button className="logo" onClick={() => setView('home')}>
          <span className="logo-mark">◈</span> Life Organiser
        </button>
        <div className="topbar-actions">
          <InstallButton />
          {user && (
            <button className="back-btn" onClick={() => supabase.auth.signOut()}>Wyloguj</button>
          )}
          {view !== 'home' && (
            <button className="back-btn" onClick={() => setView('home')}>← Menu</button>
          )}
        </div>
      </header>

      {error && user && <div className="error-banner">{error}</div>}

      {user === undefined && <p className="muted" style={{ textAlign: 'center', marginTop: '3rem' }}>Ładowanie…</p>}
      {user === null && <AuthScreen />}

      {user && view === 'home' && (
        <main className="home">
          <h1 className="home-title">Cześć {userName}! Co dziś organizujemy?</h1>
          <div className="menu-grid">
            <button className="menu-tile" onClick={() => setView('kanban')}>
              <span className="menu-icon">🗂️</span>
              <span className="menu-text"><span className="menu-name">Tablica Kanban</span>
              <span className="menu-desc">
                {openTasks.length} zadań w toku
                {todayTasks.length > 0 ? ` · ${todayTasks.length} na dziś!` : ''}
              </span></span>
            </button>
            <button className="menu-tile" onClick={() => setView('goals')}>
              <span className="menu-icon">🎯</span>
              <span className="menu-text"><span className="menu-name">Cele finansowe</span>
              <span className="menu-desc">
                {goals.length === 0
                  ? 'Dodaj swój pierwszy cel'
                  : `Uzbierane: ${money(goals.reduce((s, g) => s + Number(g.saved || 0), 0))}`}
              </span></span>
            </button>
            <button className="menu-tile" onClick={() => setView('habits')}>
              <span className="menu-icon">⏱️</span>
              <span className="menu-text"><span className="menu-name">Stoper nawyków</span>
              <span className="menu-desc">
                {habits.length === 0 ? 'Dodaj pierwszy nawyk' : `${habits.length} ${habits.length === 1 ? 'stoper' : 'stopery'} w toku`}
              </span></span>
            </button>
            <button className="menu-tile" onClick={() => setView('settings')}>
              <span className="menu-icon">⚙️</span>
              <span className="menu-text"><span className="menu-name">Ustawienia</span>
              <span className="menu-desc">Motyw {theme === 'dark' ? 'ciemny' : 'jasny'}</span></span>
            </button>
          </div>
        </main>
      )}

      {user && view === 'kanban' && (
        <Kanban tasks={sortedTasks} loading={loading} reload={load} setTasks={setTasks} />
      )}
      {user && view === 'goals' && (
        <Goals goals={goals} loading={loading} reload={load} setGoals={setGoals} />
      )}
      {user && view === 'habits' && (
        <Habits habits={habits} loading={loading} reload={load} setHabits={setHabits} />
      )}
      {user && view === 'settings' && (
        <main className="settings">
          <h1 className="page-title">Ustawienia</h1>
          <div className="settings-card">
            <div>
              <div className="settings-label">Motyw aplikacji</div>
              <div className="settings-hint">Wybór zapisuje się na tym urządzeniu.</div>
            </div>
            <div className="theme-switch">
              <button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}>🌙 Ciemny</button>
              <button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}>☀️ Jasny</button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

function Kanban({ tasks, loading, reload, setTasks }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', deadline: '', photo: null });
  const [saving, setSaving] = useState(false);
  const [dragId, setDragId] = useState(null);

  const addTask = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('tasks').insert({
      title: form.title.trim(),
      description: form.description.trim(),
      deadline: form.deadline || null,
      photo: form.photo,
      status: 'todo',
    });
    setSaving(false);
    if (!error) {
      setForm({ title: '', description: '', deadline: '', photo: null });
      setShowForm(false);
      reload();
    }
  };

  const move = async (task, status) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    await supabase.from('tasks').update({ status }).eq('id', task.id);
  };

  const remove = async (task) => {
    if (!confirm(`Usunąć zadanie „${task.title}”?`)) return;
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    await supabase.from('tasks').delete().eq('id', task.id);
  };

  return (
    <main className="kanban-page">
      <div className="page-head">
        <h1 className="page-title">Tablica Kanban</h1>
        <button className="primary-btn" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Zamknij' : '+ Nowe zadanie'}
        </button>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={addTask}>
          <input
            placeholder="Nazwa zadania *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Opis (opcjonalnie)"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label className="field-label">
            Deadline
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
          </label>
          <label className="field-label">
            Zdjęcie (opcjonalnie)
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setForm({ ...form, photo: await fileToPhoto(f) });
              }}
            />
          </label>
          {form.photo && <img className="photo-preview" src={form.photo} alt="Podgląd" />}
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? 'Zapisuję…' : 'Dodaj zadanie'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="muted">Ładowanie zadań…</p>
      ) : (
        <div className="board">
          {COLUMNS.map((col, colIndex) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <section
                key={col.id}
                className="column"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const task = tasks.find((t) => t.id === dragId);
                  if (task && task.status !== col.id) move(task, col.id);
                  setDragId(null);
                }}
              >
                <h2 className="column-title">
                  {col.title} <span className="column-count">{colTasks.length}</span>
                </h2>
                <div className="column-body">
                  {colTasks.length === 0 && <p className="muted empty">Brak zadań</p>}
                  {colTasks.map((task) => {
                    const d = daysUntil(task.deadline);
                    const urgent = task.status !== 'done' && d !== null && d <= 0;
                    return (
                      <article
                        key={task.id}
                        className={`task-card${urgent ? ' urgent' : ''}${task.status === 'done' ? ' done' : ''}`}
                        draggable
                        onDragStart={() => setDragId(task.id)}
                        onDragEnd={() => setDragId(null)}
                      >
                        {task.photo && <img className="task-photo" src={task.photo} alt="" />}
                        <div className="task-title">{task.title}</div>
                        {task.description && <p className="task-desc">{task.description}</p>}
                        <div className={`task-deadline${urgent ? ' urgent-text' : ''}`}>
                          📅 {task.deadline ? `${formatDate(task.deadline)} · ${deadlineLabel(task.deadline)}` : 'bez terminu'}
                        </div>
                        <div className="task-actions">
                          {colIndex > 0 && (
                            <button onClick={() => move(task, COLUMNS[colIndex - 1].id)} aria-label="Przenieś w lewo">←</button>
                          )}
                          {colIndex < COLUMNS.length - 1 && (
                            <button onClick={() => move(task, COLUMNS[colIndex + 1].id)} aria-label="Przenieś w prawo">→</button>
                          )}
                          <button className="danger" onClick={() => remove(task)} aria-label="Usuń">🗑</button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}

const HABIT_ICONS = ['⏱️', '🚭', '🍺', '🍬', '☕', '🏃', '💪', '📚', '🧘', '🌱', '❤️', '🎮', '📱', '🍔', '💰', '😴'];
const HABIT_COLORS = ['#ffc302', '#7dff8a', '#6bcbff', '#ff8fb2', '#c39bff', '#ffb26b', '#ff6b6b', '#5eead4'];
const HABIT_EXAMPLES = [
  'Od kiedy nie palę papierosów',
  'Od kiedy nie jem słodyczy',
  'Od kiedy nie piję kawy',
  'Kiedy posadziłem roślinkę',
  'Od kiedy jestem w związku',
  'Od kiedy gram w nową grę',
];

function elapsedParts(startedAt, now) {
  let diff = Math.max(0, now - new Date(startedAt).getTime());
  const sec = Math.floor(diff / 1000);
  const years = Math.floor(sec / (365.25 * 86400));
  const months = Math.floor((sec % (365.25 * 86400)) / (30.44 * 86400));
  const weeks = Math.floor((sec % (30.44 * 86400)) / (7 * 86400));
  const days = Math.floor((sec % (7 * 86400)) / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  return { years, months, weeks, days, hours, minutes, seconds, totalDays: Math.floor(sec / 86400) };
}

function Habits({ habits, loading, reload, setHabits }) {
  const [now, setNow] = useState(Date.now());
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', icon: '⏱️', color: '#ffc302', started_at: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const openAdd = (example = '') => {
    setEditing(null);
    setForm({ name: example, description: '', icon: '⏱️', color: '#ffc302', started_at: '' });
    setShowForm(true);
  };

  const openEdit = (habit) => {
    setEditing(habit);
    const d = new Date(habit.started_at);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setForm({ name: habit.name, description: habit.description || '', icon: habit.icon || '⏱️', color: habit.color || '#ffc302', started_at: local });
    setShowForm(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      icon: form.icon,
      color: form.color,
      started_at: form.started_at ? new Date(form.started_at).toISOString() : new Date().toISOString(),
    };
    const { error } = editing
      ? await supabase.from('habits').update(payload).eq('id', editing.id)
      : await supabase.from('habits').insert(payload);
    setSaving(false);
    if (!error) { setShowForm(false); setEditing(null); reload(); }
  };

  const reset = async (habit) => {
    if (!confirm(`Zresetować stoper „${habit.name}”? Czas zacznie liczyć się od nowa.`)) return;
    const started_at = new Date().toISOString();
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? { ...h, started_at } : h)));
    await supabase.from('habits').update({ started_at }).eq('id', habit.id);
  };

  const remove = async (habit) => {
    if (!confirm(`Usunąć stoper „${habit.name}”?`)) return;
    setHabits((prev) => prev.filter((h) => h.id !== habit.id));
    await supabase.from('habits').delete().eq('id', habit.id);
  };

  const share = async (habit) => {
    const e = elapsedParts(habit.started_at, Date.now());
    const text = `${habit.icon} ${habit.name}: ${e.totalDays} dni, ${String(e.hours).padStart(2, '0')}:${String(e.minutes).padStart(2, '0')}:${String(e.seconds).padStart(2, '0')} — Life Organiser`;
    if (navigator.share) {
      try { await navigator.share({ title: habit.name, text }); } catch { /* anulowano */ }
    } else {
      await navigator.clipboard.writeText(text).catch(() => {});
      alert('Skopiowano do schowka: ' + text);
    }
  };

  return (
    <main className="habits-page">
      <div className="page-head">
        <h1 className="page-title">Stoper nawyków</h1>
        <button className="primary-btn" onClick={() => (showForm ? setShowForm(false) : openAdd())}>
          {showForm ? 'Zamknij' : '+ Nowy stoper'}
        </button>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={save}>
          <input placeholder="Nazwa stopera *" value={form.name} required
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Krótki opis co to za stoper..." value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label className="field-label">
            Data i godzina rozpoczęcia (puste = teraz)
            <input type="datetime-local" value={form.started_at}
              onChange={(e) => setForm({ ...form, started_at: e.target.value })} />
          </label>
          <div className="field-label">Ikona
            <div className="icon-picker">
              {HABIT_ICONS.map((icon) => (
                <button type="button" key={icon}
                  className={form.icon === icon ? 'active' : ''}
                  onClick={() => setForm({ ...form, icon })}>{icon}</button>
              ))}
            </div>
          </div>
          <div className="field-label">Kolor
            <div className="color-picker">
              {HABIT_COLORS.map((color) => (
                <button type="button" key={color} aria-label={color}
                  className={form.color === color ? 'active' : ''}
                  style={{ background: color }}
                  onClick={() => setForm({ ...form, color })} />
              ))}
            </div>
          </div>
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? 'Zapisuję…' : editing ? 'Zapisz zmiany' : 'Dodaj stoper'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="muted">Ładowanie stoperów…</p>
      ) : habits.length === 0 ? (
        <div className="habits-empty">
          <h2>Jeszcze nie masz żadnego stopera!</h2>
          <p className="muted">Kliknij przycisk „+ Nowy stoper” albo wybierz przykład:</p>
          <div className="habit-examples">
            {HABIT_EXAMPLES.map((ex) => (
              <button key={ex} onClick={() => openAdd(ex)}>{ex}</button>
            ))}
          </div>
        </div>
      ) : (
        <div className="habits-grid">
          {habits.map((habit) => {
            const e = elapsedParts(habit.started_at, now);
            const units = [
              [e.years, 'lat'], [e.months, 'mies.'], [e.weeks, 'tyg.'], [e.days, 'dni'],
            ].filter(([v]) => v > 0);
            return (
              <article key={habit.id} className="habit-card" style={{ borderColor: habit.color + '66' }}>
                <div className="habit-head">
                  <span className="habit-icon" style={{ background: habit.color + '22' }}>{habit.icon}</span>
                  <div>
                    <div className="habit-name">{habit.name}</div>
                    {habit.description && <div className="habit-desc">{habit.description}</div>}
                  </div>
                </div>
                {units.length > 0 && (
                  <div className="habit-units">
                    {units.map(([v, label]) => (
                      <span key={label}><strong style={{ color: habit.color }}>{v}</strong> {label}</span>
                    ))}
                  </div>
                )}
                <div className="habit-clock" style={{ color: habit.color }}>
                  {String(e.hours).padStart(2, '0')}:{String(e.minutes).padStart(2, '0')}:{String(e.seconds).padStart(2, '0')}
                </div>
                <div className="habit-meta">
                  od {new Date(habit.started_at).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  {' · '}łącznie {e.totalDays} {e.totalDays === 1 ? 'dzień' : 'dni'}
                </div>
                <div className="habit-actions">
                  <button onClick={() => reset(habit)}>↺ Reset</button>
                  <button onClick={() => openEdit(habit)}>✏️ Edytuj</button>
                  <button onClick={() => share(habit)}>💕 Udostępnij</button>
                  <button className="danger" onClick={() => remove(habit)} aria-label="Usuń">🗑</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

function Goals({ goals, loading, reload, setGoals }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', target: '', saved: '', photo: null });
  const [openId, setOpenId] = useState(null);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const addGoal = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !(Number(form.target) > 0)) return;
    setSaving(true);
    const { error } = await supabase.from('goals').insert({
      title: form.title.trim(),
      target: Number(form.target),
      saved: Number(form.saved) || 0,
      photo: form.photo,
    });
    setSaving(false);
    if (!error) {
      setForm({ title: '', target: '', saved: '', photo: null });
      setShowForm(false);
      reload();
    }
  };

  const deposit = async (goal) => {
    const value = Number(String(amount).replace(',', '.'));
    if (!value) return;
    const saved = Number(goal.saved || 0) + value;
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? { ...g, saved } : g)));
    setAmount('');
    setOpenId(null);
    await supabase.from('goals').update({ saved }).eq('id', goal.id);
  };

  const remove = async (goal) => {
    if (!confirm(`Usunąć cel „${goal.title}”?`)) return;
    setGoals((prev) => prev.filter((g) => g.id !== goal.id));
    await supabase.from('goals').delete().eq('id', goal.id);
  };

  return (
    <main className="goals-page">
      <div className="page-head">
        <h1 className="page-title">Cele finansowe</h1>
        <button className="primary-btn" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Zamknij' : '+ Nowy cel'}
        </button>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={addGoal}>
          <input
            placeholder="Nazwa celu (np. Wakacje w Grecji) *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <div className="form-row">
            <label className="field-label">
              Cel (zł) *
              <input type="number" min="1" step="any" inputMode="decimal" value={form.target}
                onChange={(e) => setForm({ ...form, target: e.target.value })} required />
            </label>
            <label className="field-label">
              Już uzbierane (zł)
              <input type="number" min="0" step="any" inputMode="decimal" value={form.saved}
                onChange={(e) => setForm({ ...form, saved: e.target.value })} />
            </label>
          </div>
          <label className="field-label">
            Zdjęcie (opcjonalnie)
            <input type="file" accept="image/*" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setForm({ ...form, photo: await fileToPhoto(f) });
            }} />
          </label>
          {form.photo && <img className="photo-preview" src={form.photo} alt="Podgląd" />}
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? 'Zapisuję…' : 'Dodaj cel'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="muted">Ładowanie celów…</p>
      ) : goals.length === 0 ? (
        <p className="muted">Nie masz jeszcze celów. Dodaj pierwszy przyciskiem „+ Nowy cel”.</p>
      ) : (
        <div className="goals-grid">
          {goals.map((goal) => {
            const pct = goal.target > 0 ? Math.min(100, (Number(goal.saved) / Number(goal.target)) * 100) : 0;
            const hue = Math.round((pct / 100) * 130);
            const open = openId === goal.id;
            return (
              <article key={goal.id} className={`goal-card${open ? ' open' : ''}`}>
                <button
                  className="goal-main"
                  onClick={() => { setOpenId(open ? null : goal.id); setAmount(''); }}
                >
                  {goal.photo
                    ? <img className="goal-photo" src={goal.photo} alt="" />
                    : <div className="goal-photo goal-photo-empty">🎯</div>}
                  <div className="goal-body">
                    <div className="goal-title">{goal.title}</div>
                    <div className="goal-amounts">
                      <strong>{money(goal.saved)}</strong> / {money(goal.target)}
                      <span className="goal-pct">{pct.toFixed(0)}%</span>
                    </div>
                    <div className="progress">
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, background: `linear-gradient(90deg, hsl(${hue} 85% 45%), hsl(${hue} 90% 58%))` }}
                      />
                    </div>
                    {pct >= 100 && <div className="goal-done">🏆 Cel osiągnięty!</div>}
                  </div>
                </button>
                <div className={`goal-expand${open ? ' open' : ''}`}>
                  <div className="goal-expand-inner">
                    <label className="deposit-label">
                      Dołożyłem
                      <input
                        type="number" step="any" inputMode="decimal" placeholder="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && deposit(goal)}
                      />
                      zł
                    </label>
                    <button className="primary-btn" onClick={() => deposit(goal)}>Zatwierdź</button>
                    <button className="danger-btn" onClick={() => remove(goal)}>Usuń cel</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
