import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Loader2, Paperclip, Sparkles, AlertCircle, Calendar, RefreshCw, FileText, Bell, Tag, Pin } from 'lucide-react';
import { useStore } from '../store';
import type { Task, TaskCategory, PriorityLevel, Intensity, TaskType } from '../types';
import { fetchFreeBusy, createCalendarEvent } from '../lib/calendar';
import { sendLocalNotification } from '../lib/notifications';
import { PrimaryButton } from '../components/PrimaryButton';
import { format } from 'date-fns';
import { DateTimePickerPopup } from '../components/DateTimePickerPopup';

const CATEGORIES = ['bill', 'email', 'message', 'essay', 'form', 'interview', 'meeting', 'gym', 'errand', 'chore', 'other'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const getQtyAndUnit = (minutes: number) => {
  if (minutes === 0) return { qty: 0, unit: 'm' as const };
  if (minutes % 1440 === 0) return { qty: minutes / 1440, unit: 'd' as const };
  if (minutes % 60 === 0) return { qty: minutes / 60, unit: 'h' as const };
  return { qty: minutes, unit: 'm' as const };
};

const convertToMinutes = (qty: number, unit: 'm' | 'h' | 'd') => {
  if (unit === 'd') return qty * 1440;
  if (unit === 'h') return qty * 60;
  return qty;
};

export default function TaskEditorView() {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const addTask = useStore(s => s.addTask);
  const updateTask = useStore(s => s.updateTask);
  const tasks = useStore(s => s.tasks);
  const isCalendarConnected = useStore(s => s.isCalendarConnected);
  const defaultIntensity = useStore(s => s.defaultIntensity);
  const defaultAlertLeadTimeMinutes = useStore(s => s.defaultAlertLeadTimeMinutes);
  const use24HourClock = useStore(s => s.use24HourClock);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const existingTask = editId ? tasks.find(t => t.id === editId) : null;

  const [title, setTitle] = useState(existingTask?.title || '');
  const [category, setCategory] = useState<TaskCategory>(existingTask?.category || 'bill');
  const [orgCategory, setOrgCategory] = useState<string>(existingTask?.orgCategory || '');
  const [priorityLevel, setPriorityLevel] = useState<PriorityLevel>(existingTask?.priorityLevel || 'MEDIUM');
  const [estimatedEffortMinutes, setEstimatedEffortMinutes] = useState(existingTask?.estimatedEffortMinutes || 30);
  const [intensity, setIntensity] = useState<Intensity>(existingTask?.intensity || defaultIntensity);
  const [alertLeadTimeMinutes, setAlertLeadTimeMinutes] = useState(existingTask?.alertLeadTimeMinutes || defaultAlertLeadTimeMinutes);
  const [details, setDetails] = useState<Record<string, string>>(existingTask?.details || {});
  const [deadline, setDeadline] = useState(existingTask?.deadline ? new Date(existingTask.deadline).toISOString().slice(0, 16) : '');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const [editorMode, setEditorMode] = useState<'ai' | 'manual'>(editId ? 'manual' : 'ai');
  const [aiInput, setAiInput] = useState('');
  const [isParsingAi, setIsParsingAi] = useState(false);
  const [aiParseError, setAiParseError] = useState<string | null>(null);

  useEffect(() => {
    if (existingTask) {
      setTitle(existingTask.title);
      setCategory(existingTask.category);
      setOrgCategory(existingTask.orgCategory || '');
      setPriorityLevel(existingTask.priorityLevel);
      setEstimatedEffortMinutes(existingTask.estimatedEffortMinutes);
      setIntensity(existingTask.intensity);
      setAlertLeadTimeMinutes(existingTask.alertLeadTimeMinutes);
      setDetails(existingTask.details || {});
      setDeadline(existingTask.deadline ? new Date(existingTask.deadline).toISOString().slice(0, 16) : '');
    }
  }, [existingTask]);

  const deriveType = (cat: TaskCategory): TaskType => {
    if (['bill', 'email', 'message', 'form'].includes(cat)) return 'DONE_FOR_YOU';
    if (['essay', 'interview', 'meeting'].includes(cat)) return 'COACH_MODE';
    return 'PHYSICAL_PREP';
  };

  const handleAiCapture = async () => {
    if (!aiInput.trim()) return;
    setIsParsingAi(true);
    setAiParseError(null);
    try {
      const res = await fetch('/api/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiInput,
          currentTime: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      });
      const data = await res.json();
      if (data.task) {
        setTitle(data.task.title || '');
        if (data.task.category) setCategory(data.task.category as TaskCategory);
        if (data.task.priorityLevel) setPriorityLevel(data.task.priorityLevel as PriorityLevel);
        if (data.task.deadline) setDeadline(new Date(data.task.deadline).toISOString().slice(0, 16));
        if (data.task.estimatedEffortMinutes) setEstimatedEffortMinutes(data.task.estimatedEffortMinutes);
        if (data.task.details) setDetails(data.task.details);
        setEditorMode('manual');
      } else {
        setAiParseError('Couldn\'t read that — try rephrasing or switch to Manual.');
      }
    } catch (err) {
      console.error(err);
      setAiParseError('Couldn\'t read that — try rephrasing or switch to Manual.');
    } finally {
      setIsParsingAi(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setShowErrors(true);
      return;
    }
    setIsSubmitting(true);
    
    const finalDetails = { ...details };
    if (attachedFile) {
      finalDetails.attachedFileName = attachedFile.name;
    }
    
    const newTask: Task = {
      id: editId || crypto.randomUUID(),
      title,
      category,
      type: deriveType(category),
      priorityLevel,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      estimatedEffortMinutes,
      scheduledTime: existingTask?.scheduledTime || null,
      alertLeadTimeMinutes,
      intensity,
      details: finalDetails,
      prepStatus: existingTask ? existingTask.prepStatus : 'PENDING',
      status: existingTask ? existingTask.status : 'TODO',
      snoozeCount: existingTask ? existingTask.snoozeCount : 0,
      createdAt: existingTask ? existingTask.createdAt : new Date().toISOString(),
      orgCategory: orgCategory || undefined
    };
    
    // 1. Schedule Task (if needed and not scheduled)
    if (!newTask.scheduledTime) {
      try {
        let busySlots = [];
        if (isCalendarConnected) {
          const timeMin = new Date().toISOString();
          const timeMax = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
          busySlots = await fetchFreeBusy(timeMin, timeMax) || [];
        }

        const scheduleRes = await fetch('/api/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tasks: [newTask],
            currentTime: new Date().toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            busySlots
          })
        });
        const scheduleData = await scheduleRes.json();
        
        if (scheduleData.schedules && scheduleData.schedules.length > 0) {
          newTask.scheduledTime = scheduleData.schedules[0].scheduledTime;
        }
      } catch (e) {
        console.error('Failed to schedule', e);
      }
      
      // 2. Sync to Calendar
      if (isCalendarConnected && newTask.scheduledTime) {
        const eventId = await createCalendarEvent(newTask.title, newTask.scheduledTime, newTask.estimatedEffortMinutes);
        if (eventId) {
          newTask.calendarEventId = eventId;
        }
      }
    }
    
    // Optimistic UI - save locally
    if (editId) {
      updateTask(editId, newTask);
    } else {
      addTask(newTask);
    }
    navigate('/app');

    // 3. Kick off prep asynchronously via backend
    try {
      const res = await fetch('/api/prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: newTask,
          allTasks: useStore.getState().tasks,
          commitments: useStore.getState().commitments,
          currentTime: new Date().toISOString()
        })
      });
      const data = await res.json();
      
      if (data.result) {
        useStore.getState().updateTask(newTask.id, {
          prepStatus: 'READY',
          preppedArtifact: data.result.preppedArtifact,
          whatClutchDid: data.result.whatClutchDid,
          oneTapActionLabel: data.result.oneTapActionLabel,
          prepError: undefined
        });
        if (useStore.getState().notificationsEnabled) {
          sendLocalNotification('Clutch is ready', {
            body: `I've prepped your task: ${newTask.title}`,
          });
        }
      } else {
        useStore.getState().updateTask(newTask.id, { prepStatus: 'FAILED', prepError: data.error || 'Failed to prep task' });
      }
    } catch (e: any) {
      console.error(e);
      useStore.getState().updateTask(newTask.id, { prepStatus: 'FAILED', prepError: e.message || 'Network error' });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-4 pt-12 pb-24 max-w-2xl lg:max-w-5xl mx-auto bg-black min-h-screen w-full px-4 md:px-8"
    >
      <header className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">{editId ? 'Edit Task' : 'New Task'}</h1>
        <button onClick={() => navigate(-1)} className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </header>

      {!editId && (
        <div className="flex gap-2 mb-8 p-1 bg-white/5 rounded-xl inline-flex">
          <button
            onClick={() => setEditorMode('ai')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center ${editorMode === 'ai' ? 'bg-white text-black' : 'text-white/50 hover:text-white'}`}
          >
            <Sparkles className="w-4 h-4 mr-2" />
            AI Quick Capture
          </button>
          <button
            onClick={() => setEditorMode('manual')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${editorMode === 'manual' ? 'bg-white text-black' : 'text-white/50 hover:text-white'}`}
          >
            Manual
          </button>
        </div>
      )}

      {editorMode === 'ai' ? (
        <div className="max-w-2xl">
          <div className="bg-black/50 border border-white/10 rounded-3xl p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5" /> Let Clutch figure it out
            </h2>
            <p className="text-sm text-white/50 mb-6">
              Just type what you need to do naturally. We'll extract the title, deadline, effort, and details.
            </p>
            <textarea
              autoFocus
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="e.g., pay electricity bill 2340 due friday, or essay on photosynthesis due in 2 days..."
              className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-base outline-none focus:border-white/30 transition-colors min-h-[120px] resize-none placeholder:text-white/30 mb-4"
            />
            {aiParseError && (
              <div className="mb-4 text-red-400 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {aiParseError}
              </div>
            )}
            <PrimaryButton
              type="button"
              onClick={handleAiCapture}
              disabled={!aiInput.trim() || isParsingAi}
              className="w-full"
            >
              {isParsingAi ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Parse Task'}
            </PrimaryButton>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* LEFT COLUMN: Core Details, Categories, Organization Tag, Priority, Effort */}
        <div className="space-y-6">
          {/* CORE DETAILS */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Core Details</label>
            <div className="space-y-3">
              <input 
                autoFocus
                type="text" 
                value={title}
                onChange={e => {
                  setTitle(e.target.value);
                  if (e.target.value.trim()) setShowErrors(false);
                }}
                placeholder="Task Title"
                className={`w-full bg-black/50 border rounded-2xl p-4 text-base outline-none transition-colors placeholder:text-white/30 ${
                  showErrors && !title.trim() ? "border-red-500 focus:border-red-500" : "border-white/10 focus:border-white/30"
                }`}
              />
              {showErrors && !title.trim() && (
                <p className="text-xs font-semibold text-red-500 flex items-center gap-1.5 pl-2 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Task Title is required.
                </p>
              )}
              
              <textarea 
                 placeholder="Description (Optional)" 
                 className="w-full bg-black/50 border border-white/10 rounded-2xl p-4 text-sm outline-none focus:border-white/30 transition-colors min-h-[100px] resize-none placeholder:text-white/30"
                 onChange={e => setDetails({...details, context: e.target.value})}
                 value={details.context || ''}
              />
            </div>
          </div>

          {/* CATEGORY */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Category</label>
            <div className="flex flex-wrap gap-2 pb-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat as TaskCategory)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border flex-shrink-0 transition-all ${
                    category === cat ? 'bg-white text-black border-white' : 'bg-black/50 text-white/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* ORGANIZATION */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Organization Tag</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: '', label: 'None', className: 'border-white/10 text-white/40 bg-black/50 hover:border-white/20' },
                { id: 'Work', label: 'Work', className: 'border-zinc-700/50 text-zinc-300 bg-zinc-800/60 hover:bg-zinc-800' },
                { id: 'Personal', label: 'Personal', className: 'border-white/10 text-white/70 bg-white/5 hover:bg-white/10' },
                { id: 'Urgent', label: 'Urgent', className: 'border-red-500/20 text-red-400 bg-red-500/10 hover:bg-red-500/20 font-bold' }
              ].map(item => {
                const isSelected = orgCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setOrgCategory(item.id)}
                    className={`py-3 text-xs font-bold rounded-2xl border transition-all ${
                      isSelected 
                        ? item.id === '' 
                          ? 'bg-white text-black border-white'
                          : item.id === 'Work'
                          ? 'bg-zinc-100 text-black border-white shadow-lg'
                          : item.id === 'Personal'
                          ? 'bg-white text-black border-white shadow-lg shadow-white/10'
                          : 'bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/10'
                        : item.className
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PRIORITY */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Priority</label>
            <div className="flex gap-2">
              {['LOW', 'MEDIUM', 'HIGH'].map(p => (
                <button
                  key={p}
                  onClick={() => setPriorityLevel(p as PriorityLevel)}
                  className={`flex-1 py-3 text-sm font-bold rounded-2xl border transition-all ${
                    priorityLevel === p ? 'bg-white text-black border-white shadow-lg' : 'bg-black/50 text-white/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          
          {/* ESTIMATED EFFORT */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Estimated Effort</label>
            <div className="flex flex-wrap gap-2 pb-2">
              {[15, 30, 45, 60, 120, 180].map(mins => {
                const label = mins < 60 ? `${mins}m` : `${mins/60}h`;
                return (
                  <button
                    key={mins}
                    onClick={() => setEstimatedEffortMinutes(mins)}
                    className={`px-4 py-3 rounded-2xl text-sm font-bold border flex-shrink-0 transition-all ${
                      estimatedEffortMinutes === mins ? 'bg-white text-black border-white shadow-lg' : 'bg-black/50 text-white/60 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Deadline, Intensity, Category-specific, Advanced Customization, Save */}
        <div className="space-y-6">
          {/* DEADLINE */}
          <div className="relative">
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Deadline</label>
            <button 
              type="button"
              onClick={() => setIsDatePickerOpen(!isDatePickerOpen)}
              className="w-full bg-black/50 border border-white/10 rounded-2xl p-4 flex items-center justify-between hover:border-white/30 transition-colors text-left text-white/60 focus:border-white/30"
            >
              <div className="flex items-center gap-3 w-full">
                 <div className="w-5 h-5 flex items-center justify-center">
                   <Calendar className="w-4 h-4 text-white/50" />
                 </div>
                 <span className={deadline ? "text-white font-medium text-sm" : "text-white/40 text-sm"}>
                   {deadline ? format(new Date(deadline), use24HourClock ? 'MMM d, yyyy HH:mm' : 'MMM d, yyyy h:mm a') : 'No deadline set'}
                 </span>
              </div>
              <span className="text-white/40 text-sm">›</span>
            </button>
            
            <AnimatePresence>
              {isDatePickerOpen && (
                <DateTimePickerPopup 
                  value={deadline}
                  onChange={(val) => setDeadline(val)}
                  onClose={() => setIsDatePickerOpen(false)}
                />
              )}
            </AnimatePresence>
          </div>

          {/* INTENSITY & ALERT LEAD TIME */}
          <div>
            <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Intensity & Alert Lead Time</label>
            <div className="bg-black/50 border border-white/10 rounded-2xl p-4 space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIntensity('GENTLE')}
                  className={`flex-1 py-3 text-sm font-bold rounded-2xl border transition-all ${
                    intensity === 'GENTLE' ? 'bg-white text-black border-white shadow-lg' : 'bg-transparent text-white/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  Gentle
                </button>
                <button
                  type="button"
                  onClick={() => setIntensity('AGGRESSIVE')}
                  className={`flex-1 py-3 text-sm font-bold rounded-2xl border transition-all ${
                    intensity === 'AGGRESSIVE' ? 'bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20' : 'bg-transparent text-red-500/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  Aggressive
                </button>
              </div>
              
              <div className="pt-2 border-t border-white/5 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">Alert Lead Time</span>
                  <span className="text-xs font-mono font-bold text-white bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg">
                    {alertLeadTimeMinutes === 0 ? 'No alert' : 
                     alertLeadTimeMinutes >= 1440 ? `${alertLeadTimeMinutes / 1440}d before` :
                     alertLeadTimeMinutes >= 60 ? `${alertLeadTimeMinutes / 60}h before` :
                     `${alertLeadTimeMinutes}m before`}
                  </span>
                </div>

                {/* Presets Grid */}
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 pt-1">
                  {[
                    { label: 'None', val: 0 },
                    { label: '5m', val: 5 },
                    { label: '15m', val: 15 },
                    { label: '30m', val: 30 },
                    { label: '1h', val: 60 },
                    { label: '2h', val: 120 },
                    { label: '1d', val: 1440 },
                  ].map((preset) => {
                    const isSelected = alertLeadTimeMinutes === preset.val;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setAlertLeadTimeMinutes(preset.val)}
                        className={`py-1.5 text-[11px] font-bold rounded-xl border transition-all ${
                          isSelected 
                            ? 'bg-white text-black border-white shadow-md' 
                            : 'bg-white/5 text-white/60 border-white/5 hover:border-white/10 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Input Section */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-xs text-[--color-muted] font-medium">Custom value:</span>
                  <div className="flex items-center gap-1 bg-black/40 border border-white/10 rounded-xl px-2.5 py-1 max-w-[100px]">
                    <input
                      type="number"
                      min="0"
                      className="bg-transparent text-white font-bold w-full text-center outline-none text-xs font-mono [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      placeholder="Value"
                      value={(() => {
                        const { qty } = getQtyAndUnit(alertLeadTimeMinutes);
                        return qty === 0 ? '' : qty;
                      })()}
                      onChange={(e) => {
                        const { unit } = getQtyAndUnit(alertLeadTimeMinutes);
                        const val = parseInt(e.target.value) || 0;
                        setAlertLeadTimeMinutes(convertToMinutes(val, unit));
                      }}
                    />
                  </div>
                  <div className="flex bg-black/40 border border-white/10 rounded-xl p-0.5">
                    {(['m', 'h', 'd'] as const).map((u) => {
                      const { unit: currentUnit } = getQtyAndUnit(alertLeadTimeMinutes);
                      const isUnitSelected = currentUnit === u;
                      const label = u === 'm' ? 'Min' : u === 'h' ? 'Hrs' : 'Days';
                      return (
                        <button
                          key={u}
                          type="button"
                          onClick={() => {
                            const { qty } = getQtyAndUnit(alertLeadTimeMinutes);
                            setAlertLeadTimeMinutes(convertToMinutes(qty || 1, u));
                          }}
                          className={`px-2.5 py-1 text-[9px] font-bold rounded-lg transition-all ${
                            isUnitSelected 
                              ? 'bg-white/10 text-white border border-white/10' 
                              : 'text-white/40 hover:text-white/80'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CATEGORY SPECIFIC DETAILS */}
          <AnimatePresence mode="popLayout">
            <motion.div
               layout
               key={category}
               initial={{ opacity: 0, y: -10, scale: 0.95 }}
               animate={{ opacity: 1, y: 0, scale: 1 }}
               exit={{ opacity: 0, y: -10, scale: 0.95 }}
               transition={{ duration: 0.2 }}
            >
               <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2">Category Specific Details</label>
               <div className="bg-black/50 border border-white/10 rounded-2xl p-4 space-y-3">
                 {category === 'bill' && (
                   <>
                     <input type="text" placeholder="Amount (e.g. $120.00)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, amount: e.target.value})} />
                     <input type="text" placeholder="Payee (e.g. ConEdison)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, payee: e.target.value})} />
                     <input type="url" placeholder="Payment Link (e.g. https://pay.coned.com)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                   </>
                 )}
                 {category === 'email' && (
                   <>
                     <input type="text" placeholder="To" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, to: e.target.value})} />
                     <input type="text" placeholder="About" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, about: e.target.value})} />
                     <input type="url" placeholder="Reference Link (Optional)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                   </>
                 )}
                 {category === 'interview' && (
                   <>
                     <input type="text" placeholder="Company" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, company: e.target.value})} />
                     <input type="text" placeholder="Role" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, role: e.target.value})} />
                     <input type="url" placeholder="Job Description Link" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                   </>
                 )}
                 {category === 'essay' && (
                   <>
                     <input type="text" placeholder="Topic or Prompt" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, topic: e.target.value})} />
                     <input type="url" placeholder="Google Doc / Sheet / Reference Link" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                   </>
                 )}
                 {category === 'meeting' && (
                   <>
                     <input type="text" placeholder="Meeting Topic" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, topic: e.target.value})} />
                     <input type="url" placeholder="Meeting Join Link (Zoom, Meet, etc.)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                   </>
                 )}
                 {['message', 'form', 'gym', 'errand', 'chore', 'other'].includes(category) && (
                   <input type="url" placeholder="Relevant Link (Optional)" className="w-full bg-transparent border-b border-white/10 p-2 text-sm outline-none focus:border-white/50 transition-colors" onChange={e => setDetails({...details, link: e.target.value})} />
                 )}
                 
                 <div className="flex items-center gap-3 pt-2">
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        setAttachedFile(e.target.files[0]);
                      }
                    }}
                  />
                  <button 
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl text-sm font-medium"
                  >
                    <Paperclip className="w-4 h-4" />
                    {attachedFile ? attachedFile.name : 'Attach File'}
                  </button>
                  {attachedFile && (
                    <button 
                      type="button"
                      onClick={() => setAttachedFile(null)}
                      className="p-2 text-white/50 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
               </div>
            </motion.div>
          </AnimatePresence>

          {/* ADVANCED CUSTOMIZATION */}
          <div>
             <label className="text-[10px] font-bold text-[--color-muted] uppercase tracking-widest mb-3 block pl-2 mt-4">Advanced Customization</label>
             <div className="space-y-2">
               {[
                 { id: 'prep', label: 'Clutch\'s Prep', icon: Sparkles },
                 { id: 'repeat', label: 'Repeat Task', icon: RefreshCw },
                 { id: 'subtasks', label: 'Subtasks / Checklist', icon: FileText },
                 { id: 'reminders', label: 'Extra Reminders', icon: Bell },
                 { id: 'tags', label: 'Tags & Notes', icon: Tag }
               ].map((item) => {
                 const IconComponent = item.icon;
                 const isExpanded = details[`_expanded_${item.id}`] === 'true';
                 return (
                  <div key={item.id} className="bg-black/50 border border-white/10 rounded-2xl overflow-hidden transition-colors">
                    <button 
                      type="button"
                      onClick={() => setDetails(prev => ({...prev, [`_expanded_${item.id}`]: isExpanded ? 'false' : 'true'}))}
                      className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                         <div className="w-5 h-5 flex items-center justify-center opacity-70">
                           <IconComponent className="w-4 h-4 text-white/70" />
                         </div>
                         <span className="font-bold text-sm">{item.label}</span>
                      </div>
                      <span className="text-white/40 transform transition-transform" style={{ rotate: isExpanded ? '90deg' : '0deg' }}>›</span>
                    </button>
                    
                    {isExpanded && (
                      <div className="p-4 pt-0 border-t border-white/5 bg-black/20">
                        {item.id === 'prep' && (
                          <div className="space-y-2 pt-2">
                            <p className="text-xs text-white/50 mb-2">Give Clutch specific instructions for prepping this task.</p>
                            <textarea 
                              placeholder="e.g. Find me 3 options under $50..."
                              value={details.prepInstructions || ''}
                              onChange={(e) => setDetails({...details, prepInstructions: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 resize-none h-24 placeholder:text-white/30"
                            />
                          </div>
                        )}
                        {item.id === 'repeat' && (
                          <div className="space-y-2 pt-2">
                            <p className="text-xs text-white/50 mb-2">Set how often this task repeats.</p>
                            <select 
                              value={details.repeat || 'none'}
                              onChange={(e) => setDetails({...details, repeat: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 text-white"
                            >
                              <option value="none">Does not repeat</option>
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                            </select>
                          </div>
                        )}
                        {item.id === 'subtasks' && (
                          <div className="space-y-2 pt-2">
                            <p className="text-xs text-white/50 mb-2">Add a simple checklist of sub-steps.</p>
                            <textarea 
                              placeholder="Step 1...&#10;Step 2...&#10;Step 3..."
                              value={details.subtasks || ''}
                              onChange={(e) => setDetails({...details, subtasks: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 resize-none h-24 placeholder:text-white/30"
                            />
                          </div>
                        )}
                        {item.id === 'reminders' && (
                          <div className="space-y-2 pt-2">
                            <p className="text-xs text-white/50 mb-2">Add comma-separated times (in minutes) for extra nudges.</p>
                            <input 
                              type="text"
                              placeholder="e.g. 60, 120, 1440"
                              value={details.extraReminders || ''}
                              onChange={(e) => setDetails({...details, extraReminders: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 placeholder:text-white/30"
                            />
                          </div>
                        )}
                        {item.id === 'tags' && (
                          <div className="space-y-2 pt-2">
                            <p className="text-xs text-white/50 mb-2">Add custom tags or personal notes.</p>
                            <input 
                              type="text"
                              placeholder="Tags (comma separated)"
                              value={details.tags || ''}
                              onChange={(e) => setDetails({...details, tags: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 placeholder:text-white/30 mb-2"
                            />
                            <textarea 
                              placeholder="Additional private notes..."
                              value={details.notes || ''}
                              onChange={(e) => setDetails({...details, notes: e.target.value})}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none focus:border-white/30 resize-none h-20 placeholder:text-white/30"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                 );
               })}
             </div>
          </div>

          {/* PIN TO TOP MOCK */}
          <div className="bg-black/50 border border-white/10 rounded-2xl p-4 flex justify-between items-center mt-4">
             <div className="flex items-start gap-3">
                <div className="w-5 h-5 flex items-center justify-center mt-0.5 opacity-70">
                  <Pin className="w-4 h-4 text-white/50" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Pin to top</h4>
                  <p className="text-[10px] text-white/40">Always keep this task at the top of Today's list</p>
                </div>
             </div>
             <div className="w-12 h-6 bg-white/10 rounded-full p-1 cursor-not-allowed">
               <div className="w-4 h-4 bg-white/40 rounded-full" />
             </div>
          </div>

          <div className="mt-8 flex justify-end">
            <PrimaryButton
              type="button"
              onClick={handleSave}
              disabled={!title.trim() || isSubmitting}
              className="disabled:opacity-50 max-w-sm"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Save Task & Prep'}
            </PrimaryButton>
          </div>
        </div>
      </div>
      )}
    </motion.div>
  );
}
