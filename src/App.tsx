import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Home, Calendar, Plus, ListTodo, CalendarPlus, Settings as SettingsIcon, Laptop, Sparkles, ChevronLeft, ChevronRight, List, RotateCcw, Play, Phone, Flame, AlertTriangle, Lock, RefreshCw, Search, Target, Mic, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { useStore } from './store';
import { initAuth } from './lib/auth';
import LandingView from './views/LandingView';
import OnboardingView from './views/OnboardingView';
import GoalsHabitsView from './views/GoalsHabitsView';
import TodayView from './views/TodayView';
import PlanView from './views/PlanView';
import CalendarView from './views/CalendarView';
import UpcomingView from './views/UpcomingView';
import SettingsView from './views/SettingsView';
import TaskDetailView from './views/TaskDetailView';
import TaskEditorView from './views/TaskEditorView';
import DemoPreviewView from './views/DemoPreviewView';
import { Navigate } from 'react-router-dom';
import { registerServiceWorker, syncTasksWithServiceWorker } from './lib/notifications';
import { AlarmOverlay } from './components/AlarmOverlay';
import { FocusLockOverlay } from './components/FocusLockOverlay';
import { DemoCaptureDrawer } from './components/DemoCaptureDrawer';
import { VoiceAssistantOverlay } from './components/VoiceAssistantOverlay';
import { DemoWalkthroughToast } from './components/DemoWalkthroughToast';
import { TaskSearchPalette } from './components/TaskSearchPalette';
import { StreakMilestoneToast } from './components/StreakMilestoneToast';

function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const navItems = [
    { id: '/app', icon: Home, label: 'Today' },
    { id: '/app/plan', icon: Sparkles, label: 'Plan' },
    { id: 'add', icon: Plus, label: 'Add', special: true },
    { id: '/app/goals', icon: Target, label: 'Goals' },
    { id: '/app/calendar', icon: Calendar, label: 'Calendar' }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 h-[88px] bg-black/80 backdrop-blur-xl border-t border-[--color-border] flex items-center justify-around px-2 pb-6 pt-2 z-40 md:hidden animate-fade-in">
      <AnimatePresence>
      {navItems.map((item) => {
        const isActive = path === item.id;
        
        if (item.special) {
          return (
            <motion.button
              key={item.id}
              onClick={() => navigate('/app/add')}
              whileTap={{ scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className="relative -top-4 flex items-center justify-center w-14 h-14 bg-white text-black rounded-full shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:scale-105"
            >
              <Plus className="w-7 h-7" />
            </motion.button>
          );
        }

        return (
          <motion.button
            key={item.id}
            onClick={() => navigate(item.id)}
            whileTap={{ scale: 0.9 }}
            className={cn(
              "flex flex-col items-center justify-center w-16 h-12 gap-1 relative text-[--color-muted] transition-colors",
              isActive && "text-white"
            )}
          >
            <motion.div
              animate={{ y: isActive ? -4 : 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            >
              <item.icon className="w-6 h-6" strokeWidth={isActive ? 2.5 : 2} />
            </motion.div>
            <span className="text-[10px] font-medium">{item.label}</span>
            {isActive && (
              <motion.div
                layoutId="active-nav"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="absolute -top-2 w-1 h-1 rounded-full bg-white"
              />
            )}
          </motion.button>
        );
      })}
      </AnimatePresence>
    </div>
  );
}

function SidebarNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const store = useStore();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    } catch (e) {
      console.warn('localStorage is blocked or unavailable:', e);
      return false;
    }
  });

  const toggleCollapse = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    try {
      localStorage.setItem('sidebar-collapsed', String(nextState));
    } catch (e) {
      console.warn('localStorage is blocked or unavailable:', e);
    }
  };

  const navItems = [
    { id: '/app', icon: Home, label: 'Today' },
    { id: '/app/plan', icon: Sparkles, label: 'Plan' },
    { id: '/app/goals', icon: Target, label: 'Goals' },
    { id: '/app/calendar', icon: Calendar, label: 'Calendar' },
    { id: '/app/upcoming', icon: ListTodo, label: 'Upcoming' },
    { id: '/app/settings', icon: SettingsIcon, label: 'Settings' }
  ];

  const demoItems = [
    {
      label: "Replay Onboarding",
      icon: RotateCcw,
      action: () => navigate('/app/onboarding?replay=true')
    },
    {
      label: "Device Preview",
      icon: Laptop,
      action: () => navigate('/app/demo')
    },
    {
      label: "Play Full Demo",
      icon: Play,
      action: () => {
        store.setDemoWalkthroughStep(0);
      }
    },
    {
      label: "Fill random tasks",
      icon: ListTodo,
      action: () => {
        store.fillRandomDemoTasks();
      }
    },
    {
      label: "Fill day planner (premade)",
      icon: CalendarPlus,
      action: () => {
        store.fillPremadeDayPlanner();
      }
    },
    {
      label: "Call me now",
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
      icon: Sparkles,
      action: () => {
        store.setDemoCaptureOpen(true);
      }
    },
    {
      label: "Regenerate all prep",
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
          // Normal mode: Generate prep one by one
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
      icon: RotateCcw,
      action: () => {
        store.resetDemoData();
      }
    },
    {
      label: "Clear all tasks",
      icon: Trash2,
      action: () => {
        store.clearAllTasks();
      }
    }
  ];

  return (
    <div 
      className={cn(
        "hidden md:flex flex-col bg-[#0A0A0A] border-r border-[#2A2A2A] h-screen sticky top-0 justify-between shrink-0 select-none transition-all duration-300 ease-in-out z-40",
        isCollapsed ? "w-20 p-4" : "w-64 p-6"
      )}
    >
      <div className="space-y-6 flex-1 flex flex-col min-h-0 animate-fade-in">
        {/* Brand wordmark / logo */}
        <div 
          className={cn(
            "flex items-center gap-3 cursor-pointer shrink-0",
            isCollapsed ? "justify-center" : "px-2"
          )} 
          onClick={() => navigate('/app')}
        >
          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-black font-extrabold text-lg shadow-[0_0_15px_rgba(255,255,255,0.2)] shrink-0">
            C
          </div>
          {!isCollapsed && (
            <span className="font-extrabold tracking-widest text-sm text-[#E5E5E5] uppercase">
              CLUTCH
            </span>
          )}
        </div>

        {/* Action Button: Add Task */}
        <button
          onClick={() => navigate('/app/add')}
          className={cn(
            "bg-white text-black font-extrabold transition-all hover:bg-white/95 active:scale-[0.98] shadow-lg shadow-white/5 uppercase tracking-wider flex items-center justify-center shrink-0",
            isCollapsed 
              ? "w-12 h-12 rounded-full p-0 mx-auto" 
              : "w-full py-3.5 rounded-xl text-xs gap-2"
          )}
          title={isCollapsed ? "New Task" : undefined}
        >
          <Plus className={cn("stroke-[3]", isCollapsed ? "w-6 h-6" : "w-4 h-4")} />
          {!isCollapsed && <span>New Task</span>}
        </button>

        {/* Group 1: MENU */}
        <div className="space-y-2 shrink-0">
          {!isCollapsed && (
            <div className="px-2 text-[9px] font-bold text-white/30 uppercase tracking-widest flex items-center gap-1.5 select-none">
              <List className="w-3 h-3 text-white/40" />
              <span>Menu</span>
            </div>
          )}
          {/* Navigation Items list */}
          <nav className="space-y-1 flex flex-col">
            {navItems.map((item) => {
              const isActive = path === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={cn(
                    "flex items-center transition-all relative text-[#6B6B6B] hover:text-white hover:bg-white/[0.02]",
                    isCollapsed 
                      ? "justify-center w-12 h-12 rounded-xl mx-auto" 
                      : "gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold",
                    isActive && (isCollapsed ? "bg-white/5 text-white" : "bg-white/5 text-[#E5E5E5] border border-white/10")
                  )}
                  title={isCollapsed ? item.label : undefined}
                >
                  <item.icon className="w-3.5 h-3.5 shrink-0" strokeWidth={isActive ? 2.5 : 2} />
                  {!isCollapsed && <span>{item.label}</span>}
                  {isActive && (
                    <motion.div
                      layoutId="active-sidebar-line"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#E5E5E5]"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Group 2: DEMO */}
        <div className="space-y-2 pt-4 border-t border-white/5 flex-1 flex flex-col min-h-0">
          {!isCollapsed ? (
            <>
              <div className="px-2 text-[9px] font-bold text-white/30 uppercase tracking-widest flex items-center gap-1.5 shrink-0 select-none">
                <Sparkles className="w-3 h-3 text-white/40" />
                <span>Demo</span>
              </div>
              <div className="flex-1 overflow-y-auto pr-1 space-y-0.5 scrollbar-thin">
                {demoItems.map((item, idx) => {
                  const isDemoActive = path === '/app/demo' && item.label === 'Device Preview';
                  return (
                    <button
                      key={idx}
                      onClick={item.action}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left animate-fade-in",
                        isDemoActive ? "bg-white/5 text-white border border-white/10" : "text-[#6B6B6B] hover:text-white hover:bg-white/[0.02]"
                      )}
                    >
                      <item.icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <button
              onClick={() => navigate('/app/demo')}
              className={cn(
                "flex items-center justify-center w-12 h-12 rounded-xl mx-auto text-white/40 hover:text-[#E5E5E5] hover:bg-white/[0.02] transition-all shrink-0",
                path === '/app/demo' && "bg-white/5 text-[#E5E5E5]"
              )}
              title="Demo Hub"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Sidebar bottom */}
      <div className="border-t border-white/5 pt-4 space-y-3.5">
        {/* Collapse toggle */}
        <button
          onClick={toggleCollapse}
          className={cn(
            "w-full flex items-center gap-3 py-2.5 rounded-xl text-xs font-semibold text-[#6B6B6B] hover:text-white hover:bg-white/[0.02] border border-white/5 transition-all",
            isCollapsed ? "justify-center px-0" : "px-4"
          )}
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Collapse</span>
            </>
          )}
        </button>

        <div className={cn(
          "flex items-center gap-2 text-[10px] font-mono text-white/30 uppercase tracking-widest",
          isCollapsed ? "justify-center" : "px-2"
        )}>
          {isCollapsed ? (
            <span>v1</span>
          ) : (
            <>
              <span>v1.0.0</span>
              <span>•</span>
              <span>STANDALONE</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const hasCompletedOnboarding = useStore(s => s.hasCompletedOnboarding);
  const isBypass = window.name === 'onboarding-preview-iframe' || new URLSearchParams(window.location.search).get('bypassOnboarding') === 'true';

  if (!hasCompletedOnboarding && !isBypass) {
    return <Navigate to="/app/onboarding" replace />;
  }
  return <>{children}</>;
}

function TopNav() {
  const setOpen = useStore(s => s.setSearchOpen);
  return (
    <div className="hidden md:flex h-16 w-full items-center px-8 border-b border-[#2A2A2A] shrink-0 sticky top-0 bg-black/80 backdrop-blur-xl z-30">
      <div 
        className="flex-1 max-w-md bg-white/5 hover:bg-white/10 transition-colors border border-[--color-border] rounded-xl h-10 flex items-center px-4 cursor-pointer gap-3 text-[--color-muted]"
        onClick={() => setOpen(true)}
      >
        <Search className="w-4 h-4" />
        <span className="text-sm font-medium">Search tasks by title or tag...</span>
        <div className="ml-auto flex items-center gap-1">
          <kbd className="hidden sm:inline-flex items-center gap-1 bg-black/50 border border-white/10 rounded px-1.5 text-[10px] font-medium text-[--color-muted]">
            <span className="text-xs">⌘</span>K
          </kbd>
        </div>
      </div>
    </div>
  );
}

function MainLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const tasks = useStore(s => s.tasks);
  const updateTask = useStore(s => s.updateTask);
  const setVoiceAssistantOpen = useStore(s => s.setVoiceAssistantOpen);

  // Synchronize tasks with the Service Worker whenever they change or location changes
  useEffect(() => {
    const isOnboarding = location.pathname === '/app/onboarding' || new URLSearchParams(location.search).get('replay') === 'true';
    if (isOnboarding) {
      syncTasksWithServiceWorker([]); // Send empty tasks to prevent alerts during onboarding
    } else {
      syncTasksWithServiceWorker(tasks);
    }
  }, [tasks, location]);

  // Listen to deep-links and background snooze alerts from the Service Worker
  useEffect(() => {
    const handleSWMessage = (event: MessageEvent) => {
      if (!event.data) return;

      if (event.data.type === 'DEEP_LINK_TO_TASK') {
        console.log('[Client] Deep link received from Service Worker:', event.data.url);
        navigate(event.data.url);
      }

      if (event.data.type === 'TASK_SNOOZED_BY_SW') {
        const { taskId, newScheduledTime, snoozeCount } = event.data;
        console.log('[Client] Task snoozed via closed-tab notification:', taskId, newScheduledTime);
        updateTask(taskId, {
          scheduledTime: newScheduledTime,
          snoozeCount: snoozeCount
        });
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
    };
  }, [navigate, updateTask]);

  // Exclude nav on landing page, demo view, and detail/add/onboarding views for full screen focus
  const hideNav = location.pathname === '/' || location.pathname.startsWith('/app/task/') || location.pathname === '/app/add' || location.pathname.startsWith('/app/edit/') || location.pathname === '/app/onboarding' || location.pathname === '/app/demo';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-black text-white w-full overflow-x-hidden">
      {!hideNav && <SidebarNav />}
      
      <main className="flex-1 pb-24 md:pb-12 overflow-y-auto w-full md:h-screen flex flex-col relative">
        {!hideNav && <TopNav />}
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<LandingView />} />
            <Route path="/app/onboarding" element={<OnboardingView />} />
            <Route path="/app" element={<ProtectedRoute><TodayView /></ProtectedRoute>} />
            <Route path="/app/plan" element={<ProtectedRoute><PlanView /></ProtectedRoute>} />
            <Route path="/app/goals" element={<ProtectedRoute><GoalsHabitsView /></ProtectedRoute>} />
            <Route path="/app/calendar" element={<ProtectedRoute><CalendarView /></ProtectedRoute>} />
            <Route path="/app/upcoming" element={<ProtectedRoute><UpcomingView /></ProtectedRoute>} />
            <Route path="/app/settings" element={<ProtectedRoute><SettingsView /></ProtectedRoute>} />
            <Route path="/app/task/:id" element={<ProtectedRoute><TaskDetailView /></ProtectedRoute>} />
            <Route path="/app/add" element={<ProtectedRoute><TaskEditorView /></ProtectedRoute>} />
            <Route path="/app/edit/:id" element={<ProtectedRoute><TaskEditorView /></ProtectedRoute>} />
            <Route path="/app/demo" element={<ProtectedRoute><DemoPreviewView /></ProtectedRoute>} />
          </Routes>
        </AnimatePresence>
      </main>
      {!hideNav && <BottomNav />}

      {/* Voice Assistant FAB */}
      {!hideNav && (
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setVoiceAssistantOpen(true)}
          className="fixed bottom-[104px] right-5 md:bottom-8 md:right-8 z-40 w-12 h-12 rounded-full bg-white text-black border border-white/20 shadow-[0_4px_24px_rgba(255,255,255,0.15)] hover:shadow-[0_4px_32px_rgba(255,255,255,0.3)] transition-all flex items-center justify-center cursor-pointer group animate-fade-in"
          id="global-voice-fab"
          title="Open Voice Assistant"
        >
          <Mic className="w-5 h-5 group-hover:text-black/60 transition-colors" />
          <motion.div
            animate={{ scale: [1, 1.25, 1], opacity: [0.3, 0, 0.3] }}
            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full border border-white/40 pointer-events-none"
          />
        </motion.button>
      )}

      <AlarmOverlay />
      <FocusLockOverlay />
      <DemoCaptureDrawer />
      <VoiceAssistantOverlay />
      <DemoWalkthroughToast />
      <TaskSearchPalette />
      <StreakMilestoneToast />
    </div>
  );
}

export default function App() {
  const seedDemoData = useStore((s) => s.seedDemoData);
  const setCalendarConnected = useStore(s => s.setCalendarConnected);
  const setDeferredPrompt = useStore(s => s.setDeferredPrompt);
  
  // Register service worker on startup and sync tasks
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => setCalendarConnected(true),
      () => setCalendarConnected(false)
    );

    // Register Service Worker
    registerServiceWorker().then(() => {
      // Sync is now handled in MainLayout
    });

    return () => unsubscribe();
  }, [setCalendarConnected]);

  // Capture beforeinstallprompt event to enable in-app installation buttons
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      console.log('[Client] captured beforeinstallprompt event');
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [setDeferredPrompt]);

  return (
    <BrowserRouter>
      <MainLayout />
    </BrowserRouter>
  );
}

