import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { isPast, isToday, isTomorrow } from "date-fns";
import type { Task } from "../types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface TaskStyles {
  isOverdue: boolean;
  isDueToday: boolean;
  isDueTomorrow: boolean;
  isUrgent: boolean;
  cardClasses: string;
}

export function getTaskStyles(task: Task): TaskStyles {
  const isCompleted = task.status === 'DONE';
  const deadlineDate = task.deadline ? new Date(task.deadline) : null;
  
  const isOverdue = !isCompleted && deadlineDate ? (isPast(deadlineDate) && !isToday(deadlineDate)) : false;
  const isDueToday = !isCompleted && deadlineDate ? isToday(deadlineDate) : false;
  const isDueTomorrow = !isCompleted && deadlineDate ? isTomorrow(deadlineDate) : false;
  const isUrgent = !isCompleted && task.priorityLevel === 'URGENT';

  const borderClass = isOverdue 
    ? "border-red-500/80 shadow-[0_0_10px_rgba(239,68,68,0.08)]" 
    : "border-[--color-border] hover:border-white/20";

  return {
    isOverdue,
    isDueToday,
    isDueTomorrow,
    isUrgent,
    cardClasses: cn(
      "bg-[--color-card] transition-all duration-200",
      borderClass
    )
  };
}
