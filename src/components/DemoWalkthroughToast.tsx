import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { Sparkles, ArrowRight, X, List, Eye, Bell, Check, HelpCircle } from 'lucide-react';

const STEPS = [
  {
    title: "Step 1/5: Welcome to Clutch",
    desc: "Let's witness Clutch's elite productivity system in action. First, we will capture a messy task.",
    btnLabel: "✦ Start with AI Capture",
    action: (store: any, navigate: any) => {
      store.setDemoCaptureOpen(true);
      store.setDemoWalkthroughStep(1);
    }
  },
  {
    title: "Step 2/5: AI Task Capture",
    desc: "Gemini is ready. Select a messy preset like ConEd Bill or Linear Interview and click '✦ Proactively Parse Live'.",
    btnLabel: "Next: View Today's Queue",
    action: (store: any, navigate: any) => {
      store.setDemoCaptureOpen(false);
      navigate('/app');
      store.setDemoWalkthroughStep(2);
    }
  },
  {
    title: "Step 3/5: Today's Dashboard",
    desc: "Excellent. Notice the tasks in your Today view. Clutch did the homework and prepared drafts or payment links.",
    btnLabel: "Next: Day Planner",
    action: (store: any, navigate: any) => {
      navigate('/app/plan');
      store.setDemoWalkthroughStep(3);
    }
  },
  {
    title: "Step 4/5: Intelligent Day Planner",
    desc: "Clutch automatically plans your day, slotting tasks inside free blocks between your Google Calendar meetings.",
    btnLabel: "Next: Simulate Alert",
    action: (store: any, navigate: any) => {
      // Find or seed demo task, make it due now to ring
      const tasks = store.tasks;
      const demoTask = tasks.find((t: any) => t.id === 'demo-1');
      if (demoTask) {
        store.updateTask('demo-1', { scheduledTime: new Date().toISOString(), status: 'TODO' });
      } else {
        // Fallback seed
        store.seedDemoData();
        setTimeout(() => {
          store.updateTask('demo-1', { scheduledTime: new Date().toISOString(), status: 'TODO' });
        }, 100);
      }
      store.setDemoWalkthroughStep(4);
    }
  },
  {
    title: "Step 5/5: Ringing Call Escalation",
    desc: "If you ignore important tasks, Clutch ring-escalates. Answer or snooze to see the escalation ladder.",
    btnLabel: "Finish Walkthrough",
    action: (store: any, navigate: any) => {
      store.setDemoWalkthroughStep(null);
    }
  }
];

export function DemoWalkthroughToast() {
  const step = useStore(s => s.demoWalkthroughStep);
  const setStep = useStore(s => s.setDemoWalkthroughStep);
  const store = useStore();
  const navigate = useNavigate();

  if (step === null || step === undefined) return null;

  const currentStepInfo = STEPS[step];
  if (!currentStepInfo) return null;

  const handleNext = () => {
    currentStepInfo.action(store, navigate);
  };

  const handleClose = () => {
    setStep(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        className="fixed bottom-24 md:bottom-8 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 max-w-md bg-[#0D0D0D] border border-red-500/30 rounded-2xl shadow-[0_15px_40px_rgba(239,68,68,0.15)] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 z-50 select-none animate-fade-in"
      >
        {/* Step details */}
        <div className="flex gap-3 items-start flex-1">
          <div className="w-8 h-8 rounded-full bg-red-950/40 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 animate-spin-slow" />
          </div>
          <div className="space-y-1">
            <h4 className="text-[11px] font-mono font-bold uppercase tracking-widest text-red-400">
              {currentStepInfo.title}
            </h4>
            <p className="text-xs text-white/80 leading-relaxed font-sans pr-4">
              {currentStepInfo.desc}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 border-t border-white/5 pt-3 md:pt-0 md:border-t-0 justify-end">
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all text-xs"
            title="Cancel Walkthrough"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            className="px-4 py-2 bg-white hover:bg-white/95 text-black text-[11px] font-extrabold uppercase tracking-widest rounded-xl transition-all flex items-center gap-1.5 shrink-0"
          >
            <span>{currentStepInfo.btnLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
