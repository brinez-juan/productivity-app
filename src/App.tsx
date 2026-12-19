import { useEffect, useState } from 'react';
import { TodayView } from './views/TodayView';
import { HabitsView } from './views/HabitsView';
import { SleepView } from './views/SleepView';
import { FinanceView } from './views/FinanceView';
import { RoutineView } from './views/RoutineView';
import { SettingsView } from './views/SettingsView';
import { useToday } from './hooks';

const TABS = [
  { id: 'hoy', label: 'Hoy', icon: '☀️' },
  { id: 'habitos', label: 'Hábitos', icon: '✅' },
  { id: 'sueno', label: 'Sueño', icon: '🌙' },
  { id: 'finanzas', label: 'Dinero', icon: '💸' },
  { id: 'rutina', label: 'Rutina', icon: '📋' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙️' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const readHash = (): TabId => {
  const id = window.location.hash.replace('#', '');
  return (TABS.find((t) => t.id === id)?.id ?? 'hoy') as TabId;
};

export default function App() {
  const [tab, setTab] = useState<TabId>(readHash);
  const today = useToday();

  useEffect(() => {
    const onHash = () => setTab(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    window.location.hash = id;
    setTab(id);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <main className="content">
        {tab === 'hoy' && <TodayView today={today} onNavigate={(id) => go(id as TabId)} />}
        {tab === 'habitos' && <HabitsView today={today} />}
        {tab === 'sueno' && <SleepView today={today} />}
        {tab === 'finanzas' && <FinanceView today={today} />}
        {tab === 'rutina' && <RoutineView today={today} />}
        {tab === 'ajustes' && <SettingsView />}
      </main>
      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
            <span aria-hidden="true">{t.icon}</span>
            <small>{t.label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
