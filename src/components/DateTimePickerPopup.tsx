import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Clock, Calendar, Keyboard, Sparkles, Check } from 'lucide-react';
import { format, addMonths, subMonths, startOfMonth, getDay, getDaysInMonth, isSameDay } from 'date-fns';
import { useStore } from '../store';

interface DateTimePickerPopupProps {
  value: string; // ISO string or empty
  onChange: (val: string) => void;
  onClose: () => void;
}

export function DateTimePickerPopup({ value, onChange, onClose }: DateTimePickerPopupProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Parse initial date
  const initialDate = value ? new Date(value) : new Date();
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  const [currentMonth, setCurrentMonth] = useState<Date>(startOfMonth(selectedDate));
  
  // Time states
  const [hour, setHour] = useState<number>(initialDate.getHours());
  const [minute, setMinute] = useState<number>(Math.floor(initialDate.getMinutes() / 5) * 5);

  // Tab mode: 'pick' | 'type'
  const [mode, setMode] = useState<'pick' | 'type'>('pick');
  const [typedText, setTypedText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseResult, setParseResult] = useState<{
    success: boolean;
    deadline?: string;
    formatted?: string;
    error?: string;
  } | null>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Handle auto-parsing natural text input
  useEffect(() => {
    if (!typedText.trim()) {
      setParseResult(null);
      return;
    }

    setIsParsing(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/parse-deadline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: typedText,
            currentTime: new Date().toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
          })
        });
        const data = await res.json();
        setParseResult(data);
      } catch (err) {
        console.error("Parse Error:", err);
        setParseResult({ success: false, error: "Network error. Try again." });
      } finally {
        setIsParsing(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [typedText]);

  // Generate calendar days
  const daysInMonth = getDaysInMonth(currentMonth);
  const startDay = getDay(startOfMonth(currentMonth)); // 0-6 (Sunday-Saturday)
  
  const days = [];
  
  // Pad previous month's days
  const prevMonth = subMonths(currentMonth, 1);
  const prevDaysCount = getDaysInMonth(prevMonth);
  for (let i = startDay - 1; i >= 0; i--) {
    days.push({
      date: new Date(prevMonth.getFullYear(), prevMonth.getMonth(), prevDaysCount - i),
      isCurrentMonth: false,
    });
  }

  // Current month's days
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({
      date: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i),
      isCurrentMonth: true,
    });
  }

  // Pad next month's days to complete grid
  const nextMonth = addMonths(currentMonth, 1);
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push({
      date: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), i),
      isCurrentMonth: false,
    });
  }

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentMonth(subMonths(currentMonth, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentMonth(addMonths(currentMonth, 1));
  };

  const selectDay = (date: Date) => {
    const updated = new Date(date);
    updated.setHours(hour);
    updated.setMinutes(minute);
    setSelectedDate(updated);
  };

  const applyDateTime = () => {
    if (mode === 'type') {
      if (parseResult && parseResult.success && parseResult.deadline) {
        onChange(parseResult.deadline);
        onClose();
      }
    } else {
      const finalDate = new Date(selectedDate);
      finalDate.setHours(hour);
      finalDate.setMinutes(minute);
      onChange(finalDate.toISOString());
      onClose();
    }
  };

  const clearDeadline = () => {
    onChange('');
    onClose();
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 450, damping: 30 }}
      className="absolute top-full left-1/2 -translate-x-1/2 w-[290px] xs:w-[310px] sm:w-full sm:left-0 sm:right-0 sm:translate-x-0 mt-2 bg-[#0d0d0d] border border-white/15 rounded-2xl p-4 shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-50 overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Mode Switcher */}
      <div className="flex bg-white/5 border border-white/10 rounded-xl p-0.5 mb-4 select-none">
        <button
          type="button"
          onClick={() => setMode('pick')}
          className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
            mode === 'pick'
              ? 'bg-white text-black'
              : 'text-white/40 hover:text-white hover:bg-white/5'
          }`}
        >
          <Calendar className="w-3 h-3" />
          Pick
        </button>
        <button
          type="button"
          onClick={() => setMode('type')}
          className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
            mode === 'type'
              ? 'bg-white text-black'
              : 'text-white/40 hover:text-white hover:bg-white/5'
          }`}
        >
          <Keyboard className="w-3 h-3" />
          Type
        </button>
      </div>

      {mode === 'pick' ? (
        <>
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-white/90 text-sm">
              {format(currentMonth, 'MMMM yyyy')}
            </h4>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-white/30 uppercase tracking-wider mb-2">
            <span>Su</span>
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 mb-4">
            {days.map((day, idx) => {
              const isSelected = isSameDay(day.date, selectedDate);
              const isTodayDate = isSameDay(day.date, new Date());
              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => selectDay(day.date)}
                  className={`h-8 w-8 mx-auto flex items-center justify-center rounded-lg text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-white text-black font-bold scale-110 shadow-lg shadow-white/10'
                      : isTodayDate
                      ? 'border border-white/40 text-white font-bold'
                      : day.isCurrentMonth
                      ? 'text-white/80 hover:bg-white/10'
                      : 'text-white/20 hover:bg-white/5'
                  }`}
                >
                  {day.date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Time Picker Controls */}
          <div className="border-t border-white/5 pt-3 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/50 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Time
              </span>
              <div className="flex items-center">
                <style>{`
                  .custom-time-input::-webkit-calendar-picker-indicator {
                    filter: invert(1);
                    opacity: 0.7;
                    cursor: pointer;
                  }
                `}</style>
                <input
                  type="time"
                  value={`${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`}
                  onChange={(e) => {
                    const timeVal = e.target.value;
                    if (timeVal) {
                      const [hStr, mStr] = timeVal.split(':');
                      const parsedHour = parseInt(hStr, 10);
                      const parsedMinute = parseInt(mStr, 10);
                      if (!isNaN(parsedHour)) setHour(parsedHour);
                      if (!isNaN(parsedMinute)) setMinute(parsedMinute);
                    }
                  }}
                  className="custom-time-input bg-[#141414] text-[#FAFAFA] border border-[#2A2A2A] rounded-[10px] px-3 py-2 text-base outline-none transition-all font-mono min-w-[120px] w-auto focus:border-white/30"
                />
              </div>
            </div>
          </div>
        </>
      ) : (
        /* TYPE MODE */
        <div className="space-y-4 mb-4">
          <div className="space-y-1">
            <label className="text-[9px] font-bold text-white/30 uppercase tracking-widest block pl-1">
              Natural Language Deadline
            </label>
            <input
              type="text"
              placeholder="e.g., tomorrow 5pm, next mon 09:00"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              className="w-full bg-white/5 border border-white/10 focus:border-white/30 focus:bg-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none transition-all font-sans"
              autoFocus
            />
          </div>

          {/* Feedback Section */}
          <div className="min-h-[52px] flex items-center justify-center bg-white/[0.02] border border-white/5 rounded-xl p-3">
            {isParsing ? (
              <span className="text-xs text-white/40 animate-pulse flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-red-500 animate-spin" />
                Parsing with AI...
              </span>
            ) : parseResult ? (
              parseResult.success && parseResult.deadline ? (
                <div className="text-center">
                  <span className="text-xs text-white font-bold block flex items-center justify-center gap-1">
                    <Check className="w-3.5 h-3.5 shrink-0 text-white" /> {parseResult.formatted || 'Ready'}
                  </span>
                  <span className="text-[10px] text-white/30 font-mono block mt-0.5">
                    → {new Date(parseResult.deadline).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-red-400 font-medium text-center">
                  {parseResult.error || "Couldn't understand that date format."}
                </span>
              )
            ) : (
              <span className="text-xs text-white/30 italic text-center">
                Type text (e.g. "tonight at 8", "next fri noon")
              </span>
            )}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={clearDeadline}
          className="flex-1 py-2 rounded-xl text-xs font-semibold text-white/60 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={applyDateTime}
          disabled={mode === 'type' && (!parseResult || !parseResult.success || !parseResult.deadline)}
          className={`flex-1 py-2 rounded-xl text-xs font-bold text-black transition-all shadow-lg shadow-white/5 ${
            mode === 'type' && (!parseResult || !parseResult.success || !parseResult.deadline)
              ? 'bg-white/20 text-white/40 cursor-not-allowed shadow-none'
              : 'bg-white hover:bg-white/90'
          }`}
        >
          Set Deadline
        </button>
      </div>
    </motion.div>
  );
}
