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

function dateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayStr() {
  return dateStr(0);
}

function localDateStr(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysStr(day, days) {
  const d = new Date(day + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diffDaysStr(fromDay, toDay) {
  const a = new Date(fromDay + 'T00:00:00');
  const b = new Date(toDay + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

// Srebrna i złota moneta z kotkiem. 100 srebrnych = 1 złota.
function CoinIcon({ type = 'silver', size = 26 }) {
  const gold = type === 'gold';
  const face = gold ? '#ffd84d' : '#d9e2ee';
  const rim = gold ? '#d99a00' : '#8fa3b8';
  const cat = gold ? '#a96f00' : '#6f8299';
  return (
    <svg
      className="coin-icon"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={gold ? 'Złota moneta z kotkiem' : 'Srebrna moneta z kotkiem'}
    >
      <circle cx="24" cy="24" r="21" fill={face} stroke={rim} strokeWidth="3" />
      <circle cx="24" cy="24" r="16.5" fill="none" stroke={rim} strokeWidth="1.4" strokeDasharray="2.5 2.5" opacity="0.75" />
      <path d="M15 17 L17.5 10 L22 15 Z" fill={cat} />
      <path d="M33 17 L30.5 10 L26 15 Z" fill={cat} />
      <ellipse cx="24" cy="26" rx="10" ry="8.5" fill={cat} />
      <circle cx="20.3" cy="25" r="1.5" fill={face} />
      <circle cx="27.7" cy="25" r="1.5" fill={face} />
      <path d="M22.8 29 Q24 30.2 25.2 29" fill="none" stroke={face} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M13.5 28 L18 29 M13.8 31.5 L18.2 30.6 M34.5 28 L30 29 M34.2 31.5 L29.8 30.6" stroke={cat} strokeWidth="1.3" strokeLinecap="round" />
      <ellipse cx="17" cy="13" rx="5" ry="2.6" fill="#ffffff" opacity="0.45" transform="rotate(-28 17 13)" />
    </svg>
  );
}

const COIN_SOURCE_LABELS = {
  daily_habits: 'Codzienne nawyki',
  kanban: 'Zadania przed deadlinem',
  goals: 'Cele finansowe',
  stopwatches: 'Stopery nawyków',
};

// Monety należne za stopery: 1 za każdy utrzymany dzień,
// +5 co 7 dni i +10 co 30 dni utrzymania stopera.
function stopwatchCoinAwards(habits, today) {
  const awards = [];
  for (const habit of habits) {
    if (!habit.started_at) continue;
    const startDay = localDateStr(habit.started_at);
    const survived = Math.min(diffDaysStr(startDay, today), 3650);
    for (let day = 1; day <= survived; day += 1) {
      const awardDay = addDaysStr(startDay, day);
      const base = `stopwatch:${habit.id}:${habit.started_at}`;
      awards.push({
        amount: 1,
        source: 'stopwatches',
        source_key: `${base}:day:${awardDay}`,
        label: `Stoper „${habit.name}” utrzymany przez dzień`,
        day: awardDay,
      });
      if (day % 7 === 0) {
        awards.push({
          amount: 5,
          source: 'stopwatches',
          source_key: `${base}:week:${day}`,
          label: `Stoper „${habit.name}” przetrwał ${day} dni`,
          day: awardDay,
        });
      }
      if (day % 30 === 0) {
        awards.push({
          amount: 10,
          source: 'stopwatches',
          source_key: `${base}:month:${day}`,
          label: `Stoper „${habit.name}” przetrwał ${day} dni`,
          day: awardDay,
        });
      }
    }
  }
  return awards;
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


function DailyHabitRow({ habit, done, onToggle, onDelete, history }) {
  return (
    <li className={`daily-row${done ? ' done' : ''}`}>
      <button
        type="button"
        className="daily-check"
        aria-pressed={done}
        aria-label={`${done ? 'Odznacz' : 'Oznacz jako wykonany'}: ${habit.name}`}
        onClick={onToggle}
      >
        {done ? '✓' : ''}
      </button>
      <button type="button" className="daily-name" onClick={onToggle}>
        {habit.name}
      </button>
      {history && (
        <span className="daily-history" aria-label={history.label}>
          {history.streak >= 2 && (
            <span className="daily-streak" title={`Seria: ${history.streak} dni z rzędu`}>
              🔥{history.streak}
            </span>
          )}
          <span className="daily-dots" aria-hidden="true">
            {history.days.map((day) => (
              <span
                key={day.date}
                className={`daily-dot ${day.state}`}
                title={`${formatDate(day.date)}: ${day.state === 'done' ? 'wykonane' : day.state === 'missed' ? 'niewykonane' : 'brak danych'}`}
              />
            ))}
          </span>
        </span>
      )}
      {onDelete && (
        <button
          type="button"
          className="daily-delete"
          aria-label={`Usuń nawyk: ${habit.name}`}
          onClick={onDelete}
        >
          ×
        </button>
      )}
    </li>
  );
}

function DailyHabits({
  habits, setHabits, logs, setLogs, checkinToday, setCheckinToday, loading, today,
  awardCoins, revokeCoins, showCoinToasts,
}) {
  const yesterday = dateStr(-1);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [yesterdaySelection, setYesterdaySelection] = useState(null);
  const [promptClosedFor, setPromptClosedFor] = useState('');

  const doneOn = (habitId, day) =>
    logs.some((log) => log.habit_id === habitId && log.day === day && log.done);
  const doneToday = habits.filter((habit) => doneOn(habit.id, today)).length;
  // Ostatnie 7 dni jako kropki + seria dni z rzędu. Dni sprzed dodania
  // nawyku i dzisiejszy jeszcze nieodznaczony nie liczą się jako porażka,
  // a seria nie gaśnie rano, zanim zdążysz odhaczyć dzisiejszy dzień.
  const historyFor = (habit) => {
    const created = habit.created_at ? localDateStr(habit.created_at) : null;
    const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
      const date = dateStr(offset);
      const state = doneOn(habit.id, date)
        ? 'done'
        : (created && date < created) || offset === 0
          ? 'pending'
          : 'missed';
      return { date, state };
    });
    let streak = 0;
    for (let offset = doneOn(habit.id, today) ? 0 : -1; offset >= -29; offset -= 1) {
      const date = dateStr(offset);
      if ((created && date < created) || !doneOn(habit.id, date)) break;
      streak += 1;
    }
    return {
      days,
      streak,
      label: `Ostatnie 7 dni: ${days.filter((d) => d.state === 'done').length} wykonanych${streak >= 2 ? `, seria ${streak} dni` : ''}`,
    };
  };
  // Wczoraj pytamy tylko o nawyki, które wczoraj już istniały
  // i nie zostały jeszcze odhaczone.
  const yesterdayHabits = habits.filter(
    (habit) => !habit.created_at || localDateStr(habit.created_at) <= yesterday,
  );
  const showYesterdayPrompt =
    !loading &&
    !checkinToday &&
    promptClosedFor !== today &&
    yesterdayHabits.some((habit) => !doneOn(habit.id, yesterday));

  const applyLog = (habitId, day, done) => {
    setLogs((prev) => {
      const rest = prev.filter((log) => !(log.habit_id === habitId && log.day === day));
      return [...rest, { habit_id: habitId, day, done }];
    });
  };

  const saveLog = async (habitId, day, done) => {
    const { error } = await supabase
      .from('daily_habit_logs')
      .upsert({ habit_id: habitId, day, done }, { onConflict: 'habit_id,day' });
    return error;
  };

  const toggleToday = async (habit) => {
    const done = !doneOn(habit.id, today);
    applyLog(habit.id, today, done);
    const error = await saveLog(habit.id, today, done);
    if (error) {
      applyLog(habit.id, today, !done);
      setMessage('Nie udało się zapisać. Sprawdź połączenie i spróbuj jeszcze raz.');
      return;
    }
    setMessage('');
    const coin = {
      amount: 1,
      source: 'daily_habits',
      source_key: `daily-habit:${habit.id}:${today}`,
      label: `Codzienny nawyk „${habit.name}”`,
      day: today,
    };
    if (done) await awardCoins([coin]);
    else await revokeCoins(coin);
  };

  const addHabit = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || saving) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('daily_habits')
      .insert({ name })
      .select()
      .single();
    setSaving(false);
    if (error) {
      setMessage('Nie udało się dodać nawyku. Sprawdź połączenie i spróbuj jeszcze raz.');
      return;
    }
    setHabits((prev) => [...prev, data]);
    setNewName('');
    setMessage('');
  };

  const removeHabit = async (habit) => {
    if (!confirm(`Usunąć codzienny nawyk „${habit.name}”?`)) return;
    setHabits((prev) => prev.filter((h) => h.id !== habit.id));
    setLogs((prev) => prev.filter((log) => log.habit_id !== habit.id));
    const { error } = await supabase.from('daily_habits').delete().eq('id', habit.id);
    if (error) setMessage('Nie udało się usunąć nawyku. Odśwież stronę i spróbuj jeszcze raz.');
  };

  const yesterdayDone = (habit) =>
    yesterdaySelection
      ? Boolean(yesterdaySelection[habit.id])
      : doneOn(habit.id, yesterday);

  const toggleYesterday = (habit) => {
    setYesterdaySelection((prev) => {
      const base = prev || Object.fromEntries(
        yesterdayHabits.map((h) => [h.id, doneOn(h.id, yesterday)]),
      );
      return { ...base, [habit.id]: !base[habit.id] };
    });
  };

  const finishYesterdayPrompt = async (saveSelection) => {
    if (saving) return;
    setSaving(true);
    let failed = false;
    const coinsToAward = [];
    const coinsToRevoke = [];
    if (saveSelection) {
      for (const habit of yesterdayHabits) {
        const done = yesterdayDone(habit);
        applyLog(habit.id, yesterday, done);
        // eslint-disable-next-line no-await-in-loop
        const error = await saveLog(habit.id, yesterday, done);
        if (error) failed = true;
        const coin = {
          amount: 1,
          source: 'daily_habits',
          source_key: `daily-habit:${habit.id}:${yesterday}`,
          label: `Codzienny nawyk „${habit.name}” (wczoraj)`,
          day: yesterday,
        };
        if (done) coinsToAward.push(coin);
        else coinsToRevoke.push(coin);
      }
    }
    const { error: checkinError } = await supabase
      .from('daily_checkins')
      .upsert({ day: today }, { onConflict: 'user_id,day' });
    setSaving(false);
    if (failed || checkinError) {
      setMessage('Nie udało się zapisać wczorajszych nawyków. Spróbuj jeszcze raz.');
      return;
    }
    setCheckinToday(true);
    setPromptClosedFor(today);
    setYesterdaySelection(null);
    setMessage('');
    if (coinsToAward.length > 0) {
      const awarded = await awardCoins(coinsToAward, { toast: false });
      if (awarded > 0) {
        showCoinToasts([{ amount: awarded, label: 'Wczorajsze codzienne nawyki' }]);
      }
    }
    for (const coin of coinsToRevoke) {
      // eslint-disable-next-line no-await-in-loop
      await revokeCoins(coin, { toast: false });
    }
  };

  return (
    <>
      <section className="daily-tile" aria-label="Codzienne nawyki">
        <div className="daily-head">
          <span className="menu-icon daily-icon">✅</span>
          <span className="menu-text">
            <span className="menu-name">Codzienne Nawyki</span>
            <span className="menu-desc">
              {habits.length === 0
                ? 'Dodaj pierwszy nawyk na każdy dzień'
                : `Dziś wykonane: ${doneToday}/${habits.length}`}
            </span>
          </span>
        </div>

        {habits.length > 0 && (
          <div className="daily-progress" aria-hidden="true">
            <div
              className="daily-progress-fill"
              style={{ width: `${(doneToday / habits.length) * 100}%` }}
            />
          </div>
        )}

        {loading && habits.length === 0 ? (
          <p className="daily-empty">Ładowanie nawyków…</p>
        ) : habits.length === 0 ? (
          <p className="daily-empty">
            Pusta lista. Dodaj np. „Poranny spacer”, „Czytanie 15 minut” albo „Bez słodyczy”.
          </p>
        ) : (
          <ul className="daily-list">
            {habits.map((habit) => (
              <DailyHabitRow
                key={habit.id}
                habit={habit}
                done={doneOn(habit.id, today)}
                onToggle={() => toggleToday(habit)}
                onDelete={() => removeHabit(habit)}
                history={historyFor(habit)}
              />
            ))}
          </ul>
        )}

        {message && <div className="daily-message">{message}</div>}

        <form className="daily-add" onSubmit={addHabit}>
          <input
            placeholder="Nowy codzienny nawyk…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={80}
            aria-label="Nowy codzienny nawyk"
          />
          <button type="submit" disabled={saving || !newName.trim()}>
            + Dodaj
          </button>
        </form>
      </section>

      {showYesterdayPrompt && (
        <div className="daily-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="daily-yesterday-title">
          <div className="daily-modal">
            <h2 id="daily-yesterday-title">A wczoraj?</h2>
            <p>
              Które nawyki z wczoraj ({formatDate(yesterday)}) udało się wykonać,
              a nie zostały zapisane?
            </p>
            <ul className="daily-list daily-list-modal">
              {yesterdayHabits.map((habit) => (
                <DailyHabitRow
                  key={habit.id}
                  habit={habit}
                  done={yesterdayDone(habit)}
                  onToggle={() => toggleYesterday(habit)}
                />
              ))}
            </ul>
            {message && <div className="daily-message">{message}</div>}
            <div className="daily-modal-actions">
              <button
                type="button"
                className="daily-skip-btn"
                disabled={saving}
                onClick={() => finishYesterdayPrompt(false)}
              >
                Pomiń dziś
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={saving}
                onClick={() => finishYesterdayPrompt(true)}
              >
                {saving ? 'Zapisuję…' : 'Zapisz'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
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
  const [dailyHabits, setDailyHabits] = useState([]);
  const [dailyLogs, setDailyLogs] = useState([]);
  const [dailyCheckinToday, setDailyCheckinToday] = useState(false);
  const [coinTotal, setCoinTotal] = useState(null); // suma srebrnych monet
  const [rewards, setRewards] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [coinToasts, setCoinToasts] = useState([]);
  const [today, setToday] = useState(todayStr());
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

  const showCoinToasts = (items) => {
    const fresh = items
      .filter((item) => item.amount !== 0)
      .map((item, index) => ({
        ...item,
        id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
      }));
    if (fresh.length === 0) return;
    setCoinToasts((prev) => [...prev, ...fresh]);
    for (const toast of fresh) {
      window.setTimeout(() => {
        setCoinToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 5600);
    }
  };

  // Przyznaje monety raz za dane źródło (source_key jest unikalny),
  // więc ponowne wejście na stronę nie dubluje nagród.
  const awardCoins = async (awards, { toast = true } = {}) => {
    if (!awards || awards.length === 0) return 0;
    let awarded = 0;
    for (let i = 0; i < awards.length; i += 200) {
      const chunk = awards.slice(i, i + 200);
      // eslint-disable-next-line no-await-in-loop
      const { data, error } = await supabase
        .from('coin_transactions')
        .upsert(chunk, { onConflict: 'user_id,source_key', ignoreDuplicates: true })
        .select('amount, source, label');
      if (error) return awarded;
      const inserted = data || [];
      awarded += inserted.reduce((sum, row) => sum + Number(row.amount || 0), 0);
      if (toast && inserted.length > 0) {
        const bySource = {};
        for (const row of inserted) {
          bySource[row.source] = (bySource[row.source] || 0) + Number(row.amount || 0);
        }
        showCoinToasts(
          Object.entries(bySource).map(([source, amount]) => ({
            amount,
            label: COIN_SOURCE_LABELS[source] || 'Monety',
          })),
        );
      }
    }
    if (awarded > 0) setCoinTotal((prev) => (prev === null ? prev : prev + awarded));
    return awarded;
  };

  const revokeCoins = async (coin, { toast = true } = {}) => {
    const { data, error } = await supabase
      .from('coin_transactions')
      .delete()
      .eq('source_key', coin.source_key)
      .select('amount');
    if (error || !data || data.length === 0) return 0;
    const revoked = data.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    setCoinTotal((prev) => (prev === null ? prev : Math.max(0, prev - revoked)));
    if (toast) showCoinToasts([{ amount: -revoked, label: coin.label }]);
    return revoked;
  };

  const spendCoins = async (reward) => {
    const price = Number(reward.price_silver || 0);
    if (!price || coinTotal === null || coinTotal < price) return false;
    const { data, error } = await supabase
      .from('coin_transactions')
      .insert({
        amount: -price,
        source: 'shop',
        source_key: `shop:${crypto.randomUUID()}`,
        label: `Nagroda „${reward.name}”`,
        day: todayStr(),
      })
      .select('amount, source, label, day, created_at')
      .single();
    if (error || !data) return false;
    setCoinTotal((prev) => (prev === null ? prev : Math.max(0, prev - price)));
    setPurchases((prev) => [data, ...prev]);
    showCoinToasts([{ amount: -price, label: `Kupiono: ${reward.name} 🎁` }]);
    return true;
  };

  const load = async () => {
    setLoading(true);
    const todayNow = todayStr();
    setToday(todayNow);
    const [t, g, h, dh, dl, dc, coins, visit, doneLogs, rw] = await Promise.all([
      supabase.from('tasks').select('*').order('created_at', { ascending: true }),
      supabase.from('goals').select('*').order('created_at', { ascending: true }),
      supabase.from('habits').select('*').order('created_at', { ascending: true }),
      supabase.from('daily_habits').select('*').order('created_at', { ascending: true }),
      supabase.from('daily_habit_logs').select('*').gte('day', dateStr(-29)).lte('day', todayNow),
      supabase.from('daily_checkins').select('*').eq('day', todayNow).maybeSingle(),
      supabase.from('coin_transactions').select('amount, source, source_key, label, day, created_at'),
      supabase.from('dashboard_visits').select('*').eq('day', todayNow).maybeSingle(),
      supabase.from('daily_habit_logs').select('habit_id, day').eq('done', true),
      supabase.from('rewards').select('*').order('price_silver', { ascending: true }),
    ]);
    if (t.error || g.error || dh.error || dl.error || dc.error || coins.error || visit.error || rw.error) {
      setError('Nie udało się pobrać danych z bazy. Sprawdź połączenie i odśwież.');
    } else setError('');
    if (t.data) setTasks(t.data);
    if (g.data) setGoals(g.data);
    if (h.data) setHabits(h.data);
    if (dh.data) setDailyHabits(dh.data);
    if (rw.data) setRewards(rw.data);
    if (dl.data) setDailyLogs(dl.data);
    setDailyCheckinToday(Boolean(dc.data));

    // Nalicz należne monety: stopery za utrzymane dni, odhaczone
    // codzienne nawyki, ukończone cele i zadania zrobione przed deadlinem.
    const dueAwards = [
      ...stopwatchCoinAwards(h.data || [], todayNow),
      ...(doneLogs.data || []).map((log) => ({
        amount: 1,
        source: 'daily_habits',
        source_key: `daily-habit:${log.habit_id}:${log.day}`,
        label: 'Codzienny nawyk',
        day: log.day,
      })),
      ...(g.data || [])
        .filter((goal) => Number(goal.target) > 0 && Number(goal.saved) >= Number(goal.target))
        .map((goal) => ({
          amount: 5,
          source: 'goals',
          source_key: `goal:${goal.id}`,
          label: `Cel finansowy „${goal.title}”`,
          day: todayNow,
        })),
      ...(t.data || [])
        .filter((task) => task.status === 'done' && task.deadline && daysUntil(task.deadline) >= 0)
        .map((task) => ({
          amount: 1,
          source: 'kanban',
          source_key: `task:${task.id}`,
          label: `Zadanie „${task.title}” przed deadlinem`,
          day: todayNow,
        })),
    ];
    const existingCoins = coins.data || [];
    setPurchases(
      existingCoins
        .filter((row) => row.source === 'shop')
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    );
    const existingTotal = existingCoins.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    setCoinTotal(existingTotal);
    const awardedNow = await awardCoins(dueAwards, { toast: false });
    setCoinTotal(existingTotal + awardedNow);

    // Przy pierwszym wejściu na dashboard danego dnia spadają
    // notyfikacje z podsumowaniem monet za dziś, łącznie per moduł.
    if (!visit.data && !visit.error) {
      await supabase
        .from('dashboard_visits')
        .upsert({ day: todayNow }, { onConflict: 'user_id,day', ignoreDuplicates: true });
      const bySource = {};
      for (const row of existingCoins) {
        if (row.created_at && localDateStr(row.created_at) === todayNow) {
          bySource[row.source] = (bySource[row.source] || 0) + Number(row.amount || 0);
        }
      }
      // Monety naliczone przed chwilą (np. za stopery) też są dzisiejsze.
      // Ich podział per moduł odtwarzamy z należnych nagród, których
      // jeszcze nie było w bazie.
      const existingKeys = new Set(existingCoins.map((row) => row.source_key));
      for (const award of dueAwards) {
        if (!existingKeys.has(award.source_key)) {
          bySource[award.source] = (bySource[award.source] || 0) + award.amount;
        }
      }
      const summary = Object.entries(bySource)
        .filter(([, amount]) => amount > 0)
        .map(([source, amount]) => ({
          amount,
          label: `Dziś: ${COIN_SOURCE_LABELS[source] || 'Monety'}`,
        }));
      if (summary.length > 0) {
        window.setTimeout(() => showCoinToasts(summary), 450);
      }
    }
    setLoading(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  // Gdy aplikacja zostanie otwarta przez północ, nowy dzień ma dostać
  // świeżą listę nawyków i pytanie o wczoraj przy pierwszym wejściu.
  useEffect(() => {
    if (!user) return undefined;
    const id = setInterval(() => {
      if (todayStr() !== today) load();
    }, 60000);
    return () => clearInterval(id);
  }, [user, today]);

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
  const goldCoins = coinTotal === null ? null : Math.floor(Math.max(0, coinTotal) / 100);
  const silverCoins = coinTotal === null ? null : Math.max(0, coinTotal) % 100;
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';

  return (
    <div className="app">
      <div className="coin-toasts" aria-live="polite">
        {coinToasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            className={`coin-toast${toast.amount < 0 ? ' negative' : ''}`}
            onClick={() => setCoinToasts((prev) => prev.filter((t) => t.id !== toast.id))}
          >
            <CoinIcon type="silver" size={30} />
            <span className="coin-toast-amount">
              {toast.amount > 0 ? `+${toast.amount}` : toast.amount}
            </span>
            <span className="coin-toast-label">{toast.label}</span>
          </button>
        ))}
      </div>

      <header className="topbar">
        {user ? (
          <div className="topbar-user">
            <button className="logo topbar-greeting" onClick={() => setView('home')}>
              Cześć {userName}!
            </button>
            {avatarUrl ? (
              <img className="topbar-avatar" src={avatarUrl} alt="" />
            ) : (
              <span className="topbar-avatar topbar-avatar-fallback" aria-hidden="true">
                {(userName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="topbar-coins" title="100 srebrnych monet = 1 złota moneta">
              <CoinIcon type="gold" size={28} />
              <strong>{goldCoins === null ? '…' : goldCoins}</strong>
              <CoinIcon type="silver" size={28} />
              <strong>{silverCoins === null ? '…' : silverCoins}</strong>
            </span>
          </div>
        ) : (
          <button className="logo" onClick={() => setView('home')}>
            <span className="logo-mark">◈</span> Life Organiser
          </button>
        )}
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
          <h1 className="home-title">Co dziś organizujemy?</h1>
          <div className="menu-grid">
            <DailyHabits
              habits={dailyHabits}
              setHabits={setDailyHabits}
              logs={dailyLogs}
              setLogs={setDailyLogs}
              checkinToday={dailyCheckinToday}
              setCheckinToday={setDailyCheckinToday}
              loading={loading}
              today={today}
              awardCoins={awardCoins}
              revokeCoins={revokeCoins}
              showCoinToasts={showCoinToasts}
            />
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
            <button className="menu-tile" onClick={() => setView('shop')}>
              <span className="menu-icon">🎁</span>
              <span className="menu-text"><span className="menu-name">Sklepik nagród</span>
              <span className="menu-desc">
                {rewards.length === 0 ? 'Dodaj pierwszą nagrodę za monety' : `${rewards.length} ${rewards.length === 1 ? 'nagroda' : 'nagród'} do kupienia`}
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
        <Kanban tasks={sortedTasks} loading={loading} reload={load} setTasks={setTasks} awardCoins={awardCoins} revokeCoins={revokeCoins} />
      )}
      {user && view === 'goals' && (
        <Goals goals={goals} loading={loading} reload={load} setGoals={setGoals} awardCoins={awardCoins} revokeCoins={revokeCoins} />
      )}
      {user && view === 'habits' && (
        <Habits habits={habits} loading={loading} reload={load} setHabits={setHabits} />
      )}
      {user && view === 'shop' && (
        <Shop
          rewards={rewards}
          setRewards={setRewards}
          purchases={purchases}
          coinTotal={coinTotal}
          goldCoins={goldCoins}
          silverCoins={silverCoins}
          spendCoins={spendCoins}
          loading={loading}
        />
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

function Kanban({ tasks, loading, reload, setTasks, awardCoins, revokeCoins }) {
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
    const { error } = await supabase.from('tasks').update({ status }).eq('id', task.id);
    if (error) return;
    const coin = {
      amount: 1,
      source: 'kanban',
      source_key: `task:${task.id}`,
      label: `Zadanie „${task.title}” przed deadlinem`,
      day: todayStr(),
    };
    if (status === 'done' && task.deadline && daysUntil(task.deadline) >= 0) {
      await awardCoins([coin]);
    } else if (task.status === 'done' && status !== 'done') {
      await revokeCoins(coin);
    }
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
  const [form, setForm] = useState({ name: '', description: '', icon: '⏱️', color: '#ffc302', started_at: '', kind: 'positive' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const openAdd = (example = '') => {
    setEditing(null);
    setForm({ name: example, description: '', icon: '⏱️', color: '#ffc302', started_at: '', kind: 'positive' });
    setShowForm(true);
  };

  const openEdit = (habit) => {
    setEditing(habit);
    const d = new Date(habit.started_at);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setForm({ name: habit.name, description: habit.description || '', icon: habit.icon || '⏱️', color: habit.color || '#ffc302', started_at: local, kind: habit.kind || 'positive' });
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
      kind: form.kind === 'negative' ? 'negative' : 'positive',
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


  const renderHabit = (habit) => {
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
          <div className="field-label">Jaki to nawyk?
            <div className="kind-picker">
              <button type="button"
                className={`kind-negative${form.kind === 'negative' ? ' active' : ''}`}
                onClick={() => setForm({ ...form, kind: 'negative' })}>
                🔴 Negatywny
              </button>
              <button type="button"
                className={`kind-positive${form.kind === 'positive' ? ' active' : ''}`}
                onClick={() => setForm({ ...form, kind: 'positive' })}>
                🟢 Pozytywny
              </button>
            </div>
          </div>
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
      ) : (
        <>
          {habits.length === 0 && (
            <div className="habits-empty">
              <h2>Jeszcze nie masz żadnego stopera!</h2>
              <p className="muted">Kliknij przycisk „+ Nowy stoper” albo wybierz przykład:</p>
              <div className="habit-examples">
                {HABIT_EXAMPLES.map((ex) => (
                  <button key={ex} onClick={() => openAdd(ex)}>{ex}</button>
                ))}
              </div>
            </div>
          )}
          <div className="habits-split">
            <section className="habits-column habits-negative" aria-label="Negatywne nawyki">
              <h2 className="habits-column-title">Negatywne nawyki</h2>
              <div className="habits-column-list">
                {habits.filter((h) => h.kind === 'negative').length === 0 && (
                  <p className="habits-column-empty">Brak negatywnych nawyków</p>
                )}
                {habits.filter((h) => h.kind === 'negative').map(renderHabit)}
              </div>
            </section>
            <section className="habits-column habits-positive" aria-label="Pozytywne nawyki">
              <h2 className="habits-column-title">Pozytywne nawyki</h2>
              <div className="habits-column-list">
                {habits.filter((h) => h.kind !== 'negative').length === 0 && (
                  <p className="habits-column-empty">Brak pozytywnych nawyków</p>
                )}
                {habits.filter((h) => h.kind !== 'negative').map(renderHabit)}
              </div>
            </section>
          </div>
        </>
      )}
    </main>
  );
}

const REWARD_ICONS = ['🎁', '🍕', '📺', '🎮', '🍦', '🎬', '🛋️', '🍔', '🎧', '📚', '🏖️', '🍰'];
const REWARD_EXAMPLES = [
  { name: 'Odcinek anime bez wyrzutów sumienia', icon: '📺', price: 20, currency: 'silver' },
  { name: 'Pizza', icon: '🍕', price: 50, currency: 'silver' },
  { name: 'Dzień totalnego lenistwa', icon: '🛋️', price: 1, currency: 'gold' },
];

function Shop({ rewards, setRewards, purchases, coinTotal, goldCoins, silverCoins, spendCoins, loading }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', icon: '🎁', price: '', currency: 'silver' });
  const [saving, setSaving] = useState(false);
  const [buyingId, setBuyingId] = useState(null);
  const [message, setMessage] = useState('');

  const openAdd = (example = null) => {
    setForm(example
      ? { name: example.name, description: '', icon: example.icon, price: String(example.price), currency: example.currency }
      : { name: '', description: '', icon: '🎁', price: '', currency: 'silver' });
    setShowForm(true);
    setMessage('');
  };

  const addReward = async (e) => {
    e.preventDefault();
    const priceValue = Math.floor(Number(form.price));
    if (!form.name.trim() || !(priceValue > 0) || saving) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('rewards')
      .insert({
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        price_silver: form.currency === 'gold' ? priceValue * 100 : priceValue,
      })
      .select()
      .single();
    setSaving(false);
    if (error) {
      setMessage('Nie udało się dodać nagrody. Sprawdź połączenie i spróbuj jeszcze raz.');
      return;
    }
    setRewards((prev) => [...prev, data].sort((a, b) => a.price_silver - b.price_silver));
    setShowForm(false);
    setMessage('');
  };

  const removeReward = async (reward) => {
    if (!confirm(`Usunąć nagrodę „${reward.name}” ze sklepiku?`)) return;
    setRewards((prev) => prev.filter((r) => r.id !== reward.id));
    const { error } = await supabase.from('rewards').delete().eq('id', reward.id);
    if (error) setMessage('Nie udało się usunąć nagrody. Odśwież stronę i spróbuj jeszcze raz.');
  };

  const buy = async (reward) => {
    const price = Number(reward.price_silver || 0);
    if (buyingId || coinTotal === null || coinTotal < price) return;
    if (!confirm(`Kupić „${reward.name}” za ${price} srebrnych monet?`)) return;
    setBuyingId(reward.id);
    const ok = await spendCoins(reward);
    setBuyingId(null);
    setMessage(ok ? '' : 'Nie udało się kupić nagrody. Sprawdź połączenie i spróbuj jeszcze raz.');
  };

  const priceLabel = (reward) => {
    const price = Number(reward.price_silver || 0);
    return price >= 100 && price % 100 === 0
      ? { type: 'gold', amount: price / 100 }
      : { type: 'silver', amount: price };
  };

  return (
    <main className="shop-page">
      <div className="page-head">
        <h1 className="page-title">Sklepik nagród</h1>
        <button className="primary-btn" onClick={() => (showForm ? setShowForm(false) : openAdd())}>
          {showForm ? 'Zamknij' : '+ Nowa nagroda'}
        </button>
      </div>

      <div className="shop-balance">
        <span>Twoje saldo:</span>
        <CoinIcon type="gold" size={30} />
        <strong>{goldCoins === null ? '…' : goldCoins}</strong>
        <CoinIcon type="silver" size={30} />
        <strong>{silverCoins === null ? '…' : silverCoins}</strong>
        <span className="shop-balance-hint">100 srebrnych = 1 złota</span>
      </div>

      {showForm && (
        <form className="form-card" onSubmit={addReward}>
          <input placeholder="Nazwa nagrody *" value={form.name} required maxLength={80}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Krótki opis (opcjonalnie)" value={form.description} maxLength={160}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="shop-price-row">
            <label className="field-label">
              Cena
              <input type="number" min="1" step="1" inputMode="numeric" placeholder="np. 20"
                value={form.price} required
                onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </label>
            <div className="field-label">Waluta
              <div className="kind-picker shop-currency">
                <button type="button"
                  className={form.currency === 'silver' ? 'active' : ''}
                  onClick={() => setForm({ ...form, currency: 'silver' })}>
                  <CoinIcon type="silver" size={22} /> Srebrne
                </button>
                <button type="button"
                  className={form.currency === 'gold' ? 'active' : ''}
                  onClick={() => setForm({ ...form, currency: 'gold' })}>
                  <CoinIcon type="gold" size={22} /> Złote
                </button>
              </div>
            </div>
          </div>
          <div className="field-label">Ikona
            <div className="icon-picker">
              {REWARD_ICONS.map((icon) => (
                <button type="button" key={icon}
                  className={form.icon === icon ? 'active' : ''}
                  onClick={() => setForm({ ...form, icon })}>{icon}</button>
              ))}
            </div>
          </div>
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? 'Zapisuję…' : 'Dodaj nagrodę'}
          </button>
        </form>
      )}

      {message && <div className="daily-message">{message}</div>}

      {loading && rewards.length === 0 ? (
        <p className="muted">Ładowanie sklepiku…</p>
      ) : rewards.length === 0 ? (
        <div className="habits-empty">
          <h2>Sklepik jest jeszcze pusty!</h2>
          <p className="muted">Dodaj własną nagrodę albo wybierz przykład:</p>
          <div className="habit-examples">
            {REWARD_EXAMPLES.map((ex) => (
              <button key={ex.name} onClick={() => openAdd(ex)}>
                {ex.icon} {ex.name} — {ex.price} {ex.currency === 'gold' ? 'złota' : 'srebrnych'}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="shop-grid">
          {rewards.map((reward) => {
            const price = Number(reward.price_silver || 0);
            const label = priceLabel(reward);
            const affordable = coinTotal !== null && coinTotal >= price;
            return (
              <article key={reward.id} className={`shop-card${affordable ? '' : ' locked'}`}>
                <div className="shop-card-head">
                  <span className="shop-icon">{reward.icon || '🎁'}</span>
                  <button className="daily-delete" aria-label={`Usuń nagrodę: ${reward.name}`}
                    onClick={() => removeReward(reward)}>×</button>
                </div>
                <div className="shop-name">{reward.name}</div>
                {reward.description && <div className="shop-desc">{reward.description}</div>}
                <div className="shop-price">
                  <CoinIcon type={label.type} size={30} />
                  <strong>{label.amount}</strong>
                  <span>{label.type === 'gold' ? (label.amount === 1 ? 'złota moneta' : 'złotych monet') : 'srebrnych monet'}</span>
                </div>
                <button
                  className="primary-btn shop-buy"
                  disabled={!affordable || buyingId === reward.id}
                  onClick={() => buy(reward)}
                >
                  {buyingId === reward.id
                    ? 'Kupuję…'
                    : affordable
                      ? 'Kup nagrodę 🎁'
                      : `Brakuje ${price - (coinTotal || 0)} srebrnych`}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {purchases.length > 0 && (
        <section className="shop-history">
          <h2>Ostatnie zakupy</h2>
          <ul>
            {purchases.slice(0, 10).map((purchase, index) => (
              <li key={`${purchase.created_at}-${index}`}>
                <span>{purchase.label.replace(/^Nagroda /, '')}</span>
                <span className="shop-history-meta">
                  {purchase.created_at
                    ? new Date(purchase.created_at).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' })
                    : ''}
                  {' · '}{purchase.amount} srebrnych
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function Goals({ goals, loading, reload, setGoals, awardCoins, revokeCoins }) {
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
    const { error } = await supabase.from('goals').update({ saved }).eq('id', goal.id);
    if (error) return;
    const coin = {
      amount: 5,
      source: 'goals',
      source_key: `goal:${goal.id}`,
      label: `Cel finansowy „${goal.title}”`,
      day: todayStr(),
    };
    if (Number(goal.target) > 0 && saved >= Number(goal.target)) {
      await awardCoins([coin]);
    } else if (Number(goal.saved || 0) >= Number(goal.target)) {
      await revokeCoins(coin);
    }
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
