import { useEffect, useState } from 'react';
import { TodayView } from './views/TodayView';
import { HabitsView } from './views/HabitsView';
import { SleepView } from './views/SleepView';
import { FinanceView } from './views/FinanceView';
import { RoutineView } from './views/RoutineView';
import { SettingsView } from './views/SettingsView';
import { useToday } from './hooks';
import { ListChecks, Moon, Settings, Sun, SquareCheck, Wallet } from 'lucide-react';

const TABS = [
  { id: 'hoy', label: 'Hoy', Icon: Sun },
  { id: 'habitos', label: 'Hábitos', Icon: SquareCheck },
  { id: 'sueno', label: 'Sueño', Icon: Moon },
  { id: 'finanzas', label: 'Dinero', Icon: Wallet },
  { id: 'rutina', label: 'Rutina', Icon: ListChecks },
  { id: 'ajustes', label: 'Ajustes', Icon: Settings },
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
            <t.Icon size={22} strokeWidth={1.75} aria-hidden="true" />
            <small>{t.label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
