import { useNavigate } from 'react-router-dom';
import { format, isPast, isToday } from 'date-fns';
import { motion } from 'motion/react';
import { 
  FileText, Mail, MessageSquare, Edit3, Clipboard, 
  Users, Presentation, Dumbbell, ShoppingCart, CheckSquare, Sparkles,
  AlertCircle
} from 'lucide-react';
import { cn, getTaskStyles } from '../lib/utils';
import type { Task } from '../types';
import { useStore } from '../store';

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

export default function TaskCard({ task, index }: { task: Task; index: number }) {
  const navigate = useNavigate();
  const Icon = CATEGORY_ICONS[task.category] || Sparkles;
  const use24HourClock = useStore(s => s.use24HourClock);
  
  const { isOverdue, isDueToday, isDueTomorrow, isUrgent, cardClasses } = getTaskStyles(task);

  const formatScheduled = (iso?: string | null) => {
    if (!iso) return 'Unscheduled';
    const d = new Date(iso);
    const timePattern = use24HourClock ? 'HH:mm' : 'h:mm a';
    return isToday(d) ? `Today, ${format(d, timePattern)}` : format(d, `MMM d, ${timePattern}`);
  };

  return (
    <motion.div
      layout
      layoutId={`task-${task.id}`}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileTap={{ scale: 0.97 }}
      transition={{ 
        layout: { type: 'spring', stiffness: 400, damping: 30 },
        opacity: { duration: 0.2 },
        y: { delay: index * 0.05, type: 'spring', stiffness: 400, damping: 30 },
        scale: { type: 'spring', stiffness: 500, damping: 25 }
      }}
      onClick={() => navigate(`/app/task/${task.id}`)}
      className={cn(
        "relative w-full border rounded-2xl p-4 flex flex-col gap-3 cursor-pointer overflow-hidden group",
        cardClasses
      )}
    >
      {isUrgent && (
        <div className="absolute top-2 left-2 z-20 text-red-500 animate-pulse" title="Urgent Task">
          <AlertCircle className="w-4 h-4 fill-red-500/10" />
        </div>
      )}
      
      <div className="flex justify-between items-start gap-4 relative z-10">
        <div className="flex items-start gap-3">
          <motion.div layoutId={`task-icon-container-${task.id}`} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center shrink-0">
            <motion.div layoutId={`task-icon-${task.id}`}>
              <Icon className="w-5 h-5 text-white/80" />
            </motion.div>
          </motion.div>
          <div className="flex flex-col">
            <motion.h3 layoutId={`task-title-${task.id}`} className="font-semibold text-base leading-tight text-white/90 line-clamp-2">
              {task.title}
            </motion.h3>
            {isDueToday && (
              <div className="text-red-500 text-xs font-semibold mt-1">
                Due today
              </div>
            )}
            {isDueTomorrow && (
              <div className="text-red-500 text-xs font-semibold mt-1">
                Due tomorrow
              </div>
            )}
            {isOverdue && (
              <div className="text-red-500 text-xs font-semibold mt-1">
                Overdue
              </div>
            )}
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs text-[--color-muted] font-mono">
                {formatScheduled(task.scheduledTime)}
              </span>
              {task.orgCategory && (
                <>
                  <span className="text-white/20 text-[10px] select-none">•</span>
                  <span className={cn(
                    "text-[9px] px-2 py-0.5 rounded-md border font-mono uppercase tracking-wider font-semibold",
                    task.orgCategory.toUpperCase() === 'WORK' ? 'bg-zinc-800/60 border-zinc-700/50 text-zinc-300' :
                    task.orgCategory.toUpperCase() === 'PERSONAL' ? 'bg-white/5 border-white/10 text-white/70' :
                    task.orgCategory.toUpperCase() === 'URGENT' ? 'bg-white/5 border-white/10 text-white/50' :
                    'bg-white/5 border-white/10 text-white/50'
                  )}>
                    {task.orgCategory}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {task.status === 'IN_PROGRESS' ? (
          <motion.div 
            layout
            className="relative px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 bg-white/10 text-white border border-white/20 flex items-center gap-1.5 shadow-[0_0_10px_rgba(255,255,255,0.05)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
            IN PROGRESS
          </motion.div>
        ) : (
          <motion.div 
            layout
            className={cn(
              "relative px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 overflow-hidden",
              task.prepStatus === 'READY' ? 'bg-white text-black' :
              task.prepStatus === 'PREPPING' ? 'bg-white/10 text-white/70' :
              task.prepStatus === 'FAILED' ? 'bg-red-500/20 text-red-400' :
              'bg-white/5 text-[--color-muted]'
            )}
          >
            {task.prepStatus === 'PREPPING' && (
              <motion.div 
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
                animate={{ x: ['-150%', '150%'] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
              />
            )}
            <span className="relative z-10">
              {task.prepStatus === 'PREPPING' ? 'Prepping...' : task.prepStatus}
            </span>
          </motion.div>
        )}
      </div>
      
      {task.prepStatus === 'READY' && task.whatClutchDid && (
        <motion.div 
          layout
          initial={{ opacity: 0, scaleY: 0.9, originY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          className="mt-1 flex items-center gap-2 text-xs text-[--color-muted] bg-black/40 p-2.5 rounded-lg border border-white/5"
        >
          <Sparkles className="w-3 h-3 text-white/80" />
          <span>{task.whatClutchDid}</span>
        </motion.div>
      )}
    </motion.div>
  );
}
