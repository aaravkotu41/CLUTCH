import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { Lock, Check, ShieldAlert, Sparkles, AlertCircle } from 'lucide-react';

export function FocusLockOverlay() {
  const focusLockTask = useStore(s => s.focusLockTask);
  const setFocusLockTask = useStore(s => s.setFocusLockTask);
  const updateTask = useStore(s => s.updateTask);

  const [timeLeft, setTimeLeft] = useState(1500); // 25 mins by default
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (focusLockTask) {
      // Set timer to estimated task duration (capped at 60 mins) or default to 25 mins
      const duration = focusLockTask.estimatedEffortMinutes 
        ? focusLockTask.estimatedEffortMinutes * 60 
        : 1500;
      setTimeLeft(duration);
    }
  }, [focusLockTask]);

  useEffect(() => {
    if (!focusLockTask) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [focusLockTask]);

  if (!focusLockTask) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const handleComplete = () => {
    updateTask(focusLockTask.id, { status: 'DONE' });
    setFocusLockTask(null);
  };

  const handleBreakLock = () => {
    setFocusLockTask(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black z-50 flex flex-col justify-between p-6 select-none font-sans overflow-hidden"
        onClick={triggerShake}
      >
        {/* Ambient Pulsing Glow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.02),transparent_70%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.06] mix-blend-overlay pointer-events-none" />

        {/* Top Header */}
        <div className="flex justify-between items-center pt-8 max-w-md mx-auto w-full z-10">
          <div className="flex items-center gap-2 px-3 py-1 bg-red-950/30 border border-red-500/20 rounded-full text-red-500 text-[10px] font-mono font-bold uppercase tracking-wider">
            <Lock className="w-3 h-3" />
            FOCUS LOCKDOWN ACTIVE
          </div>
          <div className="text-[10px] font-mono text-white/40 tracking-widest uppercase">
            No Distractions
          </div>
        </div>

        {/* Shaking Body Container */}
        <motion.div 
          animate={shake ? { x: [-6, 6, -6, 6, -3, 3, 0] } : {}}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="flex-1 flex flex-col items-center justify-center text-center max-w-md mx-auto w-full z-10"
        >
          {/* Breathing Circle Visualizer */}
          <div className="relative w-48 h-48 mb-8 flex items-center justify-center">
            {/* Expanding outer wave */}
            <motion.div
              animate={{ scale: [1, 1.4, 1], opacity: [0.15, 0.05, 0.15] }}
              transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
              className="absolute inset-0 rounded-full bg-white/5 border border-white/10"
            />
            {/* Direct breathing ring */}
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
              className="absolute w-40 h-40 rounded-full border border-red-500/20 flex items-center justify-center"
            />
            {/* Core Countdown text */}
            <div className="w-32 h-32 rounded-full bg-zinc-950 border border-white/10 flex flex-col items-center justify-center shadow-2xl relative">
              <span className="text-3xl font-mono font-extrabold tracking-wider text-white select-all">
                {formatTime(timeLeft)}
              </span>
              <span className="text-[8px] font-mono tracking-widest text-white/30 uppercase mt-1">
                ticking
              </span>
            </div>
          </div>

          <div className="space-y-3 px-4">
            <span className="text-[10px] font-mono text-red-500 font-bold uppercase tracking-widest block">
              Current Focus
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white leading-tight">
              {focusLockTask.title}
            </h1>
            <p className="text-xs text-white/40 max-w-xs mx-auto leading-relaxed">
              Touch target blocked. App is locked down until this work session is completed.
            </p>
          </div>

          {shake && (
            <motion.div 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-red-500 font-mono text-[9px] uppercase tracking-widest mt-6 flex items-center gap-1.5 bg-red-950/20 border border-red-500/10 px-3 py-1 rounded-full"
            >
              <AlertCircle className="w-3 h-3" /> Stay focused on the task!
            </motion.div>
          )}
        </motion.div>

        {/* Bottom Actions */}
        <div className="space-y-4 pb-8 max-w-xs w-full mx-auto z-10" onClick={(e) => e.stopPropagation()}>
          <button 
            onClick={handleComplete}
            className="w-full py-4 bg-white hover:bg-white/95 text-black font-extrabold rounded-2xl transition-all flex items-center justify-center gap-2.5 active:scale-[0.98] shadow-lg shadow-white/5"
          >
            <Check className="w-5 h-5 stroke-[2.5]" />
            Complete Task
          </button>

          <button 
            onClick={handleBreakLock}
            className="w-full py-3.5 border border-white/5 hover:border-white/10 bg-white/[0.01] hover:bg-white/[0.03] text-white/40 hover:text-white/60 font-semibold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5"
          >
            Break Lockdown
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
