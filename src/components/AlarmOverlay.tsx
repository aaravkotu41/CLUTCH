import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { Bell, Play, Check, AlertTriangle, Moon, Volume2, VolumeX } from 'lucide-react';
import { PrimaryButton } from './PrimaryButton';
import ReactMarkdown from 'react-markdown';

let audioCtx: AudioContext | null = null;
let beepInterval: any = null;

function startAlarmAudio(snoozeCount: number) {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
    audioCtx = new AudioContextClass();
    
    // Escalating speed (shorter interval) and frequency based on snooze count
    // Base rate: 800ms, decreases by 120ms per snooze (down to 200ms)
    const rate = Math.max(200, 800 - (snoozeCount * 120)); 
    // Base frequency: 520Hz (urgent C5), increases by 80Hz per snooze (up to 1000Hz)
    const freq = Math.min(1000, 520 + (snoozeCount * 80));  
    
    beepInterval = setInterval(() => {
      if (!audioCtx || audioCtx.state === 'suspended') return;
      
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      // Distorted alarm synth when highly snoozed
      osc.type = snoozeCount > 2 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      
      // Volume increases with snoozeCount
      const volume = Math.min(0.6, 0.15 + (snoozeCount * 0.1));
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    }, rate);
  } catch (err) {
    console.warn('Failed to start alarm audio:', err);
  }
}

function stopAlarmAudio() {
  if (beepInterval) {
    clearInterval(beepInterval);
    beepInterval = null;
  }
  if (audioCtx) {
    try {
      audioCtx.close();
    } catch (e) {}
    audioCtx = null;
  }
}

export function AlarmOverlay() {
  const tasks = useStore(s => s.tasks);
  const updateTask = useStore(s => s.updateTask);
  const soundsEnabled = useStore(s => s.soundsEnabled);
  const dndMode = useStore(s => s.dndMode);
  const location = useLocation();
  const navigate = useNavigate();
  
  const [activeTask, setActiveTask] = useState<any>(null);
  const [muted, setMuted] = useState(false);
  const [isActiveOnDashboard, setIsActiveOnDashboard] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());

  // Track user activity for idle check (idle if no interaction in 30 seconds)
  useEffect(() => {
    const handleActivity = () => {
      setLastActivity(Date.now());
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('scroll', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, []);

  // Compute live active on dashboard status
  useEffect(() => {
    const checkActive = () => {
      const isFocused = document.hasFocus();
      const isVisible = document.visibilityState === 'visible';
      const isNotIdle = Date.now() - lastActivity < 30000; // 30s threshold
      const isOnDashboard = location.pathname.startsWith('/app') &&
                            location.pathname !== '/app/onboarding' &&
                            location.pathname !== '/app/demo';

      setIsActiveOnDashboard(isFocused && isVisible && isNotIdle && isOnDashboard);
    };

    checkActive();
    const interval = setInterval(checkActive, 1000);

    window.addEventListener('focus', checkActive);
    window.addEventListener('blur', checkActive);
    document.addEventListener('visibilitychange', checkActive);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkActive);
      window.removeEventListener('blur', checkActive);
      document.removeEventListener('visibilitychange', checkActive);
    };
  }, [lastActivity, location.pathname]);

  // Monitor tasks for due items
  useEffect(() => {
    const checkInterval = setInterval(() => {
      const isOnboarding = location.pathname === '/app/onboarding' || new URLSearchParams(location.search).get('replay') === 'true';
      const isLanding = location.pathname === '/';
      
      if (isOnboarding || isLanding) {
        if (activeTask) setActiveTask(null);
        return;
      }
      
      const now = new Date();
      // Find the first TODO task that is due (scheduledTime <= now)
      const due = tasks.find(t => {
        if (t.status !== 'TODO' || !t.scheduledTime) return false;
        return now >= new Date(t.scheduledTime);
      });

      if (due) {
        if (!activeTask || activeTask.id !== due.id || activeTask.scheduledTime !== due.scheduledTime) {
          setActiveTask(due);
        }
      } else {
        setActiveTask(null);
      }
    }, 1000);

    return () => clearInterval(checkInterval);
  }, [tasks, activeTask, location, dndMode]);

  // Audio & Vibration controls when activeTask triggers (only if NOT active on dashboard)
  useEffect(() => {
    if (activeTask && !isActiveOnDashboard) {
      setMuted(false);
      
      if (soundsEnabled && !dndMode) {
        startAlarmAudio(activeTask.snoozeCount || 0);
      }

      // Vibrate device periodically
      if ('vibrate' in navigator) {
        navigator.vibrate([300, 100, 300, 100, 500]);
        const vibInterval = setInterval(() => {
          navigator.vibrate([300, 100, 300, 100, 500]);
        }, 3000);
        return () => {
          clearInterval(vibInterval);
          stopAlarmAudio();
        };
      }
    } else {
      stopAlarmAudio();
    }

    return () => {
      stopAlarmAudio();
    };
  }, [activeTask, soundsEnabled, isActiveOnDashboard, dndMode]);

  // Handle Mute toggle during active alarm
  useEffect(() => {
    if (muted || dndMode) {
      stopAlarmAudio();
    } else if (activeTask && soundsEnabled && !isActiveOnDashboard) {
      stopAlarmAudio();
      startAlarmAudio(activeTask.snoozeCount || 0);
    }
  }, [muted, isActiveOnDashboard, dndMode]);

  const handleSnooze = () => {
    stopAlarmAudio();
    // Reschedule for 10 minutes in the future, increment snoozeCount
    const newTime = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    updateTask(activeTask.id, {
      scheduledTime: newTime,
      snoozeCount: (activeTask.snoozeCount || 0) + 1
    });
    setActiveTask(null);
  };

  const handleComplete = () => {
    stopAlarmAudio();
    updateTask(activeTask.id, { status: 'DONE' });
    setActiveTask(null);
  };

  if (!activeTask) return null;

  const isAggressive = activeTask.intensity === 'AGGRESSIVE';

  if (isActiveOnDashboard) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          onClick={() => {
            navigate(`/app/task/${activeTask.id}`);
          }}
          className="fixed top-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-neutral-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.5)] p-4 z-[9999] flex flex-col gap-3 cursor-pointer hover:border-white/20 transition-all select-none font-sans"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                <Bell className="w-4 h-4 text-red-500 animate-pulse" />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-mono text-red-500 font-bold uppercase tracking-widest leading-none mb-1">
                  ⏰ Time for alert
                </span>
                <h4 className="text-xs font-semibold text-white line-clamp-1">
                  {activeTask.title}
                </h4>
              </div>
            </div>
            <span className="text-[10px] font-bold text-white/50 bg-white/5 px-2 py-0.5 rounded-full uppercase tracking-wider text-[8px]">
              Open
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/5 pt-2" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={handleSnooze}
              className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Moon className="w-3 h-3 text-red-400" />
              Snooze
            </button>
            <button
              onClick={handleComplete}
              className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-black bg-white hover:bg-white/90 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              Done
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black z-50 flex flex-col justify-between p-6 overflow-y-auto">
        {/* Top Header */}
        <div className="flex justify-between items-center pt-8">
          <div className="flex items-center gap-2 px-3 py-1 bg-red-950/40 border border-red-500/20 rounded-full text-red-500 text-xs font-mono font-bold uppercase tracking-wider animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5" />
            {isAggressive ? 'Level 2 // Active Escalation' : 'Task Alert Due'}
          </div>
          
          <button 
            onClick={() => setMuted(!muted)}
            className="p-3 bg-white/5 border border-white/10 rounded-full hover:bg-white/10 text-white/80 transition-colors"
          >
            {muted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-white" />}
          </button>
        </div>

        {/* Center Calling UI */}
        <div 
          className="flex-1 flex flex-col items-center justify-center text-center my-8 cursor-pointer"
          onClick={() => navigate(`/app/task/${activeTask.id}`)}
        >
          {/* Pulsing Outer Rings */}
          <div className="relative w-28 h-28 mb-8 flex items-center justify-center">
            <div className="absolute inset-0 bg-red-500/10 rounded-full animate-ping" style={{ animationDuration: isAggressive ? '1s' : '2s' }} />
            <div className="absolute -inset-4 bg-red-500/5 rounded-full animate-pulse" />
            <div className="w-20 h-20 bg-red-500/20 border border-red-500/30 rounded-full flex items-center justify-center relative">
              <Bell className="w-10 h-10 text-red-500 animate-bounce" />
            </div>
          </div>

          <span className="text-xs font-mono text-red-500 font-bold uppercase tracking-widest pl-1 mb-2 block">
            {activeTask.category} • Snoozed {activeTask.snoozeCount || 0}x
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-white mb-4 max-w-md leading-tight">
            {activeTask.title}
          </h1>
          
          {activeTask.prepStatus === 'READY' && activeTask.whatClutchDid && (
            <div className="text-sm font-medium text-white/70 max-w-xs mt-1 border border-white/5 rounded-full py-1.5 px-4 bg-white/[0.02] backdrop-blur-sm">
              ✨ Clutch: {activeTask.whatClutchDid}
            </div>
          )}
        </div>

        {/* Prep details / Artifact Panel */}
        {activeTask.prepStatus === 'READY' && activeTask.preppedArtifact && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-5 bg-white/[0.02] border border-white/5 rounded-2xl max-w-md mx-auto text-left max-h-[180px] overflow-y-auto"
          >
            <div className="text-[10px] font-mono font-bold text-white/40 uppercase tracking-widest mb-2">Clutch Prep Briefing</div>
            <div className="prose prose-invert prose-xs text-white/80 leading-relaxed font-sans">
              <ReactMarkdown>{activeTask.preppedArtifact}</ReactMarkdown>
            </div>
          </motion.div>
        )}

        {/* Bottom Actions (Escalation / Zero-Compromise Call Layout) */}
        <div className="space-y-4 pb-8 max-w-sm w-full mx-auto">
          <PrimaryButton onClick={handleComplete} className="bg-white hover:bg-white/90 text-black font-bold text-base py-4 rounded-2xl flex items-center justify-center gap-3">
            <Check className="w-5 h-5 shrink-0" />
            {activeTask.oneTapActionLabel || 'Complete Action'}
          </PrimaryButton>

          <button 
            onClick={handleSnooze}
            className="w-full py-4 border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold rounded-2xl transition-all flex items-center justify-center gap-2"
          >
            <Moon className="w-4 h-4 text-red-400" />
            Snooze 10 Minutes
          </button>
        </div>
      </div>
    </AnimatePresence>
  );
}
