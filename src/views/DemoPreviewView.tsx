import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useStore } from '../store';
import { 
  ArrowLeft, Laptop, Smartphone, Info, Sparkles, 
  RotateCcw, Play, Phone, Flame, AlertTriangle, Lock, RefreshCw,
  BellRing, ListTodo, CalendarPlus, Mic, Trash2
} from 'lucide-react';
import { requestNotificationPermission, sendLocalNotification } from '../lib/notifications';

function NotificationTester() {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isSecure, setIsSecure] = useState(false);
  const [swStatus, setSwStatus] = useState<string>('Checking...');
  const [channel, setChannel] = useState<'notification' | 'ringing' | 'all'>('all');
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    const secure = typeof window !== 'undefined' && window.isSecureContext;
    setIsSecure(secure);

    let currentPerm: NotificationPermission | 'unsupported' = 'default';
    if ('Notification' in window) {
      currentPerm = Notification.permission;
      setPermission(currentPerm);
    } else {
      currentPerm = 'unsupported';
      setPermission('unsupported');
    }

    console.log(`[NotificationTester Mount] Permission: ${currentPerm}, Secure Context: ${secure}`);

    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(reg => {
          const isRegistered = !!reg;
          setSwStatus(isRegistered ? 'Registered' : 'Not Registered');
          console.log(`[NotificationTester Mount] Service Worker Status: ${isRegistered ? 'Registered' : 'Not Registered'} (Scope: ${reg?.scope || 'none'})`);
        }).catch(err => {
          setSwStatus('Error');
          console.error('[NotificationTester Mount] Service Worker Check Error:', err);
        });
      } else {
        setSwStatus('Unsupported');
        console.log('[NotificationTester Mount] Service Worker not supported in this browser.');
      }
    } catch (e) {
      setSwStatus('Blocked');
      console.warn('[NotificationTester Mount] Service Worker check failed or blocked:', e);
    }
  }, []);

  const playTestTone = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const audioCtx = new AudioContextClass();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 1.5);
    } catch (err) {
      console.warn('Failed to play test tone:', err);
    }
  };

  const fireTest = () => {
    console.log('[Tester] Firing test notification. Selected channel:', channel);

    if (channel === 'ringing' || channel === 'all') {
      playTestTone();
      if ('vibrate' in navigator) {
        navigator.vibrate([200, 100, 200]);
      }
    }

    if (channel === 'notification' || channel === 'all') {
      sendLocalNotification('Test Notification from Clutch', {
        body: 'Clicking this focuses or opens Clutch!',
        icon: '/icon-192.jpg',
        requireInteraction: true,
        tag: 'test-notification',
        data: { taskId: 'demo-1' }
      });
    }

    // Flash tab title
    const originalTitle = document.title;
    document.title = 'TEST ALERT';
    setTimeout(() => { document.title = originalTitle; }, 2000);

    setStatus('✓ Test notification fired');
    setTimeout(() => setStatus(''), 4000);
  };

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setStatus('Notification API not supported in this browser.');
      return;
    }

    const currentPerm = Notification.permission;
    console.log(`[Tester Action] Enable notifications clicked. Current state: ${currentPerm}, Secure context: ${window.isSecureContext}`);

    if (currentPerm === 'granted') {
      setStatus('Firing test notification...');
      fireTest();
    } else if (currentPerm === 'default') {
      setStatus('Requesting permission...');
      try {
        const granted = await requestNotificationPermission();
        const afterPerm = Notification.permission;
        setPermission(afterPerm);
        
        // Check if service worker status is registered now
        try {
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            setSwStatus(reg ? 'Registered' : 'Not Registered');
          }
        } catch (e) {
          console.warn('Service Worker check blocked in DemoPreviewView requestPermission:', e);
        }

        if (granted) {
          setStatus('Permission granted! Firing test...');
          fireTest();
        } else {
          setStatus('Notifications not enabled yet — tap to try again.');
        }
      } catch (err) {
        console.error('[Tester Action] Error requesting permission:', err);
        setStatus('Error requesting permission.');
      }
    } else if (currentPerm === 'denied') {
      setStatus('Blocked by browser. Follow instructions below.');
    }
  };

  return (
    <div className="bg-[#141414]/50 border border-[#2A2A2A] rounded-2xl p-5 mb-6 space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <BellRing className="w-5 h-5 text-white" />
        <h3 className="font-bold text-white">Test Notifications</h3>
      </div>
      
      {/* Live Permission state & Environment details */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-4 bg-black/40 border border-[#222] rounded-xl font-mono text-[10px] text-white/80">
        <div className="flex flex-col gap-0.5">
          <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Secure Context (HTTPS)</span>
          <span className={isSecure ? 'text-white font-bold' : 'text-white/50 font-bold'}>
            {isSecure ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Service Worker</span>
          <span className={swStatus === 'Registered' ? 'text-white font-bold' : 'text-white/50 font-bold'}>
            {swStatus}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Live Permission State</span>
          <span className={
            permission === 'granted' 
              ? 'text-white font-extrabold uppercase' 
              : permission === 'denied' 
              ? 'text-white/50 font-extrabold uppercase animate-pulse' 
              : 'text-white/70 font-extrabold uppercase'
          }>
            {permission}
          </span>
        </div>
      </div>

      {/* Unblock explainer for denied state */}
      {permission === 'denied' && (
        <div className="bg-[#141414] border border-[#2A2A2A] rounded-xl p-4 text-xs text-[--color-muted] leading-relaxed space-y-2">
          <div className="font-bold flex items-center gap-1.5 text-white uppercase tracking-wider text-[10px]">
            <AlertTriangle className="w-4 h-4" />
            Notifications are blocked
          </div>
          <p>
            Notifications are blocked. To enable: click the Lock icon in your browser's address bar → Site settings → Notifications → Allow, then reload.
          </p>
        </div>
      )}

      {status && (
        <div className="text-xs bg-white/5 border border-white/10 rounded-lg p-2 text-center text-white/90">
          {status}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <select 
          value={channel} 
          onChange={(e: any) => setChannel(e.target.value)}
          className="bg-black border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/30"
        >
          <option value="all">All channels</option>
          <option value="notification">Notification only</option>
          <option value="ringing">Full ringing call</option>
        </select>
        
        <button 
          onClick={handleEnableNotifications}
          className="flex-1 bg-white hover:bg-white/90 text-black font-bold py-2 px-4 rounded-lg transition-all duration-200 text-sm active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
        >
          {permission === 'granted' ? 'Send Test Notification' : 'Enable Notifications'}
        </button>
      </div>
    </div>
  );
}

export default function DemoPreviewView() {
  const navigate = useNavigate();
  const store = useStore();
  const iframeUrl = window.location.origin + '/app';

  const demoItems = [
    {
      label: "Replay Onboarding",
      desc: "Relaunches the multi-step onboarding sequence without wiping any existing task data.",
      icon: RotateCcw,
      action: () => navigate('/app/onboarding?replay=true')
    },
    {
      label: "Device Preview",
      desc: "Opens the side-by-side dual-viewport responsive preview layout (Desktop + Mobile).",
      icon: Laptop,
      action: () => {
        // Toggle or stay on preview on large screen
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    {
      label: "Play Full Demo",
      desc: "Triggers a guided, interactive wizard showing off capture, schedule, and escalation.",
      icon: Play,
      action: () => {
        store.setDemoWalkthroughStep(0);
      }
    },
    {
      label: "Fill random tasks (no AI)",
      desc: "Instantly adds varied, pre-written tasks with ready prep artifacts.",
      icon: ListTodo,
      action: () => {
        store.fillRandomDemoTasks();
      }
    },
    {
      label: "Fill day planner (premade)",
      desc: "Instantly shows a beautiful, pre-scheduled timeline with NO api calls.",
      icon: CalendarPlus,
      action: () => {
        store.fillPremadeDayPlanner();
      }
    },
    {
      label: "Call me now",
      desc: "Instantly fire a full-screen, ring-tone calling alarm to test attention hijacking.",
      icon: Phone,
      action: () => {
        store.seedDemoData();
        setTimeout(() => {
          store.updateTask('demo-1', { scheduledTime: new Date().toISOString(), status: 'TODO' });
        }, 100);
      }
    },
    {
      label: "Run escalation",
      desc: "Triggers a rapid 12-second escalation loop, moving from gentle sound to heavy distorted alarm.",
      icon: Flame,
      action: () => {
        store.seedDemoData();
        setTimeout(() => {
          store.updateTask('demo-1', { scheduledTime: new Date().toISOString(), status: 'TODO', snoozeCount: 0 });
          let count = 0;
          const escInterval = setInterval(() => {
            count++;
            if (count > 3) {
              clearInterval(escInterval);
            } else {
              store.updateTask('demo-1', { snoozeCount: count, intensity: 'AGGRESSIVE' });
            }
          }, 3000);
        }, 100);
      }
    },
    {
      label: "Simulate snoozes",
      desc: "Jumps the alert to snoozeCount 3, triggering the loudest sawtooth alarm configuration.",
      icon: AlertTriangle,
      action: () => {
        store.seedDemoData();
        setTimeout(() => {
          store.updateTask('demo-1', { scheduledTime: new Date().toISOString(), status: 'TODO', snoozeCount: 3, intensity: 'AGGRESSIVE' });
        }, 100);
      }
    },
    {
      label: "Focus Lock demo",
      desc: "Locks down the app viewport into full-screen focus lockdown with a breathing circle.",
      icon: Lock,
      action: () => {
        const interviewTask = store.tasks.find((t: any) => t.id === 'demo-2') || store.tasks[0];
        if (interviewTask) {
          store.setFocusLockTask(interviewTask);
        } else {
          store.seedDemoData();
          setTimeout(() => {
            const t = store.tasks.find((t: any) => t.id === 'demo-2') || store.tasks[0];
            if (t) store.setFocusLockTask(t);
          }, 100);
        }
      }
    },
    {
      label: "Demo capture",
      desc: "Opens the messy natural language Quick Capture drawer to parse complex prompts.",
      icon: Sparkles,
      action: () => {
        store.setDemoCaptureOpen(true);
      }
    },
    {
      label: "Regenerate all prep",
      desc: "Re-triggers Gemini AI background analysis for all loaded mock tasks.",
      icon: RefreshCw,
      action: async () => {
        const demoTasks = store.tasks.filter((t: any) => t.id.startsWith('demo-'));
        for (const task of demoTasks) {
          store.updateTask(task.id, { prepStatus: 'PREPPING' });
        }
        
        if (store.conservativeMode) {
          try {
            const res = await fetch('/api/prep-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tasks: demoTasks,
                allTasks: store.tasks,
                commitments: store.commitments,
                currentTime: new Date().toISOString()
              })
            });
            const data = await res.json();
            if (data.results) {
              for (const result of data.results) {
                store.updateTask(result.taskId, {
                  prepStatus: 'READY',
                  preppedArtifact: result.preppedArtifact,
                  preppedSections: result.preppedSections,
                  whatClutchDid: result.whatClutchDid,
                  oneTapActionLabel: result.oneTapActionLabel
                });
              }
            }
          } catch (e) {
            console.error("Batch prep failed:", e);
            for (const task of demoTasks) {
              store.updateTask(task.id, { prepStatus: 'FAILED' });
            }
          }
        } else {
          for (const task of demoTasks) {
            try {
              const res = await fetch('/api/prep', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  task,
                  allTasks: store.tasks,
                  commitments: store.commitments,
                  currentTime: new Date().toISOString()
                })
              });
              const data = await res.json();
              if (data.result) {
                store.updateTask(task.id, {
                  prepStatus: 'READY',
                  preppedArtifact: data.result.preppedArtifact,
                  preppedSections: data.result.preppedSections,
                  whatClutchDid: data.result.whatClutchDid,
                  oneTapActionLabel: data.result.oneTapActionLabel
                });
              } else {
                store.updateTask(task.id, { prepStatus: 'FAILED' });
              }
            } catch (e) {
              console.error("Prep failed for task:", task.id, e);
              store.updateTask(task.id, { prepStatus: 'FAILED' });
            }
          }
        }
      }
    },
    {
      label: "Reset demo data",
      desc: "Wipes and restarts mock task records with freshly calculated deadlines, leaving your tasks safe.",
      icon: RotateCcw,
      action: () => {
        store.resetDemoData();
      }
    },
    {
      label: "Clear all tasks",
      desc: "Instantly wipes all current task records across the local store database, giving you a completely clean slate.",
      icon: Trash2,
      action: () => {
        store.clearAllTasks();
      }
    },
    {
      label: "Voice assistant",
      desc: "Opens the premium full-screen hands-free voice assistant overlay. Supports simulating verbal commands and toggling vocal response synthesis.",
      icon: Mic,
      action: () => {
        store.setVoiceAssistantOpen(true);
      }
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="p-6 pt-12 pb-24 max-w-7xl mx-auto w-full bg-black min-h-screen text-white select-none"
    >
      <header className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate('/app/settings')}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-white animate-pulse" />
            Demo Showcase
          </h1>
          <p className="text-[--color-muted] text-sm mt-1">
            Test and showcase Clutch’s attention-hijacking productivity workflows instantly.
          </p>
        </div>
      </header>

      <NotificationTester />

      {/* MOBILE DEMO HUB (Visible on Medium and Smaller Viewports) */}
      <div className="block xl:hidden space-y-6">
        <div className="bg-[#141414] border border-[#2A2A2A] rounded-2xl p-5 flex items-start gap-3 text-xs text-[--color-muted] leading-relaxed">
          <Info className="w-4 h-4 text-white shrink-0 mt-0.5" />
          <span>
            You are viewing the mobile **Demo Hub**. Tap any of the triggers below to interactively test Clutch's full-screen takeover overlays, alarms, and natural language capturing pipelines.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {demoItems.map((item, idx) => (
            <button
              key={idx}
              onClick={item.action}
              className="text-left bg-[#141414]/50 border border-[#2A2A2A] hover:bg-[#141414] hover:border-white/20 rounded-2xl p-5 flex gap-4 transition-all duration-200 active:scale-[0.99] group"
            >
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white shrink-0 group-hover:bg-white/10 group-hover:border-white/30 transition-all">
                <item.icon className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-bold text-white transition-colors">{item.label}</h4>
                <p className="text-[11px] text-[--color-muted] leading-relaxed line-clamp-2">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* LAPTOP / TABLET DUAL FRAME LAYOUT (Visible only on Extra Large Viewports) */}
      <div className="hidden xl:flex flex-col gap-8">
        <div className="bg-[#141414] border border-[#2A2A2A] rounded-2xl p-4 flex items-center gap-3 text-xs text-[--color-muted] max-w-3xl">
          <Info className="w-4 h-4 text-white shrink-0" />
          <span>
            Both frames below are fully live and interactive. They run on the same shared local store, meaning any tasks you create, snooze, or modify in one frame will immediately sync and update across both views in real-time.
          </span>
        </div>

        <div className="flex gap-12 items-start justify-center">
          {/* LAPTOP / TABLET FRAME */}
          <div className="flex-1 w-full max-w-[800px] flex flex-col gap-3">
            <div className="flex items-center justify-between px-2">
              <span className="flex items-center gap-2 text-xs font-mono font-medium text-[--color-muted]">
                <Laptop className="w-4 h-4 text-white" />
                DESKTOP / LAPTOP INTERFACE (WIDESCREEN SIDEBAR)
              </span>
              <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Width: 800px</span>
            </div>

            {/* Laptop Frame Mockup */}
            <div className="bg-[#141414] border border-[#2A2A2A] rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] w-full">
              {/* Top Bar / Title bar */}
              <div className="bg-[#0a0a0a] border-b border-[#2A2A2A] h-10 flex items-center px-4 justify-between select-none">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-white/10" />
                  <div className="w-3 h-3 rounded-full bg-white/10" />
                  <div className="w-3 h-3 rounded-full bg-white/10" />
                </div>
                <div className="bg-black border border-white/5 rounded px-8 py-1 text-[10px] font-mono text-white/40 tracking-tight min-w-[280px] text-center truncate">
                  clutch.app/today
                </div>
                <div className="w-12" />
              </div>
              {/* Frame Viewport */}
              <div className="h-[550px] bg-black">
                <iframe
                  id="laptop-iframe"
                  src={iframeUrl}
                  className="w-full h-full border-none"
                  referrerPolicy="no-referrer"
                  title="Clutch Desktop Frame"
                />
              </div>
            </div>
          </div>

          {/* MOBILE FRAME */}
          <div className="w-full max-w-[340px] shrink-0 flex flex-col gap-3 mx-auto">
            <div className="flex items-center justify-between px-2">
              <span className="flex items-center gap-2 text-xs font-mono font-medium text-[--color-muted]">
                <Smartphone className="w-4 h-4 text-white" />
                MOBILE INTERFACE (BOTTOM BAR)
              </span>
              <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Width: 340px</span>
            </div>

            {/* Smartphone Shell Mockup */}
            <div className="relative bg-[#141414] border-4 border-[#2A2A2A] rounded-[48px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] w-[340px] h-[650px] flex flex-col">
              {/* Notch / Dynamic Island */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-5 bg-black rounded-full z-50 flex items-center justify-end px-3">
                <div className="w-2 h-2 rounded-full bg-zinc-900 border border-zinc-800" />
              </div>
              
              {/* Mock Mobile Status Bar */}
              <div className="bg-black h-10 flex items-end justify-between px-6 pb-1 text-[9px] font-bold font-mono text-white select-none z-40">
                <span>9:41</span>
                <div className="flex gap-1.5 items-center">
                  <span>LTE</span>
                  <div className="w-3.5 h-2 border border-white/20 rounded-2xs p-0.5">
                    <div className="w-full h-full bg-white rounded-3xs" />
                  </div>
                </div>
              </div>

              {/* Frame Viewport */}
              <div className="flex-1 bg-black relative">
                <iframe
                  id="mobile-iframe"
                  src={iframeUrl}
                  className="w-full h-full border-none"
                  referrerPolicy="no-referrer"
                  title="Clutch Mobile Frame"
                />
              </div>

              {/* Home indicator bar */}
              <div className="bg-black h-5 flex items-center justify-center z-40">
                <div className="w-24 h-1 bg-white/40 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
