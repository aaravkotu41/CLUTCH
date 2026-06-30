import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import TaskCard from '../components/TaskCard';
import { CalendarPlus, Check, Flame } from 'lucide-react';
import { googleSignIn } from '../lib/auth';
import { HabitIcon } from '../components/HabitIcon';

export default function TodayView() {
  const tasks = useStore((s) => s.tasks);
  const habits = useStore((s) => s.habits);
  const isConnected = useStore((s) => s.isCalendarConnected);
  
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Filter out DONE tasks, and sort by priority.
  const activeTasks = tasks.filter(t => t.status !== 'DONE');
  const sortedTasks = [...activeTasks].sort((a, b) => {
    if (a.status === 'IN_PROGRESS' && b.status !== 'IN_PROGRESS') return -1;
    if (b.status === 'IN_PROGRESS' && a.status !== 'IN_PROGRESS') return 1;
    const pWeight = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    return (pWeight[b.priorityLevel as keyof typeof pWeight] || 0) - (pWeight[a.priorityLevel as keyof typeof pWeight] || 0);
  });

  const handleConnect = async () => {
    try {
      await googleSignIn();
    } catch (e: any) {
      if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') {
        console.error(e);
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ type: 'spring', stiffness: 350, damping: 30 }}
      className="p-4 pt-12 pb-24 max-w-4xl mx-auto w-full animate-fade-in"
    >
      <header className="mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Today</h1>
          <p className="text-[--color-muted] mt-1 text-sm font-medium">
            {sortedTasks.length} {sortedTasks.length === 1 ? 'task' : 'tasks'} needing your attention
          </p>
        </div>
      </header>

      {/* Today's Habits strip */}
      {habits.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xs font-mono font-bold text-white/30 uppercase tracking-widest mb-3">
            Today's Habits
          </h2>
          <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none scroll-smooth">
            {habits.map((habit) => {
              const isDoneToday = !!habit.history[todayStr];
              return (
                <motion.button
                  key={habit.id}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    useStore.getState().toggleHabitToday(habit.id, todayStr);
                  }}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shrink-0 transition-all ${
                    isDoneToday
                      ? 'bg-white text-black border-white shadow-[0_0_12px_rgba(255,255,255,0.35)] font-extrabold'
                      : 'bg-[#0D0D0D] border-white/5 text-white/70 hover:border-white/10'
                  }`}
                >
                  <HabitIcon icon={habit.icon} className={`w-4 h-4 ${isDoneToday ? 'text-black' : 'text-white'}`} />
                  <div className="text-left">
                    <span className="text-xs font-extrabold block truncate max-w-[120px] leading-tight">
                      {habit.name}
                    </span>
                    <span className={`text-[9px] font-mono block leading-none mt-1 ${isDoneToday ? 'text-black/55 font-bold' : 'text-white/40'} flex items-center gap-0.5`}>
                      <Flame className={`w-2.5 h-2.5 ${isDoneToday ? 'text-black' : 'text-white'}`} /> {habit.streak} streak
                    </span>
                  </div>
                  {isDoneToday && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-4 h-4 rounded-full bg-black text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="w-2.5 h-2.5 stroke-[4]" />
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {!isConnected && (
        <motion.div layout className="mb-6 bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center shrink-0">
               <CalendarPlus className="w-5 h-5 text-white/80" />
             </div>
             <div>
               <h3 className="font-semibold text-sm">Sync with Calendar</h3>
               <p className="text-xs text-[--color-muted]">Schedule tasks around busy time</p>
             </div>
          </div>
          <motion.button 
             whileTap={{ scale: 0.9 }}
             onClick={handleConnect}
             className="px-4 py-2 bg-white text-black text-xs font-bold rounded-full transition-transform whitespace-nowrap"
          >
            Connect
          </motion.button>
        </motion.div>
      )}
      
      {sortedTasks.length > 0 ? (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence mode="popLayout">
            {sortedTasks.map((task, i) => (
              <TaskCard key={task.id} task={task} index={i} />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
            <span className="text-2xl">✨</span>
          </div>
          <h3 className="text-lg font-semibold text-white/90">All caught up</h3>
          <p className="text-sm text-[--color-muted] mt-2 max-w-[200px]">
            Enjoy your free time or add a new task to get prepped.
          </p>
        </div>
      )}
    </motion.div>
  );
}
