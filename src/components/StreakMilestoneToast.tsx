import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { Flame, X, Sparkles } from 'lucide-react';
import { HabitIcon } from './HabitIcon';

export function StreakMilestoneToast() {
  const activeToast = useStore(s => s.activeStreakToast);
  const setActiveToast = useStore(s => s.setActiveStreakToast);

  // Auto-dismiss the toast after 4.5 seconds
  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        setActiveToast(null);
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [activeToast, setActiveToast]);

  return (
    <AnimatePresence>
      {activeToast && (
        <motion.div
          key={activeToast.id}
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25 }}
          className="fixed bottom-24 md:bottom-8 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 max-w-sm bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-[0_12px_40px_rgba(255,255,255,0.08)] p-4 flex items-center justify-between gap-4 z-50 select-none border-l-[3px] border-l-white"
        >
          {/* Milestone Information */}
          <div className="flex gap-3 items-center flex-1">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center relative shrink-0">
              <HabitIcon icon={activeToast.habitIcon || 'default'} className="w-5 h-5" />
              <motion.div 
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full flex items-center justify-center text-[6px] font-bold text-black border border-black"
              >
                ✓
              </motion.div>
            </div>
            
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-white animate-pulse" />
                <h4 className="text-[11px] font-mono font-bold uppercase tracking-widest text-white">
                  {activeToast.streak}-Day Milestone
                </h4>
              </div>
              <p className="text-xs text-white/60 leading-normal font-sans">
                Completed <span className="text-white font-extrabold">{activeToast.habitName}</span>!
              </p>
            </div>
          </div>

          {/* Dismiss Button */}
          <div className="flex items-center gap-1 shrink-0">
            <div className="text-[10px] font-mono text-white/30 uppercase tracking-widest pr-1 select-none flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-white/40" />
              CLUTCH
            </div>
            <button
              onClick={() => setActiveToast(null)}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all"
              title="Dismiss Notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
