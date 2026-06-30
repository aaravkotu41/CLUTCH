import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, RefreshCw, Calendar as CalendarIcon, Check, Clock, 
  ChevronRight, AlertCircle, FileText, Mail, MessageSquare, 
  Edit3, Clipboard, Users, Presentation, Dumbbell, ShoppingCart, 
  CheckSquare, Play, HelpCircle, Flame
} from 'lucide-react';
import { format, isToday, isPast, isSameDay } from 'date-fns';
import { useStore } from '../store';
import { listCalendarEvents, createCalendarEvent, updateCalendarEvent } from '../lib/calendar';
import { cn, getTaskStyles } from '../lib/utils';
import type { Task, PriorityLevel, Commitment } from '../types';
import { HabitIcon } from '../components/HabitIcon';

const CATEGORY_ICONS: Record<string, any> = {
  bill: FileText,
  email: Mail,
  message: MessageSquare,
  essay: Edit3,
  form: Clipboard,
  interview: Users,
  meeting: Presentation,
  gym: Dumbbell,
  errand: ShoppingCart,
  chore: CheckSquare,
  other: Sparkles
};

export default function PlanView() {
  const navigate = useNavigate();
  const tasks = useStore(s => s.tasks);
  const habits = useStore(s => s.habits);
  const isConnected = useStore(s => s.isCalendarConnected);
  const updateTask = useStore(s => s.updateTask);
  const use24HourClock = useStore(s => s.use24HourClock);
  
  const commitments = useStore(s => s.commitments);
  const breaks = useStore(s => s.breaks);
  const addCommitment = useStore(s => s.addCommitment);
  const updateCommitment = useStore(s => s.updateCommitment);
  const deleteCommitment = useStore(s => s.deleteCommitment);
  const setBreaks = useStore(s => s.setBreaks);
  const extraNotes = useStore(s => s.extraNotes);
  const setExtraNotes = useStore(s => s.setExtraNotes);

  const [isLoading, setIsLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showReplanSuggestion, setShowReplanSuggestion] = useState(false);

  // Commitment form state
  const [isCommitmentModalOpen, setIsCommitmentModalOpen] = useState(false);
  const [editingCommitment, setEditingCommitment] = useState<Commitment | null>(null);
  const [commitmentTitle, setCommitmentTitle] = useState('');
  const [commitmentStart, setCommitmentStart] = useState('12:00');
  const [commitmentEnd, setCommitmentEnd] = useState('13:00');

  // Filter tasks to find those relevant to "today or overdue"
  const isTodayOrOverdue = (dateStr: string | null) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    return d <= todayEnd;
  };

  // Active tasks due today, overdue, or unscheduled tasks
  const candidateTasks = tasks.filter(t => 
    t.status !== 'DONE' && (
      isTodayOrOverdue(t.deadline) || 
      (t.scheduledTime && isToday(new Date(t.scheduledTime))) ||
      !t.scheduledTime
    )
  );

  // Out of those, which ones are actively planned on today's timeline
  // We include tasks scheduled for today, or tomorrow before 4 AM (late night tasks)
  const todayPlannedTasks = tasks.filter(t => {
    if (t.status === 'DONE' || !t.scheduledTime) return false;
    const d = new Date(t.scheduledTime);
    const now = new Date();
    
    // Is it today?
    if (isSameDay(d, now)) return true;
    
    // Is it tomorrow before 4 AM?
    if (d.getDate() !== now.getDate() && d.getTime() > now.getTime() && d.getHours() < 4) {
      // Ensure it's exactly tomorrow
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (d.getDate() === tomorrow.getDate() && d.getMonth() === tomorrow.getMonth()) {
        return true;
      }
    }
    
    return false;
  }).sort((a, b) => new Date(a.scheduledTime!).getTime() - new Date(b.scheduledTime!).getTime());

  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  const getHourOfDay = (date: Date) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const dateCopy = new Date(date);
    dateCopy.setHours(0, 0, 0, 0);
    
    const diffDays = Math.round((dateCopy.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      return date.getHours() + 24 * diffDays;
    }
    return date.getHours();
  };

  const getItemsForHour = (hour: number) => {
    const items: {
      type: 'task' | 'commitment' | 'break' | 'calendar';
      id: string;
      startTime: Date;
      endTime: Date;
      raw: any;
    }[] = [];

    // 1. Calendar Events
    if (isConnected && calendarEvents) {
      calendarEvents.forEach((evt, idx) => {
        const startStr = evt.start?.dateTime || evt.start?.date;
        const endStr = evt.end?.dateTime || evt.end?.date;
        if (!startStr || !endStr) return;

        const startDate = new Date(startStr);
        const endDate = new Date(endStr);
        if (isToday(startDate)) {
          const itemHour = getHourOfDay(startDate);
          if (itemHour === hour) {
            items.push({
              type: 'calendar',
              id: evt.id || `evt-${idx}`,
              startTime: startDate,
              endTime: endDate,
              raw: evt
            });
          }
        }
      });
    }

    // 2. Commitments
    if (commitments) {
      commitments.forEach(c => {
        if (!c.startTime || !c.endTime) return;
        const startDate = new Date(c.startTime);
        const endDate = new Date(c.endTime);
        if (isToday(startDate)) {
          const itemHour = getHourOfDay(startDate);
          if (itemHour === hour) {
            items.push({
              type: 'commitment',
              id: c.id,
              startTime: startDate,
              endTime: endDate,
              raw: c
            });
          }
        }
      });
    }

    // 3. Breaks
    if (breaks) {
      breaks.forEach(brk => {
        if (!brk.startTime || !brk.endTime) return;
        const startDate = new Date(brk.startTime);
        const endDate = new Date(brk.endTime);
        if (isToday(startDate)) {
          const itemHour = getHourOfDay(startDate);
          if (itemHour === hour) {
            items.push({
              type: 'break',
              id: brk.id,
              startTime: startDate,
              endTime: endDate,
              raw: brk
            });
          }
        }
      });
    }

    // 4. Tasks
    if (todayPlannedTasks) {
      todayPlannedTasks.forEach(task => {
        if (!task.scheduledTime) return;
        const startDate = new Date(task.scheduledTime);
        const itemHour = getHourOfDay(startDate);
        if (itemHour === hour) {
          const endDate = new Date(startDate.getTime() + task.estimatedEffortMinutes * 60000);
          items.push({
            type: 'task',
            id: task.id,
            startTime: startDate,
            endTime: endDate,
            raw: task
          });
        }
      });
    }

    return items.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  };

  // Core Timeline Constants
  const startHour = 6;
  const minEndHour = 22;
  
  // Find the latest scheduled task or commitment to extend the timeline if needed
  let latestHour = minEndHour;
  [...todayPlannedTasks, ...commitments, ...breaks].forEach(item => {
    let timeStr = (item as any).scheduledTime || (item as any).endTime || (item as any).startTime;
    if (timeStr && isTodayOrOverdue(timeStr)) {
      const d = new Date(timeStr);
      let endH = d.getHours() + 2; // give 2 hours padding
      if (endH > latestHour) latestHour = endH;
    }
  });
  if (latestHour > 28) latestHour = 28; // Cap at 4 AM next day
  const endHour = latestHour;
  const totalHours = endHour - startHour;
  const hourHeight = 75; // 75px per hour represents the grid

  // Update current time line every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Fetch today's calendar events if connected, to render and pass as busy slots
  useEffect(() => {
    if (isConnected) {
      loadCalendarEvents();
    }
  }, [isConnected]);

  const loadCalendarEvents = async () => {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      const events = await listCalendarEvents(todayStart.toISOString(), todayEnd.toISOString());
      setCalendarEvents(events);
    } catch (e) {
      console.error('Failed to load calendar events', e);
    }
  };

  // Overflow tasks: Candidate tasks that Gemini returned as not fitting, or have no scheduled time today but have a plan reason
  const overflowTasks = candidateTasks.filter(t => 
    (!t.scheduledTime || !isToday(new Date(t.scheduledTime))) && 
    t.planReason
  );

  // Statistics
  const totalFocusMinutes = todayPlannedTasks.reduce((sum, t) => sum + t.estimatedEffortMinutes, 0);
  const firstActionTask = todayPlannedTasks.length > 0 ? todayPlannedTasks[0] : null;

  const hasAutoPlanned = useRef(false);

  const handlePlanDay = async () => {
    setIsLoading(true);
    setShowReplanSuggestion(false);
    setPlanError(null);
    try {
      let busySlots: { start: string; end: string }[] = [];
      let freshEvents = calendarEvents;

      console.log(`[PlanDay] Starting plan day. candidateTasks: ${candidateTasks.length}, todayPlannedTasks: ${todayPlannedTasks.length}`);

      if (isConnected) {
        try {
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const todayEnd = new Date();
          todayEnd.setHours(23, 59, 59, 999);
          
          console.log('[PlanDay] Fetching calendar events...');
          freshEvents = await listCalendarEvents(todayStart.toISOString(), todayEnd.toISOString());
          setCalendarEvents(freshEvents);

          busySlots = freshEvents.map(evt => ({
            start: evt.start?.dateTime || new Date(evt.start?.date || todayStart).toISOString(),
            end: evt.end?.dateTime || new Date(evt.end?.date || todayEnd).toISOString()
          }));
        } catch (calendarErr) {
          console.warn('[PlanDay] Calendar fetch failed or delayed, proceeding with empty busy slots:', calendarErr);
          busySlots = [];
        }
      }

      console.log(`[PlanDay] Busy slots found: ${busySlots.length}. Commitments: ${commitments.length}`);

      // We call our newly created /api/plan-day endpoint
      const dayStart = new Date();
      dayStart.setHours(startHour, 0, 0, 0);
      
      const dayEnd = new Date();
      dayEnd.setHours(endHour, 0, 0, 0);

      const payload = {
        tasks: candidateTasks,
        commitments,
        currentTime: new Date().toISOString(),
        dayStart: dayStart.toISOString(),
        dayEnd: dayEnd.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        busySlots
      };
      
      console.log('[PlanDay] Request payload:', payload);

      const res = await fetch('/api/plan-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('[PlanDay] API failed:', res.status, errText);
        throw new Error('Planner API failed');
      }
      
      const data = await res.json();
      console.log('[PlanDay] Response data received. Schedules count:', data.schedules?.length || 0);

      if (data.breaks) {
        setBreaks(data.breaks);
      } else {
        setBreaks([]);
      }
      
      if (data.extraNotes) {
        setExtraNotes(data.extraNotes);
      } else {
        setExtraNotes('');
      }

      if (data.schedules && Array.isArray(data.schedules)) {
        // Iterate and update tasks
        console.log('[PlanDay] Found', data.schedules.length, 'schedules to update');
        let anyScheduled = false;
        for (const planItem of data.schedules) {
          const matchingTask = tasks.find(t => t.id === planItem.id);
          if (!matchingTask) continue;

          if (planItem.scheduledTime) anyScheduled = true;

          const updates: Partial<Task> = {
            scheduledTime: planItem.scheduledTime || null,
            planReason: planItem.reason
          };

          // Handle Calendar Event Integration
          if (isConnected) {
            if (planItem.scheduledTime) {
              if (matchingTask.calendarEventId) {
                await updateCalendarEvent(
                  matchingTask.calendarEventId,
                  matchingTask.title,
                  planItem.scheduledTime,
                  matchingTask.estimatedEffortMinutes
                );
              } else {
                const eventId = await createCalendarEvent(
                  matchingTask.title,
                  planItem.scheduledTime,
                  matchingTask.estimatedEffortMinutes
                );
                if (eventId) {
                  updates.calendarEventId = eventId;
                }
              }
            }
          }

          updateTask(planItem.id, updates);
        }
        
        if (!anyScheduled && candidateTasks.length > 0) {
           throw new Error("None of your tasks could fit into today's remaining free time.");
        }
      } else {
        console.warn('[PlanDay] No schedules returned in data!');
      }
    } catch (e: any) {
      console.error('Day planning failed', e);
      setPlanError(e.message || 'Failed to generate schedule. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Auto-populate the day planner when the view loads if it's empty
    if (!hasAutoPlanned.current && candidateTasks.length > 0 && todayPlannedTasks.length === 0 && !isLoading) {
      hasAutoPlanned.current = true;
      handlePlanDay();
    }
  }, [candidateTasks.length, todayPlannedTasks.length, isLoading]);

  const handleCompleteTask = (id: string) => {
    updateTask(id, { status: 'DONE' });
    setShowReplanSuggestion(true);
  };

  // Convert an ISO Date into pixels from the timeline start
  const getTimeOffset = (dateStr: string) => {
    const d = new Date(dateStr);
    let hours = d.getHours();
    
    // If it's tomorrow, add 24 to hours
    const now = new Date();
    if (d.getDate() !== now.getDate() && d.getTime() > now.getTime()) {
      hours += 24;
    }
    
    const minutes = d.getMinutes();
    
    const minutesSinceStart = (hours - startHour) * 60 + minutes;
    return (minutesSinceStart / 60) * hourHeight;
  };

  // Format a range start to end time
  const formatTimeRange = (startStr: string, effortMinutes: number) => {
    const start = new Date(startStr);
    const end = new Date(start.getTime() + effortMinutes * 60 * 1000);
    const pattern = use24HourClock ? 'HH:mm' : 'h:mm a';
    return `${format(start, pattern)} – ${format(end, pattern)}`;
  };

  // Format single date to time
  const formatTime = (date: Date) => {
    return format(date, use24HourClock ? 'HH:mm' : 'h:mm a');
  };

  // Current time line positioning
  const currentMinutesSinceStart = (currentTime.getHours() - startHour) * 60 + currentTime.getMinutes();
  const showCurrentTimeLine = currentTime.getHours() >= startHour && currentTime.getHours() < endHour;
  const currentTimeTop = (currentMinutesSinceStart / 60) * hourHeight;

  // Stagger configurations
  const listContainer: any = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.1
      }
    }
  };

  const listItem: any = {
    hidden: { opacity: 0, y: 15, scale: 0.95 },
    show: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: { type: 'spring', stiffness: 300, damping: 25 } 
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ type: 'spring', stiffness: 350, damping: 30 }}
      className="p-4 pt-12 pb-24 max-w-4xl mx-auto w-full min-h-screen text-white flex flex-col gap-6"
    >
      {/* Header */}
      <header className="flex justify-between items-center border-b border-white/5 pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="w-8 h-8 text-white" />
            Day Planner
          </h1>
          <p className="text-sm text-[--color-muted] mt-1">
            Intelligently structure your schedule around free gaps & deadlines
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              setEditingCommitment(null);
              setCommitmentTitle('');
              setCommitmentStart('12:00');
              setCommitmentEnd('13:00');
              setIsCommitmentModalOpen(true);
            }}
            className="px-4 py-3 border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-white rounded-full font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0"
          >
            <span>+ Add Commitment</span>
          </button>

          <button 
            onClick={handlePlanDay}
            disabled={isLoading || candidateTasks.length === 0}
            className={cn(
              "px-5 py-3 rounded-full font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2",
              isLoading || candidateTasks.length === 0
                ? "bg-white/5 text-white/20 cursor-not-allowed"
                : "bg-white text-black hover:bg-white/95 active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.15)]"
            )}
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin text-black" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{todayPlannedTasks.length > 0 ? "Re-Plan" : "Plan My Day"}</span>
          </button>
        </div>
      </header>

      {/* Today's Habits strip */}
      {habits.length > 0 && (
        <div className="mb-2">
          <h2 className="text-xs font-mono font-bold text-white/30 uppercase tracking-widest mb-3">
            Today's Habits
          </h2>
          <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none scroll-smooth">
            {habits.map((habit) => {
              const todayStr = new Date().toISOString().split('T')[0];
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

      {/* Suggest Replan Toast */}
      <AnimatePresence>
        {showReplanSuggestion && (
          <motion.div 
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4 overflow-hidden"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-white/80">✓</span>
              <p className="text-sm text-white/90">Task completed! Your schedule has been updated.</p>
            </div>
            <button 
              onClick={handlePlanDay}
              className="text-xs text-white font-bold underline hover:text-white/80 shrink-0 uppercase tracking-widest"
            >
              Re-optimize
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex flex-col items-center justify-center gap-4">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
            className="w-12 h-12 border-2 border-white/10 border-t-white rounded-full flex items-center justify-center"
          >
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
          </motion.div>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm font-mono text-white/80 uppercase tracking-widest"
          >
            Planning your day...
          </motion.p>
          <p className="text-xs text-white/40 max-w-[280px] text-center">
            Structuring priorities, mapping quiet hours, and fetching open calendar slots...
          </p>
        </div>
      )}

      {planError && !isLoading ? (
        /* Error State */
        <div className="bg-[--color-card] border border-white/10 rounded-3xl p-12 text-center flex flex-col items-center justify-center gap-4 py-20">
          <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-2">
            <AlertCircle className="w-8 h-8 text-white/50" />
          </div>
          <h2 className="text-xl font-bold">Planning Failed</h2>
          <p className="text-sm text-[--color-muted] max-w-sm">
            {planError}
          </p>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handlePlanDay}
            className="mt-2 px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all"
          >
            <RefreshCw className="w-4 h-4 inline-block mr-2" />
            Retry Planning
          </motion.button>
        </div>
      ) : todayPlannedTasks.length === 0 && !isLoading ? (
        /* Empty State */
        <div className="bg-[--color-card] border border-[--color-border] rounded-3xl p-12 text-center flex flex-col items-center justify-center gap-4 py-20">
          <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-2">
            <Sparkles className="w-8 h-8 text-white/40" />
          </div>
          <h2 className="text-xl font-bold">Intelligent Day Planner</h2>
          <p className="text-sm text-[--color-muted] max-w-sm">
            {candidateTasks.length > 0 
              ? `You have ${candidateTasks.length} active tasks waiting to be structured. Tap 'Plan My Day' to automatically build an optimal hour-by-hour timeline.`
              : "No tasks to plan for today — add some tasks or check their dates."}
          </p>
          {candidateTasks.length > 0 ? (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handlePlanDay}
              className="mt-2 px-6 py-3 bg-white text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-white/90 active:scale-98 shadow-md"
            >
              ✦ Plan My Day ({candidateTasks.length} tasks)
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/app/add')}
              className="mt-2 px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all"
            >
              + Add Task
            </motion.button>
          )}
        </div>
      ) : (
        /* Plan Content */
        <div className="flex flex-col gap-6">
          
          {/* Summary Banner */}
          <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-widest font-mono text-white/40">TODAY'S FORECAST</div>
              <h2 className="text-lg font-bold">
                {todayPlannedTasks.length} {todayPlannedTasks.length === 1 ? 'task' : 'tasks'} · ~{Math.round(totalFocusMinutes / 60 * 10) / 10} hrs of focused work today
              </h2>
              {firstActionTask && (
                <p className="text-sm text-[--color-muted] flex items-center gap-1.5 pt-0.5">
                  <Play className="w-3.5 h-3.5 text-white/60" />
                  <span>Start with: </span>
                  <span className="text-white font-semibold">{firstActionTask.title}</span>
                  <span>at</span>
                  <span className="text-white font-semibold font-mono">{formatTime(new Date(firstActionTask.scheduledTime!))}</span>
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button 
                onClick={handlePlanDay}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 uppercase tracking-wider shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Optimize</span>
              </button>
            </div>
          </div>

          {/* Extra Notes */}
          <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-5 group hover:border-white/20 transition-colors">
            <h3 className="text-xs uppercase tracking-widest font-mono text-white/40 mb-3 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5" />
              Day Planner Notes & Reminders
            </h3>
            <textarea
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Add weather alerts, location contexts, or time-block reminders..."
              className="w-full bg-white/5 hover:bg-white/10 focus:bg-white/10 border border-white/10 rounded-xl p-4 outline-none text-sm text-white/80 resize-y min-h-[80px] transition-all"
            />
          </div>

          {/* Vertical Timeline container */}
          <div className="bg-[--color-card] border border-[--color-border] rounded-3xl overflow-hidden relative flex flex-col">
            <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden max-h-[65vh] md:max-h-[75vh]">
              
              <div className="flex flex-col">
                {Array.from({ length: totalHours + 1 }).map((_, i) => {
                  const hour = startHour + i;
                  
                  let displayHour = hour;
                  if (displayHour >= 24) displayHour -= 24;
                  
                  const hourLabel = use24HourClock 
                    ? `${displayHour.toString().padStart(2, '0')}:00`
                    : `${displayHour > 12 ? displayHour - 12 : displayHour === 0 ? 12 : displayHour}:00 ${displayHour >= 12 ? 'PM' : 'AM'}`;
                  
                  const itemsInHour = getItemsForHour(hour);
                  
                  const currentHourOfDay = getHourOfDay(currentTime);
                  const isCurrentHour = currentHourOfDay === hour;

                  return (
                    <div key={hour} className="flex border-b border-white/[0.03] relative min-h-[56px] last:border-0">
                      {/* Hour Grid Labels Sidebar */}
                      <div className="w-16 shrink-0 pr-3 border-r border-white/5 flex items-start justify-end text-[10px] font-mono text-white/30 select-none pt-2.5">
                        {hourLabel}
                      </div>

                      {/* Right Grid Area */}
                      <div className="flex-1 pl-4 py-2 flex flex-col gap-2 relative">
                        {/* Moving Current Time Line */}
                        {isCurrentHour && (
                          <div 
                            className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                            style={{ top: `${(currentTime.getMinutes() / 60) * 100}%` }}
                          >
                            <div className="w-1.5 h-1.5 rounded-full bg-red-500 -ml-[4px] animate-pulse" />
                            <div className="flex-1 h-[1.5px] bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
                            <span className="absolute right-2 px-1.5 py-0.5 rounded bg-red-950 border border-red-500/30 text-[8px] font-mono font-bold text-red-400">
                              NOW
                            </span>
                          </div>
                        )}

                        {itemsInHour.map((item) => {
                          if (item.type === 'calendar') {
                            const evt = item.raw;
                            const startStr = evt.start?.dateTime || evt.start?.date;
                            const endStr = evt.end?.dateTime || evt.end?.date;
                            
                            return (
                              <div
                                key={item.id}
                                className="w-full bg-white/[0.01] border border-white/5 rounded-xl px-3 py-2 flex flex-col justify-between pointer-events-none select-none text-white/35 backdrop-blur-[1px] overflow-hidden"
                              >
                                <div className="flex justify-between items-start gap-2 min-w-0">
                                  <span className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 truncate">
                                    <CalendarIcon className="w-3.5 h-3.5 text-white/20 shrink-0" />
                                    {evt.summary || 'Busy Slot'}
                                  </span>
                                  <span className="text-[9px] font-mono shrink-0">
                                    {format(new Date(startStr), use24HourClock ? 'HH:mm' : 'h:mm')} – {format(new Date(endStr), use24HourClock ? 'HH:mm' : 'h:mm a')}
                                  </span>
                                </div>
                              </div>
                            );
                          }

                          if (item.type === 'commitment') {
                            const c = item.raw;
                            return (
                              <div
                                key={item.id}
                                className="w-full bg-white/[0.02] border border-white/5 hover:border-white/10 rounded-2xl p-3 flex items-center justify-between group/comm backdrop-blur-sm transition-all cursor-pointer"
                                onClick={() => {
                                  setEditingCommitment(c);
                                  setCommitmentTitle(c.title);
                                  const startD = new Date(c.startTime);
                                  const endD = new Date(c.endTime);
                                  setCommitmentStart(`${startD.getHours().toString().padStart(2, '0')}:${startD.getMinutes().toString().padStart(2, '0')}`);
                                  setCommitmentEnd(`${endD.getHours().toString().padStart(2, '0')}:${endD.getMinutes().toString().padStart(2, '0')}`);
                                  setIsCommitmentModalOpen(true);
                                }}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-white/5 text-white/60 flex items-center justify-center shrink-0">
                                    <Clock className="w-4 h-4 text-white/40" />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="font-bold text-xs sm:text-sm text-white/80 block truncate group-hover/comm:underline">
                                      {c.title}
                                    </span>
                                    <span className="text-[10px] font-mono text-white/35 block mt-0.5">
                                      Commitment · {format(new Date(c.startTime), use24HourClock ? 'HH:mm' : 'h:mm')} – {format(new Date(c.endTime), use24HourClock ? 'HH:mm' : 'h:mm a')}
                                    </span>
                                  </div>
                                </div>
                                
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteCommitment(c.id);
                                    setTimeout(() => {
                                      handlePlanDay();
                                    }, 50);
                                  }}
                                  className="w-6 h-6 rounded-lg bg-white/5 hover:bg-red-500/10 text-white/40 hover:text-red-500 flex items-center justify-center transition-all opacity-0 group-hover/comm:opacity-100 shrink-0"
                                  title="Delete commitment"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            );
                          }

                          if (item.type === 'break') {
                            const brk = item.raw;
                            return (
                              <div
                                key={item.id}
                                className="w-full bg-white/[0.01] border border-dashed border-white/5 rounded-2xl px-4 py-2 flex items-center justify-between text-white/40 select-none pointer-events-none"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white/20 animate-pulse" />
                                  <span className="text-[10px] font-mono font-medium tracking-wider uppercase">
                                    Break
                                  </span>
                                </div>
                                <span className="text-[9px] font-mono">
                                  {brk.durationMinutes}m duration · {format(new Date(brk.startTime), use24HourClock ? 'HH:mm' : 'h:mm')} – {format(new Date(brk.endTime), use24HourClock ? 'HH:mm' : 'h:mm a')}
                                </span>
                              </div>
                            );
                          }

                          if (item.type === 'task') {
                            const task = item.raw;
                            const IconComponent = CATEGORY_ICONS[task.category] || Sparkles;
                            const { isOverdue, isDueToday, isDueTomorrow, isUrgent } = getTaskStyles(task);
                            const isExpanded = expandedTaskId === task.id;

                            return (
                              <motion.div
                                layout="position"
                                key={task.id}
                                className={cn(
                                  "w-full rounded-2xl border transition-all duration-200 backdrop-blur-sm overflow-hidden bg-black/40",
                                  isExpanded ? "p-4 border-white/20 shadow-2xl" : "p-3 border-white/5 hover:border-white/10"
                                )}
                              >
                                {/* Header / Clickable Compact Area */}
                                <div 
                                  className="flex items-center justify-between gap-3 w-full cursor-pointer"
                                  onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-white/5 text-white/70">
                                      <IconComponent className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        {isUrgent && (
                                          <div className="text-red-500 animate-pulse shrink-0" title="Urgent Task">
                                            <AlertCircle className="w-3.5 h-3.5 fill-red-500/10" />
                                          </div>
                                        )}
                                        <h3 className="font-bold text-xs sm:text-sm text-white truncate">
                                          {task.title}
                                        </h3>
                                        {isOverdue && (
                                          <span className="text-[8px] font-mono text-red-500 bg-red-500/10 px-1 py-0.2 rounded font-extrabold shrink-0 uppercase">
                                            OVERDUE
                                          </span>
                                        )}
                                        {isDueToday && (
                                          <span className="text-[8px] font-mono text-red-500 bg-red-500/10 px-1 py-0.2 rounded font-extrabold shrink-0 uppercase">
                                            TODAY
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 text-[10px] text-white/40 mt-0.5">
                                        <span className="font-mono text-white/50 text-[9px] sm:text-[10px]">
                                          {formatTimeRange(task.scheduledTime, task.estimatedEffortMinutes)}
                                        </span>
                                        <span>·</span>
                                        <span>{task.estimatedEffortMinutes}m focus</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="hidden sm:inline-block text-[9px] text-white/30 uppercase font-mono tracking-wider">
                                      {task.category}
                                    </span>
                                    {/* Complete button */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCompleteTask(task.id);
                                      }}
                                      className="w-6 h-6 rounded-full bg-white/5 hover:bg-white text-white hover:text-black border border-white/10 flex items-center justify-center transition-all active:scale-90"
                                      title="Complete task"
                                    >
                                      <Check className="w-3 h-3 stroke-[3]" />
                                    </button>
                                  </div>
                                </div>

                                {/* Expanded Inline Body */}
                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: "auto", opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                                      className="overflow-hidden mt-3 pt-3 border-t border-white/5 space-y-4"
                                    >
                                      {/* Why Scheduled */}
                                      {task.planReason && (
                                        <div className="bg-white/[0.01] border border-white/5 rounded-xl p-3">
                                          <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block mb-1">CLUTCH STRATEGY</span>
                                          <p className="text-xs text-white/80 leading-relaxed">
                                            ✦ {task.planReason}
                                          </p>
                                        </div>
                                      )}

                                      {/* Heads Up */}
                                      {task.preppedSections && task.preppedSections.some(s => s.heading.toLowerCase().includes('heads up') || s.heading.toLowerCase().includes('good to know')) && (
                                        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                                          <span className="text-[9px] font-mono text-[--color-muted] uppercase tracking-widest block mb-1">HEADS UP</span>
                                          {task.preppedSections
                                            .filter(s => s.heading.toLowerCase().includes('heads up') || s.heading.toLowerCase().includes('good to know'))
                                            .map((s, sIdx) => (
                                              <div key={sIdx} className="text-xs text-white/70 leading-relaxed">
                                                <p>{s.content}</p>
                                              </div>
                                            ))}
                                        </div>
                                      )}

                                      {/* Prep Summary / Action */}
                                      {task.whatClutchDid && (
                                        <div className="bg-white/[0.01] border border-white/5 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                          <div className="min-w-0">
                                            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block mb-1">CLUTCH PREP</span>
                                            <p className="text-xs text-white/90 font-medium">
                                              {task.whatClutchDid}
                                            </p>
                                          </div>
                                          {task.oneTapActionLabel && (
                                            <button
                                              type="button"
                                              onClick={() => navigate(`/app/task/${task.id}`)}
                                              className="px-3 py-1.5 bg-white text-black hover:bg-white/90 rounded-lg text-xs font-bold transition-all whitespace-nowrap self-start sm:self-center"
                                            >
                                              {task.oneTapActionLabel}
                                            </button>
                                          )}
                                        </div>
                                      )}

                                      {/* Metadata Grid */}
                                      {Object.keys(task.details || {}).length > 0 && (
                                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/[0.005] border border-white/5 p-3 rounded-xl">
                                          {Object.entries(task.details).map(([k, v]) => {
                                            if (!v) return null;
                                            const val = v as string;
                                            return (
                                              <div key={k} className="flex flex-col">
                                                <span className="text-white/20 uppercase font-mono text-[8px] tracking-wider">{k}</span>
                                                <span className="text-white/80 font-medium truncate" title={val}>{val}</span>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}

                                      {/* Footer of Expanded Card */}
                                      <div className="flex justify-between items-center pt-2 text-[10px] text-white/40 border-t border-white/[0.03]">
                                        <div className="flex gap-2">
                                          <span className="px-1.5 py-0.5 rounded bg-white/5 font-mono text-[8px] tracking-wider uppercase text-white/50">{task.type}</span>
                                          <span className="px-1.5 py-0.5 rounded bg-white/5 font-mono text-[8px] tracking-wider uppercase text-white/50">{task.intensity}</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => navigate(`/app/task/${task.id}`)}
                                          className="text-[--color-muted] hover:text-white flex items-center gap-1 font-semibold transition-colors"
                                        >
                                          <span>Open full detail</span>
                                          <ChevronRight className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            );
                          }

                          return null;
                        })}

                        {itemsInHour.length === 0 && (
                          <div className="h-6 flex items-center text-[10px] text-white/10 italic">
                            No scheduled events
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
          
          {/* Overflow Section */}
          {overflowTasks.length > 0 && (
            <div className="bg-[--color-card] border border-[--color-border] rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
              <div>
                <h3 className="text-md font-bold text-white/90 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-white/50" />
                  Couldn't Fit Today (Overflow)
                </h3>
                <p className="text-xs text-[--color-muted] mt-1">
                  These tasks couldn't be scheduled within waking hours without overlapping busy blocks. Do them tomorrow or clear some time.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {overflowTasks.map((task) => {
                  const IconComponent = CATEGORY_ICONS[task.category] || Sparkles;
                  return (
                    <div 
                      key={task.id}
                      onClick={() => navigate(`/app/task/${task.id}`)}
                      className="bg-black/30 border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between gap-3 hover:border-white/15 cursor-pointer transition-all"
                    >
                      <div className="flex gap-2.5 items-start">
                        <div className="w-7 h-7 rounded-lg bg-white/5 text-white/60 flex items-center justify-center shrink-0">
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-white tracking-tight truncate">
                            {task.title}
                          </h4>
                          <p className="text-[10px] text-white/40 mt-1 line-clamp-2">
                            {task.planReason || "Postponed due to scheduled conflicts."}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center border-t border-white/[0.03] pt-2 mt-1 select-none">
                        <span className="text-[9px] font-mono text-white/30 uppercase tracking-wider">
                          {task.estimatedEffortMinutes}m focus
                        </span>
                        
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCompleteTask(task.id);
                          }}
                          className="text-[10px] font-bold text-white/60 hover:text-white flex items-center gap-1 transition-all"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Done</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      )}

      {/* Commitment Modal */}
      <AnimatePresence>
        {isCommitmentModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-[#0d0d0d] border border-white/10 rounded-3xl w-full max-w-md p-6 overflow-hidden relative shadow-[0_0_50px_rgba(0,0,0,0.8)]"
            >
              <h3 className="text-xl font-bold text-white mb-2 tracking-tight">
                {editingCommitment ? "Edit Commitment" : "Add Commitment"}
              </h3>
              <p className="text-xs text-[--color-muted] mb-5">
                Block out time on your schedule. Tasks will be scheduled around this commitment.
              </p>

              <form onSubmit={(e) => {
                e.preventDefault();
                if (!commitmentTitle.trim()) return;

                const [startH, startM] = commitmentStart.split(':').map(Number);
                const [endH, endM] = commitmentEnd.split(':').map(Number);

                const todayStart = new Date();
                todayStart.setHours(startH, startM, 0, 0);

                const todayEnd = new Date();
                todayEnd.setHours(endH, endM, 0, 0);

                if (todayEnd.getTime() <= todayStart.getTime()) {
                  todayEnd.setDate(todayEnd.getDate() + 1);
                }

                if (editingCommitment) {
                  updateCommitment(editingCommitment.id, {
                    title: commitmentTitle.trim(),
                    startTime: todayStart.toISOString(),
                    endTime: todayEnd.toISOString()
                  });
                } else {
                  addCommitment({
                    id: crypto.randomUUID(),
                    title: commitmentTitle.trim(),
                    startTime: todayStart.toISOString(),
                    endTime: todayEnd.toISOString()
                  });
                }

                setIsCommitmentModalOpen(false);
                setCommitmentTitle('');
                
                setTimeout(() => {
                  handlePlanDay();
                }, 100);
              }}
              className="space-y-4"
              >
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1.5">
                    Commitment Name
                  </label>
                  <input
                    type="text"
                    required
                    value={commitmentTitle}
                    onChange={(e) => setCommitmentTitle(e.target.value)}
                    placeholder="e.g. Family function, Dentist appointment"
                    className="w-full bg-white/5 border border-white/10 focus:border-white/20 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-0 placeholder:text-white/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1.5">
                      Start Time
                    </label>
                    <input
                      type="time"
                      required
                      value={commitmentStart}
                      onChange={(e) => setCommitmentStart(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-white/20 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-0 [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1.5">
                      End Time
                    </label>
                    <input
                      type="time"
                      required
                      value={commitmentEnd}
                      onChange={(e) => setCommitmentEnd(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-white/20 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-0 [color-scheme:dark]"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsCommitmentModalOpen(false)}
                    className="flex-1 px-4 py-3 border border-white/10 rounded-xl text-xs font-bold text-white/60 hover:text-white hover:bg-white/5 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-3 bg-white text-black rounded-xl text-xs font-extrabold hover:bg-white/90 transition-all uppercase tracking-wider"
                  >
                    Save
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
