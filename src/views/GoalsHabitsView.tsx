import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Target, 
  Flame, 
  Calendar, 
  Plus, 
  Trash2, 
  Check, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  AlertCircle, 
  Clock, 
  Award, 
  Bell, 
  Zap, 
  Percent, 
  Activity,
  Sparkles,
  Edit3,
  Loader2
} from 'lucide-react';
import { useStore } from '../store';
import { GoalProgressRing } from '../components/GoalProgressRing';
import { HabitIcon } from '../components/HabitIcon';
import type { Habit, Goal, Milestone, HabitFrequency } from '../types';

// Helper to determine goal progress percentage and stats
function getGoalProgress(goal: Goal, tasks: any[], habits: Habit[]): {
  percentage: number;
  completedItems: number;
  totalItems: number;
  pace: 'ON_TRACK' | 'BEHIND';
} {
  const linkedT = tasks.filter(t => goal.linkedTasks?.includes(t.id));
  const linkedH = habits.filter(h => goal.linkedHabits?.includes(h.id));
  
  let completedCount = 0;
  let totalCount = 0;
  
  // Milestones
  if (goal.milestones && goal.milestones.length > 0) {
    totalCount += goal.milestones.length;
    completedCount += goal.milestones.filter(m => m.completed).length;
  }
  
  // Linked tasks
  if (linkedT.length > 0) {
    totalCount += linkedT.length;
    completedCount += linkedT.filter(t => t.status === 'DONE').length;
  }
  
  // Linked habits
  if (linkedH.length > 0) {
    totalCount += linkedH.length;
    // Count as completed if current streak > 0
    completedCount += linkedH.filter(h => h.streak > 0).length;
  }
  
  if (totalCount === 0) {
    if (goal.targetValue && goal.targetValue > 0) {
      const pct = Math.min(100, Math.round(((goal.currentValue || 0) / goal.targetValue) * 100));
      return {
        percentage: pct,
        completedItems: goal.currentValue || 0,
        totalItems: goal.targetValue,
        pace: 'ON_TRACK'
      };
    }
    return { percentage: 0, completedItems: 0, totalItems: 0, pace: 'ON_TRACK' };
  }
  
  const percentage = Math.round((completedCount / totalCount) * 100);
  
  // Pace determination:
  const created = new Date(goal.createdAt).getTime();
  const deadline = new Date(goal.deadline).getTime();
  const now = Date.now();
  
  let pace: 'ON_TRACK' | 'BEHIND' = 'ON_TRACK';
  if (deadline > created && now > created) {
    const totalDuration = deadline - created;
    const elapsedDuration = now - created;
    const expectedProgress = Math.min(100, (elapsedDuration / totalDuration) * 100);
    if (percentage < expectedProgress - 15) { // 15% buffer
      pace = 'BEHIND';
    }
  }
  
  return {
    percentage,
    completedItems: completedCount,
    totalItems: totalCount,
    pace
  };
}

// Format days remaining
function getDaysRemaining(deadlineStr: string): { text: string; isOverdue: boolean } {
  const diffTime = new Date(deadlineStr).getTime() - Date.now();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { text: `${Math.abs(diffDays)} days overdue`, isOverdue: true };
  }
  return { text: `${diffDays} days remaining`, isOverdue: false };
}

export default function GoalsHabitsView() {
  const store = useStore();
  const { habits, goals, tasks } = store;
  
  // View states
  const [activeTab, setActiveTab] = useState<'habits' | 'goals'>('habits');
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  
  // Habit form modal
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [habitName, setHabitName] = useState('');
  const [habitIcon, setHabitIcon] = useState('target');
  const [habitFreq, setHabitFreq] = useState<HabitFrequency>('DAILY');
  const [habitWeekdays, setHabitWeekdays] = useState<number[]>([]); // 1-5 Mon-Fri, etc
  const [timesPerWeek, setTimesPerWeek] = useState(3);
  const [habitTime, setHabitTime] = useState('');
  const [linkToAlerts, setLinkToAlerts] = useState(true);
  const [linkedGoalId, setLinkedGoalId] = useState('');
  
  // Goal form modal
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [goalTargetValue, setGoalTargetValue] = useState('');
  const [goalCurrentValue, setGoalCurrentValue] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [linkedTasksList, setLinkedTasksList] = useState<string[]>([]);
  const [linkedHabitsList, setLinkedHabitsList] = useState<string[]>([]);

  // AI Quick-Fill States
  const [habitAiInput, setHabitAiInput] = useState('');
  const [isHabitAiLoading, setIsHabitAiLoading] = useState(false);
  const [habitAiError, setHabitAiError] = useState('');
  const [habitAiSuccess, setHabitAiSuccess] = useState(false);

  const [goalAiInput, setGoalAiInput] = useState('');
  const [isGoalAiLoading, setIsGoalAiLoading] = useState(false);
  const [goalAiError, setGoalAiError] = useState('');
  const [goalAiSuccess, setGoalAiSuccess] = useState(false);

  const handleHabitAiParse = async () => {
    if (!habitAiInput.trim()) return;
    setIsHabitAiLoading(true);
    setHabitAiError('');
    setHabitAiSuccess(false);

    try {
      const res = await fetch('/api/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: habitAiInput,
          captureType: 'habit',
          currentTime: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      });
      const data = await res.json();
      if (data.error) {
        setHabitAiError(data.error);
      } else if (data.habit) {
        const h = data.habit;
        if (h.name) setHabitName(h.name);
        if (h.icon) setHabitIcon(h.icon);
        if (h.frequency) setHabitFreq(h.frequency as HabitFrequency);
        if (h.weekdays) setHabitWeekdays(h.weekdays);
        if (h.timesPerWeek) setTimesPerWeek(h.timesPerWeek);
        if (h.targetTime) setHabitTime(h.targetTime);
        if (h.linkToAlerts !== undefined) setLinkToAlerts(h.linkToAlerts !== false);
        setHabitAiSuccess(true);
      } else {
        setHabitAiError("Failed to parse habit details.");
      }
    } catch (err: any) {
      console.error(err);
      setHabitAiError("Network/API error parsing input.");
    } finally {
      setIsHabitAiLoading(false);
    }
  };

  const handleGoalAiParse = async () => {
    if (!goalAiInput.trim()) return;
    setIsGoalAiLoading(true);
    setGoalAiError('');
    setGoalAiSuccess(false);

    try {
      const res = await fetch('/api/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: goalAiInput,
          captureType: 'goal',
          currentTime: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      });
      const data = await res.json();
      if (data.error) {
        setGoalAiError(data.error);
      } else if (data.goal) {
        const g = data.goal;
        if (g.title) setGoalTitle(g.title);
        if (g.description) setGoalDesc(g.description);
        if (g.deadline) {
          const dateOnly = g.deadline.split('T')[0];
          setGoalDeadline(dateOnly);
        }
        if (g.targetValue !== undefined) setGoalTargetValue(String(g.targetValue));
        if (g.currentValue !== undefined) setGoalCurrentValue(String(g.currentValue));
        if (g.milestones) {
          setMilestonesText(g.milestones.join('\n'));
        }
        setGoalAiSuccess(true);
      } else {
        setGoalAiError("Failed to parse goal details.");
      }
    } catch (err: any) {
      console.error(err);
      setGoalAiError("Network/API error parsing input.");
    } finally {
      setIsGoalAiLoading(false);
    }
  };

  // Simple local date string "YYYY-MM-DD"
  const getTodayStr = () => new Date().toISOString().split('T')[0];
  const todayStr = getTodayStr();

  // Handle Habit creation
  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;

    const newHabit: Habit = {
      id: `habit-${Date.now()}`,
      name: habitName,
      icon: habitIcon,
      frequency: habitFreq,
      weekdays: habitFreq === 'WEEKDAYS' ? habitWeekdays : undefined,
      timesPerWeek: habitFreq === 'WEEKLY_COUNT' ? timesPerWeek : undefined,
      targetTime: habitTime || null,
      linkToAlerts,
      streak: 0,
      bestStreak: 0,
      history: {},
      linkedGoalId: linkedGoalId || null,
      createdAt: new Date().toISOString()
    };

    store.addHabit(newHabit);
    
    // If goal is linked, update goal's habits list too
    if (linkedGoalId) {
      const g = goals.find(goal => goal.id === linkedGoalId);
      if (g) {
        store.updateGoal(linkedGoalId, {
          linkedHabits: [...(g.linkedHabits || []), newHabit.id]
        });
      }
    }

    // Reset and close
    setHabitName('');
    setHabitIcon('target');
    setHabitFreq('DAILY');
    setHabitWeekdays([]);
    setTimesPerWeek(3);
    setHabitTime('');
    setLinkToAlerts(true);
    setLinkedGoalId('');
    setHabitAiInput('');
    setHabitAiError('');
    setHabitAiSuccess(false);
    setIsHabitModalOpen(false);
  };

  // Handle Goal creation
  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || !goalDeadline) return;

    // Parse milestones
    const milestones: Milestone[] = milestonesText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map((line, idx) => ({
        id: `milestone-${Date.now()}-${idx}`,
        title: line,
        completed: false
      }));

    const newGoal: Goal = {
      id: `goal-${Date.now()}`,
      title: goalTitle,
      description: goalDesc,
      deadline: goalDeadline,
      targetValue: goalTargetValue ? Number(goalTargetValue) : undefined,
      currentValue: goalCurrentValue ? Number(goalCurrentValue) : undefined,
      milestones,
      linkedTasks: linkedTasksList,
      linkedHabits: linkedHabitsList,
      createdAt: new Date().toISOString()
    };

    store.addGoal(newGoal);

    // Reset and close
    setGoalTitle('');
    setGoalDesc('');
    setGoalDeadline('');
    setGoalTargetValue('');
    setGoalCurrentValue('');
    setMilestonesText('');
    setLinkedTasksList([]);
    setLinkedHabitsList([]);
    setGoalAiInput('');
    setGoalAiError('');
    setGoalAiSuccess(false);
    setIsGoalModalOpen(false);
  };

  // Toggle Weekday Selection
  const toggleWeekday = (day: number) => {
    if (habitWeekdays.includes(day)) {
      setHabitWeekdays(habitWeekdays.filter(d => d !== day));
    } else {
      setHabitWeekdays([...habitWeekdays, day]);
    }
  };

  // Heatmap rendering: past 14 days
  const renderPast14Days = (habit: Habit) => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const isCompleted = !!habit.history[dateKey];
      
      const dayName = d.toLocaleDateString('en-US', { weekday: 'narrow' });
      days.push({ dateKey, isCompleted, dayName });
    }

    return (
      <div className="flex items-center gap-1.5 mt-2">
        {days.map((day, idx) => (
          <div key={idx} className="flex flex-col items-center gap-1">
            <motion.div
              whileHover={{ scale: 1.2 }}
              className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold border transition-all ${
                day.isCompleted 
                  ? "bg-white text-black border-white shadow-[0_0_8px_rgba(255,255,255,0.4)]" 
                  : "bg-black/40 text-white/40 border-white/10 hover:border-white/20"
              }`}
              title={day.dateKey}
            >
              {day.isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : ""}
            </motion.div>
            <span className="text-[8px] font-mono font-medium text-white/30 uppercase">{day.dayName}</span>
          </div>
        ))}
      </div>
    );
  };

  // Calculate habit consistency (over last 30 days)
  const getConsistency = (habit: Habit) => {
    let completedCount = 0;
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      if (habit.history[dateKey]) completedCount++;
    }
    return Math.round((completedCount / 30) * 100);
  };

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 flex flex-col min-h-0 animate-fade-in relative pb-16">
      
      {/* Header Block */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
            <Target className="w-8 h-8 text-white stroke-[2.5]" />
            Goals & Habits
          </h1>
          <p className="text-xs text-white/40 mt-1.5 uppercase tracking-wider font-mono">
            Systematic consistency • Future architectural vision
          </p>
        </div>

        {/* Create Buttons */}
        <div className="flex items-center gap-2">
          {activeTab === 'habits' ? (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsHabitModalOpen(true)}
              className="bg-white text-black font-extrabold text-xs px-4 py-2.5 rounded-xl uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-white/5 border border-white"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              New Habit
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsGoalModalOpen(true)}
              className="bg-white text-black font-extrabold text-xs px-4 py-2.5 rounded-xl uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-white/5 border border-white"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              New Goal
            </motion.button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-[#121212] p-1 rounded-xl border border-white/5 mb-6 max-w-xs shrink-0">
        <button
          onClick={() => setActiveTab('habits')}
          className={`flex-1 text-center py-2 text-xs font-extrabold uppercase tracking-widest rounded-lg transition-all ${
            activeTab === 'habits'
              ? 'bg-white text-black font-black'
              : 'text-white/50 hover:text-white'
          }`}
        >
          Habits
        </button>
        <button
          onClick={() => setActiveTab('goals')}
          className={`flex-1 text-center py-2 text-xs font-extrabold uppercase tracking-widest rounded-lg transition-all ${
            activeTab === 'goals'
              ? 'bg-white text-black font-black'
              : 'text-white/50 hover:text-white'
          }`}
        >
          Goals
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'habits' ? (
            <motion.div
              key="habits-tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {habits.length === 0 ? (
                <div className="col-span-full py-16 text-center border border-dashed border-white/10 rounded-2xl bg-[#080808]">
                  <Activity className="w-10 h-10 text-white/20 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white/60">No recurring habits set up yet.</p>
                  <p className="text-xs text-white/30 mt-1 max-w-sm mx-auto">
                    Create small, repetitive behaviors that trigger alerts and track your daily streaks.
                  </p>
                </div>
              ) : (
                habits.map((habit) => {
                  const isDoneToday = !!habit.history[todayStr];
                  const consistency = getConsistency(habit);
                  
                  // Check if streak was reset (i.e. streak reset date is today or yesterday and current streak is 0)
                  const showStreakReset = habit.streak === 0 && habit.streakResetDate && (
                    new Date().getTime() - new Date(habit.streakResetDate).getTime() < 36 * 60 * 60 * 1000
                  );

                  return (
                    <motion.div
                      key={habit.id}
                      layout
                      className="bg-[#0D0D0D] border border-white/5 rounded-2xl p-5 hover:border-white/10 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="p-2 bg-white/5 rounded-xl border border-white/5 flex items-center justify-center">
                            <HabitIcon icon={habit.icon} className="w-5 h-5 text-white" />
                          </span>
                          <div>
                            <h3 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                              {habit.name}
                              {habit.isDemo && (
                                <span className="text-[8px] font-mono font-bold bg-white/10 text-white/60 px-1 py-0.5 rounded uppercase">
                                  DEMO
                                </span>
                              )}
                            </h3>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-mono text-white/40 uppercase tracking-wide">
                                {habit.frequency === 'DAILY' ? 'Daily' : habit.frequency === 'WEEKDAYS' ? 'Weekdays' : `${habit.timesPerWeek}x / week`}
                              </span>
                              {habit.targetTime && (
                                <>
                                  <span className="text-[10px] text-white/20">•</span>
                                  <span className="text-[10px] font-mono text-white/40 flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-white/40" />
                                    {habit.targetTime}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Complete Check-off Switcher */}
                        <motion.button
                          whileTap={{ scale: 0.85 }}
                          onClick={() => {
                            if (navigator.vibrate) navigator.vibrate(15);
                            store.toggleHabitToday(habit.id, todayStr);
                          }}
                          className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all ${
                            isDoneToday
                              ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.4)]"
                              : "bg-black/30 text-white/40 border-white/10 hover:border-white/20"
                          }`}
                        >
                          <Check className={`w-5 h-5 stroke-[3] ${isDoneToday ? 'scale-110' : 'scale-90'}`} />
                        </motion.button>
                      </div>

                      {/* Heatmap & Consistency Grid */}
                      <div className="border-t border-white/5 pt-3">
                        <div className="flex items-center justify-between text-[10px] font-mono text-white/40 uppercase tracking-wide mb-2">
                          <span>Consistency (30d)</span>
                          <span className="text-white font-bold">{consistency}%</span>
                        </div>
                        {renderPast14Days(habit)}
                      </div>

                      {/* Streaks row */}
                      <div className="flex items-center justify-between border-t border-white/5 pt-3">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1">
                            <Flame className={`w-4 h-4 ${habit.streak > 0 ? 'text-white' : 'text-white/30 animate-pulse'}`} />
                            <span className="text-xs font-mono font-bold text-white">
                              {habit.streak} streak
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-white/30 uppercase">
                            Best: <span className="text-white font-bold">{habit.bestStreak}</span>
                          </div>
                        </div>

                        {/* Streak broken custom red notification */}
                        {showStreakReset && (
                          <div className="flex items-center gap-1 bg-red-950/40 border border-red-500/20 text-red-500 px-2 py-0.5 rounded-lg text-[9px] font-mono uppercase font-bold animate-pulse">
                            <AlertCircle className="w-3 h-3 text-red-500" />
                            Streak reset
                          </div>
                        )}

                        <button
                          onClick={() => store.deleteHabit(habit.id)}
                          className="p-1 text-white/20 hover:text-red-500 hover:bg-red-950/20 rounded transition-all"
                          title="Delete habit"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </motion.div>
          ) : (
            <motion.div
              key="goals-tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {goals.length === 0 ? (
                <div className="col-span-full py-16 text-center border border-dashed border-white/10 rounded-2xl bg-[#080808]">
                  <Award className="w-10 h-10 text-white/20 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white/60">No active goals yet.</p>
                  <p className="text-xs text-white/30 mt-1 max-w-sm mx-auto">
                    Define high-level quarterly visions and connect tasks/habits to drive automated progress meters.
                  </p>
                </div>
              ) : (
                goals.map((goal) => {
                  const { percentage, completedItems, totalItems, pace } = getGoalProgress(goal, tasks, habits);
                  const { text: timeRemainingText, isOverdue } = getDaysRemaining(goal.deadline);

                  return (
                    <motion.div
                      key={goal.id}
                      layout
                      whileHover={{ scale: 1.01 }}
                      className="bg-[#0D0D0D] border border-white/5 rounded-2xl p-5 hover:border-white/10 transition-all flex flex-col justify-between cursor-pointer"
                      onClick={() => setSelectedGoal(goal)}
                    >
                      <div>
                        {/* Header info */}
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                              {goal.title}
                              {goal.isDemo && (
                                <span className="text-[8px] font-mono font-bold bg-white/10 text-white/60 px-1 py-0.5 rounded uppercase">
                                  DEMO
                                </span>
                              )}
                            </h3>
                            <p className="text-xs text-white/50 line-clamp-2 mt-1 font-medium leading-relaxed">
                              {goal.description}
                            </p>
                          </div>

                          {/* Progress ring or percentage */}
                          <GoalProgressRing percentage={percentage} />
                        </div>

                        {/* Progress bar line */}
                        <div className="mt-4">
                          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ duration: 0.5, ease: 'easeOut' }}
                              className="h-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                            />
                          </div>
                          <div className="flex items-center justify-between mt-1.5 text-[9px] font-mono text-white/40 uppercase tracking-wide">
                            <span>Progress ({completedItems}/{totalItems} items)</span>
                            <span className={pace === 'BEHIND' ? 'text-red-500 font-bold' : 'text-white/60'}>
                              {pace === 'BEHIND' ? 'BEHIND PACE' : 'ON TRACK'}
                            </span>
                          </div>
                        </div>

                        {/* Milestone preview info */}
                        {goal.milestones && goal.milestones.length > 0 && (
                          <div className="mt-4 space-y-1.5 border-t border-white/5 pt-3">
                            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block">
                              Key Milestones
                            </span>
                            {goal.milestones.slice(0, 2).map((milestone) => (
                              <div key={milestone.id} className="flex items-center gap-2 text-xs text-white/60">
                                <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                  milestone.completed 
                                    ? "bg-white border-white text-black" 
                                    : "border-white/20"
                                }`}>
                                  {milestone.completed && <Check className="w-2.5 h-2.5 stroke-[4]" />}
                                </div>
                                <span className={`truncate text-xs ${milestone.completed ? 'line-through text-white/30' : ''}`}>
                                  {milestone.title}
                                </span>
                              </div>
                            ))}
                            {goal.milestones.length > 2 && (
                              <span className="text-[10px] text-white/30 italic block pt-0.5">
                                + {goal.milestones.length - 2} more milestones
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer Info */}
                      <div className="flex items-center justify-between border-t border-white/5 pt-3 mt-4 text-[10px] font-mono text-white/40">
                        <span className={`flex items-center gap-1 ${isOverdue ? 'text-red-500 font-bold' : ''}`}>
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          {timeRemainingText}
                        </span>
                        
                        <span className="flex items-center gap-1 font-bold text-white/70 group hover:text-white">
                          Details
                          <ChevronRight className="w-3 h-3 stroke-[2.5]" />
                        </span>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Goal Detail Slider Drawer */}
      <AnimatePresence>
        {selectedGoal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedGoal(null)}
              className="fixed inset-0 bg-black z-50 pointer-events-auto"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[#080808] border-l border-white/10 p-6 z-50 shadow-2xl flex flex-col justify-between overflow-y-auto"
            >
              <div>
                {/* Drawer Header */}
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
                      Goal Detail Vision
                    </span>
                    <h2 className="text-xl font-extrabold text-white mt-1">
                      {selectedGoal.title}
                    </h2>
                  </div>
                  <button
                    onClick={() => setSelectedGoal(null)}
                    className="p-1.5 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                {/* Description */}
                {selectedGoal.description && (
                  <p className="text-xs text-white/60 mb-6 font-medium leading-relaxed bg-white/[0.02] p-3 rounded-xl border border-white/5">
                    {selectedGoal.description}
                  </p>
                )}

                {/* Progress Visual Graph representation */}
                <div className="mb-6">
                  <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest block mb-2">
                    Vision Achievement Meter
                  </span>
                  {(() => {
                    const { percentage, completedItems, totalItems, pace } = getGoalProgress(selectedGoal, tasks, habits);
                    return (
                      <div className="bg-[#0D0D0D] border border-white/5 rounded-2xl p-4 flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <span className="text-[10px] font-mono text-white/40 block uppercase">
                            {completedItems} of {totalItems} milestones complete
                          </span>
                          <div className="flex items-center gap-1.5 mt-2">
                            <span className={`w-1.5 h-1.5 rounded-full ${pace === 'BEHIND' ? 'bg-red-500 animate-pulse' : 'bg-white animate-pulse'}`} />
                            <span className="text-[9px] font-mono font-bold text-white uppercase tracking-wider">
                              {pace === 'BEHIND' ? 'BEHIND pace' : 'ON TRACK'}
                            </span>
                          </div>
                        </div>
                        <GoalProgressRing percentage={percentage} size={54} strokeWidth={4} />
                      </div>
                    );
                  })()}
                </div>

                {/* Milestones checklist */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">
                      Milestones
                    </span>
                  </div>
                  {selectedGoal.milestones && selectedGoal.milestones.length > 0 ? (
                    <div className="space-y-2">
                      {selectedGoal.milestones.map((milestone) => (
                        <div
                          key={milestone.id}
                          onClick={() => store.toggleMilestone(selectedGoal.id, milestone.id)}
                          className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/5 cursor-pointer transition-colors"
                        >
                          <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                            milestone.completed 
                              ? "bg-white border-white text-black" 
                              : "border-white/20"
                          }`}>
                            {milestone.completed && <Check className="w-2.5 h-2.5 stroke-[4]" />}
                          </div>
                          <span className={`text-xs ${milestone.completed ? 'line-through text-white/30' : 'text-white'}`}>
                            {milestone.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-white/30 italic">No milestones set up for this goal.</p>
                  )}
                </div>

                {/* Linked Habits and Tasks */}
                <div className="mb-6">
                  <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest block mb-2">
                    Linked Habits & Tasks
                  </span>
                  {(() => {
                    const linkedT = tasks.filter(t => selectedGoal.linkedTasks?.includes(t.id));
                    const linkedH = habits.filter(h => selectedGoal.linkedHabits?.includes(h.id));

                    if (linkedT.length === 0 && linkedH.length === 0) {
                      return <p className="text-xs text-white/30 italic">No tasks or habits linked to this goal.</p>;
                    }

                    return (
                      <div className="space-y-1.5">
                        {linkedH.map(h => (
                          <div key={h.id} className="flex items-center justify-between text-xs text-white/60 p-2.5 bg-black rounded-lg border border-white/5">
                            <span className="flex items-center gap-2">
                              <HabitIcon icon={h.icon || 'default'} className="w-3.5 h-3.5 text-white/70" />
                              <span className="font-semibold">{h.name}</span>
                            </span>
                            <span className="text-[9px] font-mono text-white/40 uppercase tracking-wide">
                              Habit (Streak: {h.streak})
                            </span>
                          </div>
                        ))}
                        {linkedT.map(t => (
                          <div key={t.id} className="flex items-center justify-between text-xs text-white/60 p-2.5 bg-black rounded-lg border border-white/5">
                            <span className="truncate font-semibold">{t.title}</span>
                            <span className="text-[9px] font-mono text-white/40 uppercase tracking-wide">
                              Task ({t.status})
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Action operations */}
              <div className="border-t border-white/5 pt-4 flex items-center justify-between">
                <button
                  onClick={() => {
                    store.deleteGoal(selectedGoal.id);
                    setSelectedGoal(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-red-950/20 border border-red-500/20 text-red-500 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-red-950/40 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Goal
                </button>

                <div className="text-[10px] font-mono text-white/40 uppercase">
                  Created {new Date(selectedGoal.createdAt).toLocaleDateString()}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* NEW HABIT MODAL */}
      <AnimatePresence>
        {isHabitModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHabitModalOpen(false)}
              className="fixed inset-0 bg-black"
            />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0B0B0B] border border-white/10 rounded-2xl w-full max-w-md p-6 z-10 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-base text-white uppercase tracking-wider">
                  Create Habit
                </h3>
                <button
                  onClick={() => setIsHabitModalOpen(false)}
                  className="p-1 rounded bg-white/5 text-white/50 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateHabit} className="space-y-4">
                {/* AI Quick-Fill Section */}
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-2 mb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                      <span className="text-[10px] font-mono font-bold text-white uppercase tracking-wider">AI Quick Fill</span>
                    </div>
                    <span className="text-[9px] font-mono text-white/30 uppercase">Powered by Gemini</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={habitAiInput}
                      onChange={e => setHabitAiInput(e.target.value)}
                      placeholder="e.g. run 5k every morning at 7:30 AM"
                      className="flex-1 bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-white/20 transition-colors placeholder:text-white/20 text-white"
                    />
                    <button
                      type="button"
                      onClick={handleHabitAiParse}
                      disabled={isHabitAiLoading || !habitAiInput.trim()}
                      className="bg-white text-black font-extrabold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider hover:bg-white/90 disabled:bg-white/10 disabled:text-white/30 transition-all flex items-center gap-1 shrink-0"
                    >
                      {isHabitAiLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        "Parse"
                      )}
                    </button>
                  </div>
                  {habitAiError && <p className="text-[9px] text-red-400 font-mono">{habitAiError}</p>}
                  {habitAiSuccess && <p className="text-[9px] text-white/60 font-mono">✦ Filled form below! Review and confirm.</p>}
                </div>

                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Habit Name
                  </label>
                  <input
                    type="text"
                    required
                    value={habitName}
                    onChange={e => setHabitName(e.target.value)}
                    placeholder="e.g. Read 15 mins, Pushups, Hydrate..."
                    className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Icon Category
                    </label>
                    <select
                      value={habitIcon}
                      onChange={e => setHabitIcon(e.target.value)}
                      className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors text-white font-mono uppercase tracking-wider"
                    >
                      {![ 'target', 'hydration', 'fitness', 'coding', 'reading', 'mindfulness', 'nutrition', 'walking', 'sleep', 'idea' ].includes(habitIcon) && (
                        <option value={habitIcon}>Custom ({habitIcon})</option>
                      )}
                      <option value="target">Target</option>
                      <option value="hydration">Hydration</option>
                      <option value="fitness">Fitness</option>
                      <option value="coding">Coding</option>
                      <option value="reading">Reading</option>
                      <option value="mindfulness">Mindfulness</option>
                      <option value="nutrition">Nutrition</option>
                      <option value="walking">Walking</option>
                      <option value="sleep">Sleep</option>
                      <option value="idea">Idea</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Target Time (Optional)
                    </label>
                    <input
                      type="time"
                      value={habitTime}
                      onChange={e => setHabitTime(e.target.value)}
                      className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Frequency
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {['DAILY', 'WEEKDAYS', 'WEEKLY_COUNT'].map(freq => (
                      <button
                        type="button"
                        key={freq}
                        onClick={() => setHabitFreq(freq as HabitFrequency)}
                        className={`py-2 text-[10px] font-mono font-bold rounded-xl border transition-all ${
                          habitFreq === freq
                            ? 'bg-white text-black border-white'
                            : 'bg-black text-white/60 border-white/10 hover:border-white/20'
                        }`}
                      >
                        {freq === 'DAILY' ? 'Daily' : freq === 'WEEKDAYS' ? 'Weekdays' : 'X / Week'}
                      </button>
                    ))}
                  </div>
                </div>

                {habitFreq === 'WEEKDAYS' && (
                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Select Weekdays
                    </label>
                    <div className="flex gap-1.5">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => {
                        const dayNum = idx + 1;
                        const isSelected = habitWeekdays.includes(dayNum);
                        return (
                          <button
                            type="button"
                            key={idx}
                            onClick={() => toggleWeekday(dayNum)}
                            className={`flex-1 py-1.5 text-xs font-mono font-bold rounded-lg border transition-all ${
                              isSelected
                                ? 'bg-white text-black border-white'
                                : 'bg-black text-white/40 border-white/10'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {habitFreq === 'WEEKLY_COUNT' && (
                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Times Per Week
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="1"
                        max="7"
                        value={timesPerWeek}
                        onChange={e => setTimesPerWeek(Number(e.target.value))}
                        className="flex-1 accent-white bg-white/10"
                      />
                      <span className="text-xs font-mono text-white font-bold">{timesPerWeek} times</span>
                    </div>
                  </div>
                )}

                {/* Link to Goal */}
                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Link to Vision Goal (Optional)
                  </label>
                  <select
                    value={linkedGoalId}
                    onChange={e => setLinkedGoalId(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors text-white"
                  >
                    <option value="">No goal linkage</option>
                    {goals.map(g => (
                      <option key={g.id} value={g.id}>{g.title}</option>
                    ))}
                  </select>
                </div>

                {/* Alert system linkage */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-white/60" />
                    <div>
                      <span className="text-xs text-white font-bold block">Clutch Alert System</span>
                      <span className="text-[10px] text-white/40 block">Enable alerts on schedules</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={linkToAlerts}
                    onChange={e => setLinkToAlerts(e.target.checked)}
                    className="accent-white h-4 w-4"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full bg-white text-black font-extrabold text-xs py-3 rounded-xl uppercase tracking-wider hover:bg-white/95 transition-all"
                  >
                    Establish Habit
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NEW GOAL MODAL */}
      <AnimatePresence>
        {isGoalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsGoalModalOpen(false)}
              className="fixed inset-0 bg-black"
            />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0B0B0B] border border-white/10 rounded-2xl w-full max-w-md p-6 z-10 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-base text-white uppercase tracking-wider">
                  Define Vision Goal
                </h3>
                <button
                  onClick={() => setIsGoalModalOpen(false)}
                  className="p-1 rounded bg-white/5 text-white/50 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateGoal} className="space-y-4">
                {/* AI Quick-Fill Section */}
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-2 mb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                      <span className="text-[10px] font-mono font-bold text-white uppercase tracking-wider">AI Quick Fill</span>
                    </div>
                    <span className="text-[9px] font-mono text-white/30 uppercase">Powered by Gemini</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={goalAiInput}
                      onChange={e => setGoalAiInput(e.target.value)}
                      placeholder="e.g. save 500 dollars by next month"
                      className="flex-1 bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-white/20 transition-colors placeholder:text-white/20 text-white"
                    />
                    <button
                      type="button"
                      onClick={handleGoalAiParse}
                      disabled={isGoalAiLoading || !goalAiInput.trim()}
                      className="bg-white text-black font-extrabold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider hover:bg-white/90 disabled:bg-white/10 disabled:text-white/30 transition-all flex items-center gap-1 shrink-0"
                    >
                      {isGoalAiLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        "Parse"
                      )}
                    </button>
                  </div>
                  {goalAiError && <p className="text-[9px] text-red-400 font-mono">{goalAiError}</p>}
                  {goalAiSuccess && <p className="text-[9px] text-white/60 font-mono">✦ Filled form below! Review and confirm.</p>}
                </div>

                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Goal Title
                  </label>
                  <input
                    type="text"
                    required
                    value={goalTitle}
                    onChange={e => setGoalTitle(e.target.value)}
                    placeholder="e.g. Complete Q3 Fitness, App Launch v1..."
                    className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Description Vision
                  </label>
                  <textarea
                    value={goalDesc}
                    onChange={e => setGoalDesc(e.target.value)}
                    placeholder="Describe what achievement represents..."
                    rows={2}
                    className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Deadline Target
                    </label>
                    <input
                      type="date"
                      required
                      value={goalDeadline}
                      onChange={e => setGoalDeadline(e.target.value)}
                      className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Target Metric (Optional)
                    </label>
                    <input
                      type="number"
                      value={goalTargetValue}
                      onChange={e => setGoalTargetValue(e.target.value)}
                      placeholder="e.g. 100"
                      className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white"
                    />
                  </div>
                </div>

                {goalTargetValue && (
                  <div>
                    <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                      Current Metric Progress
                    </label>
                    <input
                      type="number"
                      value={goalCurrentValue}
                      onChange={e => setGoalCurrentValue(e.target.value)}
                      placeholder="e.g. 0"
                      className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5 flex items-center justify-between">
                    <span>Milestones Checklist (One per line)</span>
                    <span className="text-white/20 font-normal">Optional</span>
                  </label>
                  <textarea
                    value={milestonesText}
                    onChange={e => setMilestonesText(e.target.value)}
                    placeholder="Milestone 1&#10;Milestone 2&#10;Milestone 3..."
                    rows={3}
                    className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-white/30 transition-colors placeholder:text-white/20 text-white"
                  />
                </div>

                {/* Link existing tasks */}
                <div>
                  <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-1.5">
                    Link Existing Tasks
                  </label>
                  <div className="max-h-24 overflow-y-auto border border-white/10 rounded-xl p-2 bg-black space-y-1">
                    {tasks.filter(t => !t.id.startsWith('demo-rand')).map(t => {
                      const isChecked = linkedTasksList.includes(t.id);
                      return (
                        <div key={t.id} className="flex items-center gap-2 p-1 hover:bg-white/5 rounded text-[11px]">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setLinkedTasksList(linkedTasksList.filter(id => id !== t.id));
                              } else {
                                setLinkedTasksList([...linkedTasksList, t.id]);
                              }
                            }}
                            className="accent-white"
                          />
                          <span className="truncate text-white/80">{t.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full bg-white text-black font-extrabold text-xs py-3 rounded-xl uppercase tracking-wider hover:bg-white/95 transition-all"
                  >
                    Define Vision Goal
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
