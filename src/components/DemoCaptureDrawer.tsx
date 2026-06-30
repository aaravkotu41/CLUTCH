import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { X, Sparkles, Loader2, ArrowRight, Check, List, Clock, Shield, Target, Flame, Calendar } from 'lucide-react';
import type { Task, TaskCategory, PriorityLevel, Intensity, TaskType, Habit, Goal, HabitFrequency, Milestone } from '../types';
import { HabitIcon } from './HabitIcon';

const TASK_PRESETS = [
  {
    label: "ConEd Bill (Bill/Action)",
    text: "Need to pay ConEd electric bill for $120.45 by tomorrow night and check the payment link"
  },
  {
    label: "Linear Interview (Coach/Study)",
    text: "Prepare for Product Design Interview at Linear next Thursday at 10 AM, need to study keyboard-first layout"
  },
  {
    label: "Weekly Team Update (Email/Action)",
    text: "Draft weekly update to team@acme.com about Q3 Launch status and schedule a 30m sync"
  }
];

const HABIT_PRESETS = [
  {
    label: "Read Books (Daily)",
    text: "Want to read a non-fiction book every day for 20 minutes before sleeping at 10 PM"
  },
  {
    label: "Hit Gym (3x/Week)",
    text: "Go to gym 3 times a week, focus on strength training, usually in the morning at 7:30 AM"
  },
  {
    label: "Code in Rust (Weekdays)",
    text: "Write systems programming code in Rust on weekdays to get comfortable with safety and memory models"
  }
];

const GOAL_PRESETS = [
  {
    label: "Launch SaaS App",
    text: "Launch my SaaS app on Product Hunt by end of September. Milestones include finalizing the UI, coding the subscription model, preparing promo assets, and writing the launch copy."
  },
  {
    label: "Run Half Marathon",
    text: "Run the Seattle half marathon in under 2 hours by November 15. Milestones: buy running shoes, complete a 5k trail, 10k pace run, 15k peak run, and register for race."
  },
  {
    label: "Design Portfolio",
    text: "Finish and publish my design portfolio website with three case studies by next month. Milestones: review old assets, draft case study 1, write case study 2, build Webflow site, buy domain."
  }
];

export function DemoCaptureDrawer() {
  const isOpen = useStore(s => s.demoCaptureOpen);
  const setOpen = useStore(s => s.setDemoCaptureOpen);
  const addTask = useStore(s => s.addTask);
  const updateTask = useStore(s => s.updateTask);
  const addHabit = useStore(s => s.addHabit);
  const addGoal = useStore(s => s.addGoal);

  const [captureType, setCaptureType] = useState<'task' | 'habit' | 'goal'>('task');
  const [inputVal, setInputVal] = useState(TASK_PRESETS[0].text);
  const [loading, setLoading] = useState(false);
  const [parsedResult, setParsedResult] = useState<any>(null);
  const [addingToQueue, setAddingToQueue] = useState(false);

  if (!isOpen) return null;

  const handleTypeChange = (type: 'task' | 'habit' | 'goal') => {
    setCaptureType(type);
    setParsedResult(null);
    if (type === 'task') setInputVal(TASK_PRESETS[0].text);
    else if (type === 'habit') setInputVal(HABIT_PRESETS[0].text);
    else if (type === 'goal') setInputVal(GOAL_PRESETS[0].text);
  };

  const handleParse = async () => {
    if (!inputVal.trim()) return;
    setLoading(true);
    setParsedResult(null);

    try {
      const res = await fetch('/api/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputVal,
          captureType,
          currentTime: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      });
      const data = await res.json();
      if (captureType === 'task' && data.task) {
        setParsedResult(data.task);
      } else if (captureType === 'habit' && data.habit) {
        setParsedResult(data.habit);
      } else if (captureType === 'goal' && data.goal) {
        setParsedResult(data.goal);
      }
    } catch (err) {
      console.error("Capture API Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToQueue = async () => {
    if (!parsedResult) return;
    setAddingToQueue(true);

    try {
      if (captureType === 'task') {
        const taskId = crypto.randomUUID();
        const newTask: Task = {
          id: taskId,
          title: parsedResult.title || 'Untitled Parsed Task',
          category: (parsedResult.category || 'other') as TaskCategory,
          type: (parsedResult.type || 'PHYSICAL_PREP') as TaskType,
          priorityLevel: (parsedResult.priorityLevel || 'MEDIUM') as PriorityLevel,
          deadline: parsedResult.deadline ? new Date(parsedResult.deadline).toISOString() : null,
          estimatedEffortMinutes: parsedResult.estimatedEffortMinutes || 30,
          scheduledTime: null,
          alertLeadTimeMinutes: parsedResult.alertLeadTimeMinutes || 15,
          intensity: (parsedResult.intensity || 'GENTLE') as Intensity,
          details: parsedResult.details || {},
          prepStatus: 'PENDING',
          status: 'TODO',
          snoozeCount: 0,
          createdAt: new Date().toISOString()
        };

        addTask(newTask);

        // Background Scheduling & Prep
        try {
          const schedRes = await fetch('/api/schedule', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tasks: [newTask],
              currentTime: new Date().toISOString(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
            })
          });
          const schedData = await schedRes.json();
          let scheduledTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
          if (schedData.schedules && schedData.schedules.length > 0) {
            scheduledTime = schedData.schedules[0].scheduledTime;
          }
          updateTask(taskId, { scheduledTime });

          const prepRes = await fetch('/api/prep', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              task: { ...newTask, scheduledTime },
              allTasks: useStore.getState().tasks,
              commitments: useStore.getState().commitments,
              currentTime: new Date().toISOString()
            })
          });
          const prepData = await prepRes.json();
          if (prepData.result) {
            updateTask(taskId, {
              prepStatus: 'READY',
              preppedArtifact: prepData.result.preppedArtifact,
              whatClutchDid: prepData.result.whatClutchDid,
              oneTapActionLabel: prepData.result.oneTapActionLabel,
              prepError: undefined
            });
          } else {
            updateTask(taskId, { prepStatus: 'FAILED', prepError: prepData.error || 'Failed to prep task' });
          }
        } catch (e: any) {
          console.warn("Background scheduler/prep failure:", e);
          updateTask(taskId, { prepStatus: 'FAILED', prepError: e.message || 'Network error' });
        }
      } else if (captureType === 'habit') {
        const newHabit: Habit = {
          id: `habit-${Date.now()}`,
          name: parsedResult.name || 'Untitled Parsed Habit',
          icon: parsedResult.icon || 'target',
          frequency: (parsedResult.frequency || 'DAILY') as HabitFrequency,
          weekdays: parsedResult.weekdays || undefined,
          timesPerWeek: parsedResult.timesPerWeek || undefined,
          targetTime: parsedResult.targetTime || null,
          linkToAlerts: parsedResult.linkToAlerts !== false,
          streak: 0,
          bestStreak: 0,
          history: {},
          createdAt: new Date().toISOString()
        };
        addHabit(newHabit);
      } else if (captureType === 'goal') {
        const goalId = `goal-${Date.now()}`;
        const milestonesList: Milestone[] = (parsedResult.milestones || []).map((mTitle: string, idx: number) => ({
          id: `milestone-${Date.now()}-${idx}`,
          title: mTitle,
          completed: false
        }));

        const newGoal: Goal = {
          id: goalId,
          title: parsedResult.title || 'Untitled Parsed Goal',
          description: parsedResult.description || '',
          deadline: parsedResult.deadline || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          targetValue: parsedResult.targetValue || undefined,
          currentValue: parsedResult.currentValue || undefined,
          milestones: milestonesList,
          linkedTasks: [],
          linkedHabits: [],
          createdAt: new Date().toISOString()
        };
        addGoal(newGoal);
      }
    } catch (e: any) {
      console.error("Failed to add captured item:", e);
    } finally {
      setAddingToQueue(false);
      setOpen(false);
      setParsedResult(null);
    }
  };

  const currentPresets = captureType === 'task' 
    ? TASK_PRESETS 
    : captureType === 'habit' 
      ? HABIT_PRESETS 
      : GOAL_PRESETS;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="absolute inset-0 bg-black"
        />

        {/* Drawer panel */}
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 350, damping: 35 }}
          className="relative w-full max-w-md h-full bg-[#0A0A0A] border-l border-[#2A2A2A] flex flex-col justify-between shadow-2xl p-6 overflow-y-auto select-none"
        >
          {/* Top */}
          <div className="space-y-6">
            <header className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
                <h2 className="text-xl font-bold tracking-tight text-white">AI Quick Capture</h2>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {/* Selector tabs for Capture Type */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-mono font-bold text-white/40 uppercase tracking-widest block">Capture Category</label>
              <div className="flex bg-white/[0.03] p-1 rounded-xl border border-white/5">
                {(['task', 'habit', 'goal'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleTypeChange(type)}
                    className={`flex-1 text-center py-2 text-[10px] font-mono font-bold uppercase tracking-widest rounded-lg transition-all ${
                      captureType === type
                        ? 'bg-white text-black font-extrabold shadow-sm'
                        : 'text-white/40 hover:text-white hover:bg-white/[0.01]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-[--color-muted] leading-relaxed">
              {captureType === 'task' && "Clutch parses messy, natural language statements into fully prepped tasks, automatically setting deadlines, effort estimates, categories, and priority levels."}
              {captureType === 'habit' && "Capture recurring routines. Clutch auto-detects frequencies, target times, and specific weekday intervals from your natural language input."}
              {captureType === 'goal' && "Outline future grand goals and let Clutch define standard incremental milestones and target metric values to track progress securely."}
            </p>

            {/* Presets Grid */}
            <div className="space-y-2">
              <label className="text-[9px] font-mono font-bold text-white/40 uppercase tracking-widest block">Messy Presets</label>
              <div className="flex flex-col gap-1.5">
                {currentPresets.map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setInputVal(preset.text); setParsedResult(null); }}
                    className="text-left px-3.5 py-2 rounded-xl text-xs bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] hover:border-white/10 text-white/80 transition-all font-medium"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <div className="space-y-2.5">
              <label className="text-[9px] font-mono font-bold text-white/40 uppercase tracking-widest block">Input Chaotic Text</label>
              <textarea
                value={inputVal}
                onChange={(e) => { setInputVal(e.target.value); setParsedResult(null); }}
                placeholder={
                  captureType === 'task' ? "E.g., Need to call Sarah regarding lease terms around 3 PM on Monday..."
                    : captureType === 'habit' ? "E.g., Read for 20 minutes before sleeping every night at 10:30 PM..."
                    : "E.g., Build and publish a web app by August 15. Milestones: mockups, dev, marketing..."
                }
                className="w-full bg-black border border-white/10 rounded-2xl p-4 text-xs font-sans text-white placeholder-white/20 outline-none focus:border-white/30 transition-all min-h-[90px] resize-none leading-relaxed"
              />

              <button
                onClick={handleParse}
                disabled={loading || !inputVal.trim()}
                className="w-full py-3.5 bg-white hover:bg-white/95 disabled:bg-white/20 disabled:text-white/30 text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Parsing chaos...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    ✦ Proactively Parse Live
                  </>
                )}
              </button>
            </div>

            {/* Live Parsing Output Display */}
            <AnimatePresence mode="wait">
              {parsedResult && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-4"
                >
                  <div className="flex justify-between items-center border-b border-white/5 pb-2">
                    <span className="text-[9px] font-mono text-red-500 font-bold uppercase tracking-widest">
                      Extracted Schema
                    </span>
                    <span className="text-[9px] font-mono text-white/30 font-bold uppercase tracking-widest">
                      Powered by Gemini
                    </span>
                  </div>

                  {captureType === 'task' && (
                    <div className="space-y-3">
                      <div>
                        <span className="text-[8px] font-mono text-white/30 uppercase block">Task Title</span>
                        <span className="text-xs font-bold text-white">{parsedResult.title}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Category</span>
                          <span className="text-xs font-semibold uppercase text-white/80">{parsedResult.category}</span>
                        </div>
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Priority Level</span>
                          <span className="text-xs font-semibold uppercase text-red-400">{parsedResult.priorityLevel}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Estimated Effort</span>
                          <span className="text-xs font-semibold text-white/80">{parsedResult.estimatedEffortMinutes} minutes</span>
                        </div>
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Alert Intensity</span>
                          <span className="text-xs font-semibold uppercase text-white/80">{parsedResult.intensity}</span>
                        </div>
                      </div>

                      {parsedResult.deadline && (
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Deadline</span>
                          <span className="text-[11px] font-mono text-white/80">{new Date(parsedResult.deadline).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {captureType === 'habit' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="p-2.5 bg-white/5 rounded-xl border border-white/10 shrink-0 flex items-center justify-center">
                          <HabitIcon icon={parsedResult.icon || 'target'} className="w-5 h-5 text-white" />
                        </span>
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Habit Name</span>
                          <span className="text-xs font-bold text-white">{parsedResult.name}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Frequency</span>
                          <span className="text-xs font-semibold uppercase text-white/80">{parsedResult.frequency}</span>
                        </div>
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Target Time</span>
                          <span className="text-xs font-semibold text-white/80">{parsedResult.targetTime || 'Anytime'}</span>
                        </div>
                      </div>

                      {parsedResult.frequency === 'WEEKDAYS' && parsedResult.weekdays && (
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Active Weekdays</span>
                          <div className="flex gap-1 mt-1">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => {
                              const isActive = parsedResult.weekdays.includes(idx === 0 ? 0 : idx);
                              return (
                                <span key={idx} className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-mono font-bold ${isActive ? 'bg-white text-black' : 'bg-white/5 text-white/20'}`}>
                                  {day}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {parsedResult.frequency === 'WEEKLY_COUNT' && (
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Times Per Week</span>
                          <span className="text-xs font-bold text-white">{parsedResult.timesPerWeek || 3} times</span>
                        </div>
                      )}
                    </div>
                  )}

                  {captureType === 'goal' && (
                    <div className="space-y-3">
                      <div>
                        <span className="text-[8px] font-mono text-white/30 uppercase block">Goal Title</span>
                        <span className="text-xs font-bold text-white">{parsedResult.title}</span>
                      </div>

                      <div>
                        <span className="text-[8px] font-mono text-white/30 uppercase block">Description</span>
                        <p className="text-xs text-white/70 leading-normal">{parsedResult.description}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block">Target Deadline</span>
                          <span className="text-xs font-semibold text-white/80">{parsedResult.deadline}</span>
                        </div>
                        {(parsedResult.targetValue !== undefined && parsedResult.targetValue !== null) && (
                          <div>
                            <span className="text-[8px] font-mono text-white/30 uppercase block">Target Goal Value</span>
                            <span className="text-xs font-semibold text-white/80">{parsedResult.targetValue}</span>
                          </div>
                        )}
                      </div>

                      {parsedResult.milestones && parsedResult.milestones.length > 0 && (
                        <div>
                          <span className="text-[8px] font-mono text-white/30 uppercase block mb-1.5">Extracted Milestones</span>
                          <div className="space-y-1.5 max-h-32 overflow-y-auto">
                            {parsedResult.milestones.map((m: string, idx: number) => (
                              <div key={idx} className="flex items-center gap-2 text-xs text-white/80 bg-white/[0.02] border border-white/5 px-2.5 py-1.5 rounded-lg">
                                <span className="w-4 h-4 rounded-full border border-white/20 flex items-center justify-center text-[9px] font-mono font-bold text-white/40 select-none">
                                  {idx + 1}
                                </span>
                                <span className="truncate">{m}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Add Action */}
          {parsedResult && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="pt-6 border-t border-white/5 w-full space-y-3"
            >
              <button
                onClick={handleAddToQueue}
                disabled={addingToQueue}
                className="w-full py-4 bg-white hover:bg-white/95 text-black font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2"
              >
                {addingToQueue ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Injecting...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" /> 
                    {captureType === 'task' ? 'Add Task to Active Queue' : captureType === 'habit' ? 'Add Habit to Schedule' : 'Register New Goal & Milestones'}
                  </>
                )}
              </button>
            </motion.div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
