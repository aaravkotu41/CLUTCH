import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Check, RefreshCw, Trash2, Edit3, Loader2, Copy, CheckCircle2, RotateCcw, X, Link, Paperclip, AlertTriangle, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useState, useRef } from 'react';
import { useStore } from '../store';
import { cn, getTaskStyles } from '../lib/utils';
import { isPast, isToday, format } from 'date-fns';
import { deleteCalendarEvent } from '../lib/calendar';
import type { PrepSection } from '../types';

import { PrimaryButton } from '../components/PrimaryButton';
import { ElapsedTimer } from '../components/ElapsedTimer';

function parseMarkdownToSections(markdown: string): PrepSection[] {
  const sections: PrepSection[] = [];
  const parts = markdown.split(/(^##\s+.*$)/m);
  
  if (parts.length === 1) {
    sections.push({ heading: 'Overview', type: 'info', content: parts[0].trim() });
    return sections;
  }

  let currentHeading = 'Overview';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part) continue;

    if (part.startsWith('## ')) {
      currentHeading = part.replace(/^##\s+/, '').trim();
    } else {
      const hLower = currentHeading.toLowerCase();
      let type = 'info';
      if (hLower.includes('outline') || hLower.includes('plan')) type = 'outline';
      else if (hLower.includes('source') || hLower.includes('link') || hLower.includes('resource')) type = 'links';
      else if (hLower.includes('draft') || hLower.includes('message') || hLower.includes('email')) type = 'draft';
      
      sections.push({
        heading: currentHeading,
        type,
        content: part
      });
      currentHeading = 'Section';
    }
  }
  return sections;
}

function CheckableListItem({ children }: any) {
  const [checked, setChecked] = useState(false);
  return (
    <li 
      className={cn("flex items-start gap-3 my-2 cursor-pointer transition-opacity", checked ? "opacity-50" : "")} 
      onClick={() => setChecked(!checked)}
    >
       <div className={cn("shrink-0 w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-colors", checked ? "bg-white border-white" : "border-white/20 hover:border-white/50")}>
         {checked && <Check className="w-3.5 h-3.5 text-black" />}
       </div>
       <span className={cn(checked ? "line-through text-white/50" : "")}>{children}</span>
    </li>
  );
}

export default function TaskDetailView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const task = useStore(s => s.tasks.find(t => t.id === id));
  const isCalendarConnected = useStore(s => s.isCalendarConnected);
  const updateTask = useStore(s => s.updateTask);
  const deleteTask = useStore(s => s.deleteTask);
  const incrementStreak = useStore(s => s.incrementStreak);
  const use24HourClock = useStore(s => s.use24HourClock);
  
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showStartToast, setShowStartToast] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  if (!task) return <div className="p-8 text-center text-white/50">Task not found</div>;

  const { isOverdue, isUrgent } = getTaskStyles(task);

  const formatScheduled = (iso?: string | null) => {
    if (!iso) return 'Unscheduled';
    const d = new Date(iso);
    const timePattern = use24HourClock ? 'HH:mm' : 'h:mm a';
    return isToday(d) ? `Today, ${format(d, timePattern)}` : format(d, `MMM d, ${timePattern}`);
  };

  const toastTimeoutRef = useRef<any>(null);

  const handleStart = async () => {
    setIsStarting(true);
    if ('vibrate' in navigator) navigator.vibrate(50);
    
    // Simulate a brief animation delay before switching state
    setTimeout(() => {
      updateTask(task.id, { status: 'IN_PROGRESS', startedAt: Date.now() });
      setShowStartToast(true);
      setIsStarting(false);
      
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => {
        setShowStartToast(false);
      }, 5000);
    }, 300);
  };

  const handleUndo = () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    updateTask(task.id, { status: 'TODO', startedAt: undefined });
    setShowStartToast(false);
  };

  const handleRevertToTodo = () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    updateTask(task.id, { status: 'TODO', startedAt: undefined });
    setShowStartToast(false);
  };

  const handlePause = () => {
    navigate(-1);
  };

  const handleComplete = async () => {
    updateTask(task.id, { status: 'DONE' });
    incrementStreak();
    if (isCalendarConnected && task.calendarEventId) {
      await deleteCalendarEvent(task.calendarEventId);
    }
    navigate(-1);
  };

  const handleDelete = async () => {
    deleteTask(task.id);
    if (isCalendarConnected && task.calendarEventId) {
      await deleteCalendarEvent(task.calendarEventId);
    }
    navigate(-1);
  };

  const handleRegenerate = async () => {
    updateTask(task.id, { prepStatus: 'PREPPING' });
    try {
      const res = await fetch('/api/prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task,
          allTasks: useStore.getState().tasks,
          commitments: useStore.getState().commitments,
          currentTime: new Date().toISOString()
        })
      });
      const data = await res.json();
      if (data.result) {
        updateTask(task.id, {
          prepStatus: 'READY',
          preppedArtifact: data.result.preppedArtifact,
          preppedSections: data.result.preppedSections,
          whatClutchDid: data.result.whatClutchDid,
          oneTapActionLabel: data.result.oneTapActionLabel,
          prepError: undefined
        });
      } else {
        updateTask(task.id, { prepStatus: 'FAILED', prepError: data.error || 'Failed to prep task' });
      }
    } catch (e: any) {
       updateTask(task.id, { prepStatus: 'FAILED', prepError: e.message || 'Network error' });
    }
  };

  const copyText = (text: string, sectionId: string) => {
    navigator.clipboard.writeText(text);
    if (sectionId === 'all') {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } else {
      setCopiedSection(sectionId);
      setTimeout(() => setCopiedSection(null), 2000);
    }
  };

  const sections = task.preppedSections || (task.preppedArtifact ? parseMarkdownToSections(task.preppedArtifact) : []);
  const allText = sections.map(s => `## ${s.heading}\n\n${s.content}`).join('\n\n');

  // Separate Heads Up / Good to know cards
  const headsUpSections = sections.filter(s => 
    s.heading.toLowerCase().includes('heads up') || 
    s.heading.toLowerCase().includes('good to know')
  );
  const prepSections = sections.filter(s => 
    !s.heading.toLowerCase().includes('heads up') && 
    !s.heading.toLowerCase().includes('good to know')
  );

  return (
    <motion.div
      layoutId={`task-${task.id}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="p-4 pt-12 pb-24 max-w-2xl lg:max-w-6xl mx-auto bg-black min-h-screen w-full px-4 md:px-8"
    >
      <header className="flex justify-between items-center mb-8">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 rounded-full hover:bg-white/10 transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="flex gap-2">
          {task.status === 'IN_PROGRESS' && (
            <button 
              onClick={handleRevertToTodo} 
              title="Revert task to To-Do status"
              className="p-2 rounded-full hover:bg-white/10 text-[--color-muted] hover:text-white transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}
          <button onClick={() => navigate(`/app/edit/${task.id}`)} className="p-2 rounded-full hover:bg-white/10 text-[--color-muted]"><Edit3 className="w-5 h-5" /></button>
          <button onClick={handleDelete} className="p-2 rounded-full hover:bg-white/10 text-white/60 hover:text-white transition-colors"><Trash2 className="w-5 h-5" /></button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative z-10">
        
        {/* LEFT COLUMN: Metadata, title, attachments, action buttons, and Heads Up sections */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#0b0b0b] border border-white/5 rounded-3xl p-6 shadow-md">
            <div className="flex items-center gap-2 mb-3 text-xs font-mono font-medium flex-wrap">
              {task.status === 'IN_PROGRESS' ? (
                <span className="px-2 py-0.5 rounded-sm uppercase tracking-widest bg-white/10 text-white border border-white/20 flex items-center gap-1.5 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                  In Progress
                </span>
              ) : (
                <span className={cn("px-2 py-0.5 rounded-sm uppercase tracking-widest", (isUrgent || isOverdue) ? "bg-[--color-accent] text-white" : "bg-white/10 text-[--color-muted]")}>
                  {task.priorityLevel}
                </span>
              )}
              <span className="text-[--color-muted] uppercase tracking-widest">
                • {task.category}
              </span>
              {task.orgCategory && (
                <>
                  <span className="text-white/20 select-none">•</span>
                  <span className={cn(
                    "px-2 py-0.5 rounded-md border text-[10px] uppercase tracking-wider font-semibold",
                    task.orgCategory.toUpperCase() === 'WORK' ? 'bg-zinc-800/60 border-zinc-700/50 text-zinc-300' :
                    task.orgCategory.toUpperCase() === 'PERSONAL' ? 'bg-white/5 border-white/10 text-white/70' :
                    task.orgCategory.toUpperCase() === 'URGENT' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                    'bg-white/5 border-white/10 text-white/50'
                  )}>
                    {task.orgCategory}
                  </span>
                </>
              )}
            </div>
            
            <motion.h1 layoutId={`task-title-${task.id}`} className="text-2xl md:text-3xl font-bold leading-tight mb-3">
              {task.title}
            </motion.h1>
            
            {task.status === 'IN_PROGRESS' && (
              <div className="mt-4 mb-2">
                <ElapsedTimer startedAt={task.startedAt} />
              </div>
            )}

            <p className="text-[--color-muted] font-mono text-xs md:text-sm">{formatScheduled(task.scheduledTime)}</p>
            
            {(task.details?.link || task.details?.attachedFileName) && (
              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/5">
                {task.details?.link && (
                  <a 
                    href={task.details.link} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 transition-colors rounded-full text-xs font-medium border border-white/5"
                  >
                    <Link className="w-3.5 h-3.5 text-white/60" /> Open Attached Link
                  </a>
                )}
                {task.details?.attachedFileName && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 rounded-full text-xs font-medium border border-white/5 text-white/60">
                    <Paperclip className="w-3.5 h-3.5 text-white/60" /> {task.details.attachedFileName}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons Section */}
          <div className="bg-[#0b0b0b] border border-white/5 rounded-3xl p-6 shadow-md space-y-4">
            <h4 className="text-[10px] font-mono uppercase tracking-wider text-white/40">Execution Actions</h4>
            {task.prepStatus === 'READY' && task.status !== 'IN_PROGRESS' && (
              <div className="flex flex-col gap-3">
                <motion.div whileTap={{ scale: 0.98 }} animate={isStarting ? { scale: [1, 1.05, 1], transition: { duration: 0.2 } } : {}} className="w-full">
                  <PrimaryButton onClick={handleStart} className="w-full justify-center">
                    {task.oneTapActionLabel || 'Start Action'}
                  </PrimaryButton>
                </motion.div>
                <button onClick={handleComplete} className="w-full py-3.5 rounded-xl border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-white transition-all flex items-center justify-center gap-2 font-semibold text-xs uppercase tracking-wider">
                  <Check className="w-4 h-4" /> I did this myself
                </button>
              </div>
            )}

            {task.status === 'IN_PROGRESS' && (
              <div className="flex flex-col gap-3">
                <PrimaryButton onClick={handleComplete} className="w-full justify-center">
                  Mark as done
                </PrimaryButton>
                <button onClick={handlePause} className="w-full py-3.5 rounded-xl border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-white transition-all flex items-center justify-center gap-2 font-semibold text-xs uppercase tracking-wider">
                  Pause / back
                </button>
                <button 
                  onClick={handleRevertToTodo} 
                  className="w-full py-2 text-xs text-white/40 hover:text-white transition-colors flex items-center justify-center gap-1.5 font-mono uppercase tracking-wider"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Revert to To-Do
                </button>
              </div>
            )}
            
            {task.prepStatus !== 'READY' && task.status !== 'IN_PROGRESS' && (
              <div className="text-xs text-[--color-muted] italic">
                Wait for prep completion to see actionable options.
              </div>
            )}
          </div>

          {/* Heads Up / Good to know cards (Rendered in left column if any) */}
          {headsUpSections.length > 0 && (
            <div className="space-y-4">
              {headsUpSections.map((sec, idx) => (
                <div key={`headsup-${idx}`} className="bg-white/[0.02] border border-white/10 rounded-3xl overflow-hidden shadow-lg">
                  <div className="bg-white/5 px-5 py-3.5 border-b border-white/10 flex justify-between items-center">
                    <span className="text-xs font-extrabold text-white uppercase tracking-widest flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-white/50" /> {sec.heading}
                    </span>
                    <button 
                      onClick={() => copyText(sec.content, `sec-headsup-${idx}`)}
                      className="p-1.5 rounded bg-black/40 hover:bg-black/60 text-[--color-muted] hover:text-white transition-colors"
                      title="Copy section"
                    >
                      {copiedSection === `sec-headsup-${idx}` ? <CheckCircle2 className="w-3.5 h-3.5 text-white/80" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="p-5 prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed marker:text-white/40">
                    <ReactMarkdown
                      components={{
                        a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" className="text-white hover:text-white/80 underline underline-offset-4" />
                      }}
                    >
                      {sec.content}
                    </ReactMarkdown>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: What Clutch Did & Prep details */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold text-white/50 uppercase tracking-wider flex items-center gap-2">
                <SparklesIcon /> What Clutch Did
              </h3>
              {task.prepStatus === 'READY' && sections.length > 0 && (
                <button 
                  onClick={() => copyText(allText, 'all')}
                  className="text-xs font-semibold text-white/40 hover:text-white/80 transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10"
                >
                  {copiedAll ? <CheckCircle2 className="w-3.5 h-3.5 text-white/80" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedAll ? 'Copied!' : 'Copy all'}
                </button>
              )}
            </div>
            
            {task.prepStatus === 'PREPPING' && (
              <div className="bg-[--color-card] border border-[--color-border] rounded-3xl p-8 flex flex-col items-center justify-center gap-3 text-[--color-muted] min-h-[250px]">
                <Loader2 className="w-6 h-6 animate-spin text-white mb-2" />
                 <span className="font-bold text-sm text-white">Prepping Your Session</span>
                 <span className="text-xs text-white/40 max-w-xs text-center">Clutch is analyzing your task, looking up weather data, scanning for scheduling conflicts, and generating a custom playbook...</span>
              </div>
            )}

            {task.prepStatus === 'FAILED' && (
              <div className="bg-[--color-card] border border-white/10 rounded-3xl p-8 flex flex-col items-center justify-center gap-3 text-[--color-muted] min-h-[250px]">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/50 mb-2">
                  <AlertTriangle className="w-5 h-5 text-white/50" />
                </div>
                <span className="font-bold text-sm text-white">Clutch Prep Failed</span>
                <span className="text-xs text-white/40 max-w-xs text-center">{task.prepError || "Clutch was unable to analyze this task. This might happen due to network issues or API limits."}</span>
                <button
                  onClick={handleRegenerate}
                  className="mt-4 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold border border-white/10 hover:border-white/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try Again
                </button>
              </div>
            )}

            {task.prepStatus === 'PENDING' && (
              <div className="bg-[--color-card] border border-[--color-border] rounded-3xl p-8 flex flex-col items-center justify-center gap-3 text-[--color-muted] min-h-[250px]">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 mb-2">
                  <Sparkles className="w-5 h-5 text-white/40" />
                </div>
                <span className="font-bold text-sm text-white">Task Prep Pending</span>
                <span className="text-xs text-white/40 max-w-xs text-center">Clutch hasn't prepped this task yet. Let's analyze it and prepare custom guidelines.</span>
                <button
                  onClick={handleRegenerate}
                  className="mt-4 px-5 py-2.5 bg-white hover:bg-white/90 text-black rounded-xl text-xs font-bold shadow-lg transition-all flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Make Now
                </button>
              </div>
            )}
            
            {task.prepStatus === 'READY' && (
               <div className="space-y-4">
                 {prepSections.length > 0 ? (
                   prepSections.map((sec, idx) => (
                     <div key={idx} className="bg-[--color-card] border border-[--color-border] rounded-3xl overflow-hidden shadow-xl hover:border-white/10 transition-all">
                       <div className="bg-white/5 px-5 py-4 border-b border-white/5 flex justify-between items-center">
                         <span className="text-sm font-extrabold text-white/90 tracking-tight">{sec.heading}</span>
                         <div className="flex items-center gap-2">
                           {['draft', 'outline', 'links'].includes(sec.type?.toLowerCase()) && (
                             <button 
                               onClick={() => copyText(sec.content, `sec-${idx}`)}
                               className="p-1.5 rounded bg-black/40 hover:bg-black/60 text-[--color-muted] hover:text-white transition-colors"
                               title="Copy section"
                             >
                               {copiedSection === `sec-${idx}` ? <CheckCircle2 className="w-3.5 h-3.5 text-white/80" /> : <Copy className="w-3.5 h-3.5" />}
                             </button>
                           )}
                           {idx === 0 && (
                             <button onClick={handleRegenerate} className="p-1.5 rounded bg-black/40 hover:bg-black/60 text-[--color-muted] hover:text-white transition-colors" title="Regenerate prep">
                               <RefreshCw className="w-3.5 h-3.5" />
                             </button>
                           )}
                         </div>
                       </div>
                       <div className="p-6 prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed marker:text-[--color-muted]">
                         <ReactMarkdown
                           components={{
                             a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" className="text-white hover:text-white/80 underline underline-offset-4" />,
                             ...(task.status === 'IN_PROGRESS' && sec.type === 'outline' ? {
                               li: ({node, ...props}) => <CheckableListItem {...props} />,
                               ul: ({node, ...props}) => <ul className="list-none pl-0 m-0" {...props} />
                             } : {})
                           }}
                         >
                           {sec.content}
                         </ReactMarkdown>
                       </div>
                     </div>
                   ))
                 ) : (
                   <div className="bg-[--color-card] border border-[--color-border] rounded-3xl overflow-hidden shadow-xl">
                     <div className="bg-white/5 px-5 py-4 border-b border-white/5 flex justify-between items-center">
                       <span className="text-sm font-bold text-white/90">{task.whatClutchDid || "Artifact"}</span>
                       <button onClick={handleRegenerate} className="p-1.5 rounded bg-black/40 hover:bg-black/60 text-[--color-muted] transition-colors">
                          <RefreshCw className="w-3.5 h-3.5" />
                       </button>
                     </div>
                     <div className="p-6 prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed">
                       <ReactMarkdown
                           components={{
                             a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" className="text-white hover:text-white/80 underline underline-offset-4" />
                           }}
                       >
                         {task.preppedArtifact || "*No output generated*"}
                       </ReactMarkdown>
                     </div>
                   </div>
                 )}
               </div>
            )}
          </div>
        </div>

      </div>

      <AnimatePresence>
        {showStartToast && (
          <>
            {/* High-contrast semi-transparent backdrop behind toast */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-45 pointer-events-none"
            />
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9, x: '-50%' }}
              animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
              exit={{ opacity: 0, scale: 0.9, x: '-50%' }}
              className="fixed bottom-24 left-1/2 bg-[#121212]/95 backdrop-blur-md border border-white/10 text-white px-5 py-3 rounded-2xl font-medium shadow-2xl z-50 flex items-center gap-4 min-w-[280px] justify-between pointer-events-auto"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span className="text-sm font-semibold tracking-wide text-white">Task started</span>
              </div>
              <button 
                onClick={handleUndo}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 text-[10px] font-mono uppercase tracking-wider rounded border border-white/10 transition-colors text-white hover:border-white/30 cursor-pointer pointer-events-auto"
              >
                Undo
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SparklesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
    </svg>
  );
}
