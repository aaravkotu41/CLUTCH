import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { listCalendarEvents } from '../lib/calendar';
import { format, isSameDay, isToday, startOfDay, endOfDay, addDays, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addMonths, subMonths, isSameMonth, subWeeks, addWeeks, differenceInMinutes } from 'date-fns';
import { CalendarPlus, Loader2, X, Plus, ChevronLeft, ChevronRight, XCircle } from 'lucide-react';
import { googleSignIn } from '../lib/auth';
import { getTaskStyles } from '../lib/utils';
import { PrimaryButton } from '../components/PrimaryButton';
import { useNavigate } from 'react-router-dom';

export default function CalendarView() {
  const isConnected = useStore(s => s.isCalendarConnected);
  const tasks = useStore(s => s.tasks);
  const commitments = useStore(s => s.commitments);
  const addCommitment = useStore(s => s.addCommitment);
  const use24HourClock = useStore(s => s.use24HourClock);
  
  const [events, setEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showConnectBanner, setShowConnectBanner] = useState(() => {
    try {
      return localStorage.getItem('clutch_hide_calendar_banner') !== 'true';
    } catch (e) {
      console.warn('localStorage is blocked or unavailable:', e);
      return false;
    }
  });

  const handleDismissBanner = () => {
    try {
      localStorage.setItem('clutch_hide_calendar_banner', 'true');
    } catch (e) {
      console.warn('localStorage is blocked or unavailable:', e);
    }
    setShowConnectBanner(false);
  };
  
  // Local Event Creation state
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [newEventStartTime, setNewEventStartTime] = useState('09:00');
  const [newEventEndTime, setNewEventEndTime] = useState('10:00');

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const navigate = useNavigate();

  // The range of dates we need to fetch events for.
  const dateRange = useMemo(() => {
    if (viewMode === 'month') {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(monthStart);
      return { start: startOfWeek(monthStart), end: endOfWeek(monthEnd) };
    } else {
      return { start: startOfWeek(currentDate), end: endOfWeek(currentDate) };
    }
  }, [currentDate, viewMode]);

  useEffect(() => {
    if (isConnected) {
      loadEvents();
    } else {
      // If not connected, populate events from local commitments
      const localEvents = commitments.map(c => ({
        id: c.id,
        summary: c.title,
        start: { dateTime: c.startTime },
        end: { dateTime: c.endTime },
        isLocal: true
      }));
      setEvents(localEvents);
    }
  }, [isConnected, commitments, dateRange]);

  const loadEvents = async () => {
    setIsLoading(true);
    try {
      const timeMin = startOfDay(dateRange.start).toISOString();
      const timeMax = endOfDay(dateRange.end).toISOString();
      const fetchedEvents = await listCalendarEvents(timeMin, timeMax);
      setEvents(fetchedEvents);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      await googleSignIn();
    } catch (e: any) {
      if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') {
        console.error(e);
      }
    }
  };
  
  const handleAddLocalEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;
    
    const startIso = new Date(`${newEventDate}T${newEventStartTime}`).toISOString();
    const endIso = new Date(`${newEventDate}T${newEventEndTime}`).toISOString();
    
    addCommitment({
      id: `local-evt-${Date.now()}`,
      title: newEventTitle,
      startTime: startIso,
      endTime: endIso
    });
    
    setNewEventTitle('');
    setIsAddingEvent(false);
  };
  
  const prevPeriod = () => setCurrentDate(prev => viewMode === 'month' ? subMonths(prev, 1) : subWeeks(prev, 1));
  const nextPeriod = () => setCurrentDate(prev => viewMode === 'month' ? addMonths(prev, 1) : addWeeks(prev, 1));

  interface CalendarItem {
    id: string;
    type: 'task' | 'event';
    title: string;
    startTime: string;
    durationMinutes: number;
    isUrgent: boolean;
    raw: any;
  }

  const getItemsForDay = (day: Date, requireTime = false) => {
    const items: CalendarItem[] = [];
    
    const dayEvents = events.filter(e => {
      const start = e.start?.dateTime || e.start?.date;
      if (!start) return false;
      return isSameDay(new Date(start), day);
    });
    
    dayEvents.forEach(e => {
      if (e.summary?.startsWith('Clutch: ')) return;
      
      let startTime = e.start?.dateTime;
      let durationMinutes = 60;
      if (!startTime && e.start?.date) {
        startTime = startOfDay(new Date(e.start.date)).toISOString();
        durationMinutes = 1440;
      }
      
      if (e.start?.dateTime && e.end?.dateTime) {
        durationMinutes = differenceInMinutes(new Date(e.end.dateTime), new Date(e.start.dateTime));
      }
      
      items.push({
        id: e.id,
        type: 'event',
        title: e.summary || 'Busy',
        startTime: startTime as string,
        durationMinutes,
        isUrgent: false,
        raw: e
      });
    });
    
    const dayTasks = tasks.filter(t => t.scheduledTime && isSameDay(new Date(t.scheduledTime), day) && t.status !== 'DONE');
    dayTasks.forEach(t => {
      items.push({
        id: t.id,
        type: 'task',
        title: t.title,
        startTime: t.scheduledTime as string,
        durationMinutes: t.estimatedEffortMinutes || 30,
        isUrgent: getTaskStyles(t).isUrgent,
        raw: t
      });
    });
    
    const filtered = requireTime ? items.filter(i => new Date(i.startTime).getHours() !== 0 || new Date(i.startTime).getMinutes() !== 0 || i.durationMinutes !== 1440) : items;
    return filtered.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  };

  const getItemStyle = (item: CalendarItem) => {
    if (item.isUrgent) return 'bg-[--color-accent] text-white';
    if (item.type === 'event') return 'bg-white/20 text-white'; 
    return 'border border-white/30 text-white/90 bg-black';
  };

  const getItemDotStyle = (item: CalendarItem) => {
    if (item.isUrgent) return 'bg-[--color-accent]';
    if (item.type === 'event') return 'bg-white/50';
    return 'bg-transparent border border-white/50';
  };

  const getWeekBlockStyle = (item: CalendarItem) => {
    if (item.isUrgent) return 'bg-[--color-accent] text-white border border-[--color-accent]';
    if (item.type === 'event') return 'bg-white/10 text-white border-l-2 border-l-white/50 backdrop-blur-sm';
    return 'bg-[#1a1a1a] text-white/90 border border-white/20 border-l-2 border-l-white/70';
  };

  const openItem = (item: CalendarItem) => {
    if (item.type === 'task') {
      navigate(`/app/task/${item.id}`);
      setSelectedDay(null);
    }
  };

  const renderMonthGrid = () => {
    const startDate = dateRange.start;
    const endDate = dateRange.end;

    const days = [];
    let day = startDate;
    while (day <= endDate) {
      days.push(day);
      day = addDays(day, 1);
    }

    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border border-white/10 rounded-xl overflow-hidden bg-[#090909]">
        <div className="grid grid-cols-7 border-b border-white/10 bg-black/40">
          {weekdays.map(d => (
            <div key={d} className="text-[10px] sm:text-xs text-white/50 uppercase tracking-wider text-center py-2 border-r border-white/5 last:border-0 font-medium">
              {d.charAt(0)}<span className="hidden sm:inline">{d.slice(1)}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 bg-[#050505]">
          {days.map((d, i) => {
            const isCurrentMonth = isSameMonth(d, currentDate);
            const dayItems = getItemsForDay(d);
            
            return (
              <div 
                key={d.toISOString()} 
                onClick={() => setSelectedDay(d)}
                className={`min-h-[70px] sm:min-h-[120px] border-b border-r border-white/5 p-1 sm:p-2 cursor-pointer transition-colors hover:bg-white/5 ${!isCurrentMonth ? 'bg-white/[0.02]' : 'bg-transparent'} ${i % 7 === 6 ? 'border-r-0' : ''}`}
              >
                <div className="flex justify-center sm:justify-start">
                  <div className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full mb-1 ${isToday(d) ? 'bg-white text-black' : (isCurrentMonth ? 'text-white/90' : 'text-white/30')}`}>
                    {format(d, 'd')}
                  </div>
                </div>
                
                {/* Desktop chips */}
                <div className="hidden sm:flex flex-col gap-1 overflow-hidden h-[80px]">
                   {dayItems.slice(0, 4).map((item, idx) => (
                      <div 
                        key={item.id + idx}
                        onClick={(e) => { e.stopPropagation(); openItem(item); }}
                        className={`text-[9px] px-1.5 py-0.5 rounded truncate font-medium hover:brightness-110 ${getItemStyle(item)}`}
                      >
                        {item.title}
                      </div>
                   ))}
                   {dayItems.length > 4 && (
                     <div className="text-[9px] text-white/40 font-medium pl-1">
                       +{dayItems.length - 4} more
                     </div>
                   )}
                </div>
                
                {/* Mobile dots */}
                <div className="flex sm:hidden flex-wrap gap-1 px-1 justify-center mt-1">
                   {dayItems.slice(0, 5).map((item, idx) => (
                      <div key={item.id + idx} className={`w-1.5 h-1.5 rounded-full ${getItemDotStyle(item)}`} />
                   ))}
                   {dayItems.length > 5 && <div className="w-1 h-1 rounded-full bg-white/20 mt-0.5" />}
                </div>
              </div>
            )
          })}
        </div>
      </motion.div>
    );
  };

  const renderWeekGrid = () => {
    const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(dateRange.start, i));
    const hours = Array.from({ length: 24 }).map((_, i) => i);

    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-[65vh] sm:h-[600px] overflow-y-auto relative border border-white/10 rounded-xl bg-[#090909] custom-scrollbar">
        <div className="flex sticky top-0 bg-black/80 backdrop-blur-md z-20 border-b border-white/10 min-w-[500px]">
          <div className="w-12 shrink-0 border-r border-white/5"></div>
          {weekDays.map((d) => (
            <div key={d.toISOString()} onClick={() => setSelectedDay(d)} className={`flex-1 text-center py-2 border-r border-white/5 last:border-0 cursor-pointer hover:bg-white/5 transition-colors`}>
              <div className="text-[10px] text-white/50 uppercase mb-1">{format(d, 'EEE')}</div>
              <div className={`text-sm font-semibold w-7 h-7 mx-auto rounded-full flex items-center justify-center ${isToday(d) ? 'bg-white text-black' : 'text-white'}`}>{format(d, 'd')}</div>
            </div>
          ))}
        </div>
        
        <div className="flex relative min-w-[500px]">
           <div className="w-12 shrink-0 border-r border-white/5 bg-black/40 relative z-10">
             {hours.map(hour => (
               <div key={hour} className="h-14 border-b border-white/5 text-[9px] text-white/40 text-right pr-2 py-1 font-mono">
                 {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
               </div>
             ))}
           </div>
           <div className="flex-1 flex relative bg-[#050505]">
              {weekDays.map((d) => {
                const dayItems = getItemsForDay(d, true);
                return (
                   <div key={d.toISOString()} className="flex-1 border-r border-white/5 last:border-0 relative cursor-pointer group" onClick={() => setSelectedDay(d)}>
                     {hours.map(hour => (
                       <div key={hour} className="h-14 border-b border-white/5 group-hover:bg-white/[0.02]"></div>
                     ))}
                     {dayItems.map((item, idx) => {
                       const start = new Date(item.startTime);
                       const top = (start.getHours() + start.getMinutes() / 60) * 56; // 56px = h-14
                       const height = Math.max((item.durationMinutes / 60) * 56, 16); 
                       return (
                         <div 
                           key={item.id + idx}
                           onClick={(e) => { e.stopPropagation(); openItem(item); }}
                           className={`absolute left-0.5 right-0.5 rounded p-1 sm:p-1.5 text-[9px] sm:text-[10px] overflow-hidden cursor-pointer shadow-sm hover:brightness-125 transition-all z-10 ${getWeekBlockStyle(item)}`}
                           style={{ top: `${top}px`, height: `${height}px` }}
                         >
                           <div className="font-bold leading-tight">{item.title}</div>
                           {height >= 32 && <div className="text-[8px] sm:text-[9px] opacity-70 mt-0.5 font-mono">{format(start, use24HourClock ? 'HH:mm' : 'h:mm a')}</div>}
                         </div>
                       )
                     })}
                   </div>
                )
              })}
           </div>
        </div>
      </motion.div>
    );
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 pt-10 pb-24 max-w-5xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
          
          <div className="bg-[#141414] rounded-lg p-1 flex items-center border border-white/5">
            <button onClick={() => setViewMode('month')} className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${viewMode === 'month' ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white'}`}>Month</button>
            <button onClick={() => setViewMode('week')} className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${viewMode === 'week' ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white'}`}>Week</button>
          </div>
        </div>
        
        <div className="flex items-center gap-1 sm:gap-2 w-full sm:w-auto justify-between sm:justify-end">
           <button onClick={() => setCurrentDate(new Date())} className="text-xs font-medium text-white/50 hover:text-white px-2">Today</button>
           
           <div className="flex items-center bg-[#141414] rounded-full p-1 border border-white/5">
             <button onClick={prevPeriod} className="p-1.5 hover:bg-white/10 rounded-full transition-colors"><ChevronLeft className="w-4 h-4"/></button>
             <span className="font-semibold text-xs sm:text-sm w-28 sm:w-36 text-center tracking-wide">
               {viewMode === 'month' ? format(currentDate, 'MMMM yyyy') : `${format(dateRange.start, 'MMM d')} - ${format(dateRange.end, 'MMM d')}`}
             </span>
             <button onClick={nextPeriod} className="p-1.5 hover:bg-white/10 rounded-full transition-colors"><ChevronRight className="w-4 h-4"/></button>
           </div>
           
           {!isConnected && (
              <button onClick={() => setIsAddingEvent(true)} className="ml-2 flex items-center justify-center w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 bg-white/10 hover:bg-white/20 rounded-full text-xs font-bold transition-colors">
                <Plus className="w-4 h-4 sm:mr-1" /> <span className="hidden sm:inline">Add</span>
              </button>
           )}
        </div>
      </div>
      
      {!isConnected && showConnectBanner && (
        <div className="mb-6 bg-white/5 border border-white/10 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <CalendarPlus className="w-5 h-5 text-white shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-white">Connect Google Calendar</span>
              <span className="text-white/60 ml-2 hidden sm:inline">for real-time sync with your actual schedule.</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button onClick={handleConnect} className="text-xs font-bold bg-white hover:bg-white/90 text-black px-3 py-1.5 rounded-lg transition-colors shadow-sm">
              Connect
            </button>
            <button onClick={handleDismissBanner} className="p-1.5 text-[--color-muted] hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {isAddingEvent && (
          <motion.form 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleAddLocalEvent} 
            className="mb-6 bg-[#141414] border border-white/10 p-5 rounded-xl space-y-4 overflow-hidden"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm tracking-wide">Add Local Event</h3>
              <button type="button" onClick={() => setIsAddingEvent(false)} className="text-[--color-muted] hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[--color-muted] mb-1 font-medium">Event Name</label>
                <input type="text" value={newEventTitle} onChange={e => setNewEventTitle(e.target.value)} required placeholder="e.g. Doctor Appointment" className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm focus:border-white/30 transition-colors outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[--color-muted] mb-1 font-medium">Date</label>
                <input type="date" value={newEventDate} onChange={e => setNewEventDate(e.target.value)} required className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm focus:border-white/30 transition-colors outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[--color-muted] mb-1 font-medium">Start</label>
                  <input type="time" value={newEventStartTime} onChange={e => setNewEventStartTime(e.target.value)} required className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm focus:border-white/30 transition-colors outline-none" />
                </div>
                <div>
                  <label className="block text-xs text-[--color-muted] mb-1 font-medium">End</label>
                  <input type="time" value={newEventEndTime} onChange={e => setNewEventEndTime(e.target.value)} required className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm focus:border-white/30 transition-colors outline-none" />
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <PrimaryButton type="submit" className="w-full sm:w-auto px-8">Save Event</PrimaryButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="relative">
         {isLoading && (
           <div className="absolute inset-0 z-30 bg-black/50 backdrop-blur-sm flex items-center justify-center rounded-xl">
             <Loader2 className="w-8 h-8 animate-spin text-white/50" />
           </div>
         )}
         
         {viewMode === 'month' ? renderMonthGrid() : renderWeekGrid()}
      </div>

      <AnimatePresence>
        {selectedDay && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedDay(null)}
          >
            <motion.div 
              initial={{ y: 20, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 20, scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-6 w-full max-w-sm max-h-[80vh] flex flex-col shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-xl font-bold">{format(selectedDay, 'EEEE')}</h2>
                  <p className="text-xs text-[--color-muted] font-medium tracking-wide mt-0.5">{format(selectedDay, 'MMMM d, yyyy')}</p>
                </div>
                <button onClick={() => setSelectedDay(null)} className="p-2 -mt-2 -mr-2 bg-black/20 hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-5 h-5 text-white/60" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {getItemsForDay(selectedDay).length === 0 ? (
                  <p className="text-center py-12 text-white/30 text-sm">No events or tasks scheduled.</p>
                ) : (
                  getItemsForDay(selectedDay).map((item, idx) => {
                    const isUrgent = item.isUrgent;
                    const start = format(new Date(item.startTime), use24HourClock ? 'HH:mm' : 'h:mm a');
                    return (
                      <div 
                        key={item.id + idx}
                        onClick={() => openItem(item)}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer hover:brightness-110 transition-all shadow-sm ${item.type === 'task' ? 'bg-[#141414] border-white/10' : 'bg-white/5 border-transparent'}`}
                      >
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${isUrgent ? 'bg-[--color-accent] shadow-[0_0_8px_rgba(239,68,68,0.5)]' : (item.type === 'event' ? 'bg-white/60' : 'border border-white/50 bg-transparent')}`} />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm leading-tight text-white/90">{item.title}</p>
                          <p className="text-[10px] text-white/40 font-mono mt-1 flex items-center gap-1.5">
                            <span>{start}</span>
                            {item.durationMinutes > 0 && (
                              <>
                                <span className="w-0.5 h-0.5 rounded-full bg-white/20" />
                                <span>{Math.round(item.durationMinutes)}m</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
