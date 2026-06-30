import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../store';
import { 
  Mic, MicOff, Volume2, VolumeX, X, Loader2, Sparkles, 
  Check, Play, RotateCcw, Calendar, Flame, ArrowRight, CornerDownLeft, AlertCircle,
  ChevronDown, ChevronUp, History
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Task, TaskCategory, TaskType, PriorityLevel, Intensity } from '../types';

export function VoiceAssistantOverlay() {
  const store = useStore();
  const navigate = useNavigate();

  const isOpen = store.voiceAssistantOpen;
  const setIsOpen = store.setVoiceAssistantOpen;
  const voiceResponsesEnabled = store.voiceResponsesEnabled;
  const setVoiceResponsesEnabled = store.setVoiceResponsesEnabled;

  const [isSupported, setIsSupported] = useState(false);
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  // Execution Results State
  const [parsedResult, setParsedResult] = useState<any>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSubtext, setFeedbackSubtext] = useState('');
  
  // Custom Manual Typing Input Fallback
  const [manualInput, setManualInput] = useState('');

  // History State
  const [history, setHistory] = useState<Array<{id: string, text: string, type: 'user' | 'assistant'}>>([]);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const historyEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isHistoryExpanded && historyEndRef.current) {
      historyEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history, isHistoryExpanded]);

  // Speech Recognition reference
  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition feature detection
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
        setErrorText('');
        setTranscript('');
        setInterimTranscript('');
        setParsedResult(null);
        setFeedbackText('');
        setFeedbackSubtext('');
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          setTranscript(prev => (prev + ' ' + final).trim());
        }
        setInterimTranscript(interim);
      };

      rec.onerror = (event: any) => {
        console.error('Speech Recognition Error:', event.error);
        if (event.error === 'not-allowed') {
          setPermissionState('denied');
          setErrorText('Microphone permission was denied. Please allow microphone access in your browser settings.');
        } else if (event.error === 'no-speech') {
          setErrorText('No speech detected. Please try speaking again.');
        } else {
          setErrorText(`Error: ${event.error}`);
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    } else {
      setIsSupported(false);
    }

    // Prefetch Synthesis voices
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as any })
        .then((status) => {
          if (status.state === 'prompt' || status.state === 'granted' || status.state === 'denied') {
            setPermissionState(status.state);
          }
          status.onchange = () => {
            if (status.state === 'prompt' || status.state === 'granted' || status.state === 'denied') {
              setPermissionState(status.state);
            }
          };
        })
        .catch((e) => console.warn('Microphone permission query not supported:', e));
    }
  }, []);

  // Sync Listening State
  const startListening = async () => {
    if (!isSupported || !recognitionRef.current) return;
    setErrorText('');
    setParsedResult(null);
    setFeedbackText('');
    setFeedbackSubtext('');

    try {
      // Request mic permission on tap (one-line reason displayed on UI beforehand)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop stream immediately just used for permission check
      stream.getTracks().forEach(track => track.stop());
      setPermissionState('granted');
      recognitionRef.current.start();
    } catch (err) {
      console.error('Permission error:', err);
      setPermissionState('denied');
      setErrorText('Clutch needs microphone access to parse your hands-free verbal commands.');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  };

  // Run intent parsing API
  const processCommand = async (commandText: string) => {
    if (!commandText.trim()) return;
    setHistory(prev => [...prev, { id: Date.now().toString() + Math.random(), type: 'user', text: commandText }]);
    setIsLoading(true);
    setErrorText('');
    setParsedResult(null);
    setFeedbackText('');
    setFeedbackSubtext('');

    try {
      const res = await fetch('/api/voice-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: commandText,
          currentTime: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          taskList: store.tasks.map(t => ({ id: t.id, title: t.title, status: t.status }))
        })
      });
      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }
      
      const payload = data.result;
      handleParsedIntent(payload, commandText);
    } catch (err: any) {
      console.error(err);
      setErrorText(err.message || 'Error processing your command.');
      speakText('Sorry, there was an error processing that command.');
    } finally {
      setIsLoading(false);
    }
  };

  // Trigger processing automatically when voice transcription finishes
  useEffect(() => {
    if (!isListening && transcript.trim() && !isLoading && !parsedResult && !feedbackText) {
      processCommand(transcript);
    }
  }, [isListening, transcript]);

  // Read response aloud
  const speakText = (text: string) => {
    setHistory(prev => [...prev, { id: Date.now().toString() + Math.random(), type: 'assistant', text }]);
    if (!voiceResponsesEnabled) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      
      const voices = window.speechSynthesis.getVoices();
      const googleVoice = voices.find(v => v.lang.startsWith('en-US') && (v.name.includes('Google') || v.name.includes('Natural')));
      if (googleVoice) {
        utterance.voice = googleVoice;
      }
      window.speechSynthesis.speak(utterance);
    }
  };

  // Perform State Mutation or UI Navigation based on Gemini parsed intent
  const handleParsedIntent = (payload: any, originalText: string) => {
    const { intent, clarifyingQuestion, taskData, queryData, controlData } = payload;

    if (clarifyingQuestion) {
      setFeedbackText(clarifyingQuestion);
      speakText(clarifyingQuestion);
      setParsedResult({ intent: 'AMBIGUOUS', clarifyingQuestion });
      return;
    }

    switch (intent) {
      case 'ADD_TASK': {
        if (!taskData || !taskData.title) {
          setFeedbackText("I heard you, but couldn't extract a clear task title. Could you rephrase?");
          speakText("I heard you, but couldn't extract a clear task title. Could you rephrase?");
          break;
        }
        // Save drafting data for confirmation UI
        setParsedResult({
          intent: 'ADD_TASK',
          task: {
            title: taskData.title,
            category: (taskData.category || 'other') as TaskCategory,
            type: (taskData.type || 'PHYSICAL_PREP') as TaskType,
            priorityLevel: (taskData.priorityLevel || 'MEDIUM') as PriorityLevel,
            deadline: taskData.deadline || null,
            estimatedEffortMinutes: taskData.estimatedEffortMinutes || 30,
            intensity: (taskData.intensity || 'GENTLE') as Intensity,
            details: {}
          }
        });
        const spokenMsg = `I've drafted a task to ${taskData.title}. Would you like me to save it?`;
        setFeedbackText(spokenMsg);
        speakText(spokenMsg);
        break;
      }

      case 'QUERY_DAY': {
        const queryType = queryData?.queryType || 'today';
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const activeTasks = store.tasks.filter(t => t.status !== 'DONE');
        const overdueTasks = activeTasks.filter(t => t.deadline && new Date(t.deadline) < now);
        
        const todayTasks = activeTasks.filter(t => {
          if (!t.deadline) return false;
          return t.deadline.startsWith(todayStr);
        });

        // Earliest scheduled or deadline
        const sortedUpcoming = [...activeTasks].sort((a, b) => {
          const timeA = a.scheduledTime || a.deadline || '';
          const timeB = b.scheduledTime || b.deadline || '';
          if (!timeA) return 1;
          if (!timeB) return -1;
          return timeA.localeCompare(timeB);
        });

        let reply = '';
        let subReply = '';

        if (queryType === 'overdue') {
          if (overdueTasks.length === 0) {
            reply = "You don't have any overdue tasks right now. Great job!";
          } else {
            reply = `You have ${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}.`;
            subReply = `Next overdue task: "${overdueTasks[0].title}".`;
          }
        } else if (queryType === 'next') {
          if (sortedUpcoming.length === 0) {
            reply = "You are all caught up! Nothing scheduled next.";
          } else {
            const nextTask = sortedUpcoming[0];
            const dueLabel = nextTask.deadline ? `due at ${new Date(nextTask.deadline).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}` : 'scheduled next';
            reply = `Next up is "${nextTask.title}", ${dueLabel}.`;
            subReply = `You have ${activeTasks.length} active tasks remaining total.`;
          }
        } else { // today / all
          const count = todayTasks.length;
          if (count === 0) {
            reply = "You have no tasks scheduled for today. It's a clean slate!";
          } else {
            reply = `You have ${count} task${count > 1 ? 's' : ''} scheduled for today.`;
            const first = todayTasks[0];
            subReply = `First task up: "${first.title}".`;
          }
        }

        setFeedbackText(reply);
        if (subReply) setFeedbackSubtext(subReply);
        speakText(`${reply} ${subReply}`);
        setParsedResult({ intent: 'QUERY_DAY' });
        break;
      }

      case 'CONTROL_TASK': {
        const action = controlData?.controlAction;
        const targetId = controlData?.targetTaskId;
        const targetName = controlData?.targetTaskName;

        if (!targetId || !action) {
          const errMsg = `I couldn't find a task matching "${targetName || originalText}" to ${action || 'control'}.`;
          setFeedbackText(errMsg);
          speakText(errMsg);
          break;
        }

        const taskToUpdate = store.tasks.find(t => t.id === targetId);
        if (!taskToUpdate) {
          setFeedbackText("Task not found in your database.");
          break;
        }

        if (action === 'complete') {
          store.updateTask(targetId, { status: 'DONE' });
          const reply = `Completed task: "${taskToUpdate.title}".`;
          setFeedbackText(reply);
          speakText(reply);
        } else if (action === 'start') {
          store.updateTask(targetId, { status: 'IN_PROGRESS' });
          // Optionally auto-lock focus lock
          store.setFocusLockTask(taskToUpdate);
          const reply = `Starting "${taskToUpdate.title}". Launched focus lock!`;
          setFeedbackText(reply);
          speakText(reply);
        } else if (action === 'snooze') {
          const count = taskToUpdate.snoozeCount || 0;
          // Set new deadline 1 hour from now
          const snoozedTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
          store.updateTask(targetId, { 
            status: 'SNOOZED', 
            snoozeCount: count + 1,
            deadline: snoozedTime,
            scheduledTime: snoozedTime
          });
          const reply = `Snoozed "${taskToUpdate.title}" for 1 hour.`;
          setFeedbackText(reply);
          speakText(reply);
        }

        setParsedResult({ intent: 'CONTROL_TASK' });
        break;
      }

      case 'PLAN_DAY': {
        setFeedbackText("Starting your day planner. Directing you to Plan View.");
        speakText("Starting your day planner.");
        
        // Let's close overlay and redirect to Plan page
        setTimeout(() => {
          setIsOpen(false);
          navigate('/app/plan');
        }, 1200);

        setParsedResult({ intent: 'PLAN_DAY' });
        break;
      }

      default: {
        const fall = "I couldn't match your command. Try saying 'add a task', 'what's next', or 'mark task as done'.";
        setFeedbackText(fall);
        speakText(fall);
        setParsedResult({ intent: 'UNKNOWN' });
        break;
      }
    }
  };

  // Add Task creation confirmation handler
  const confirmCreateTask = () => {
    if (!parsedResult || parsedResult.intent !== 'ADD_TASK' || !parsedResult.task) return;
    
    const draft = parsedResult.task;
    const newTask: Task = {
      id: 'task-' + Date.now(),
      title: draft.title,
      category: draft.category,
      type: draft.type,
      priorityLevel: draft.priorityLevel,
      deadline: draft.deadline,
      estimatedEffortMinutes: draft.estimatedEffortMinutes,
      scheduledTime: draft.deadline, // default scheduled time to deadline
      alertLeadTimeMinutes: 15,
      intensity: draft.intensity,
      details: {},
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date().toISOString()
    };

    store.addTask(newTask);
    
    const speakConfirm = `Successfully created task: ${draft.title}.`;
    setFeedbackText(speakConfirm);
    setFeedbackSubtext('');
    speakText(speakConfirm);
    
    setParsedResult({ intent: 'CONFIRMED' });
  };

  // Demo Command Simulation Handler
  const handleSimulateCommand = (phrase: string) => {
    setTranscript(phrase);
    processCommand(phrase);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black z-50 flex flex-col justify-between p-6 md:p-10 font-sans text-white select-none overflow-y-auto"
        id="voice-assistant-modal"
      >
        {/* TOP BAR / HEADER */}
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-500 animate-pulse" />
            <span className="text-[11px] font-mono font-black uppercase tracking-widest text-white/50">
              Clutch Voice Layer
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* TTS Mute Toggle */}
            <button
              onClick={() => {
                const nextState = !voiceResponsesEnabled;
                setVoiceResponsesEnabled(nextState);
                if (nextState) {
                  speakText("Voice response enabled.");
                } else {
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-all text-[10px] font-mono text-white/40 hover:text-white"
              title="Toggle Speak Responses"
            >
              {voiceResponsesEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-white/60" />
                  <span>TTS ACTIVE</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>MUTED</span>
                </>
              )}
            </button>

            {/* Close Button */}
            <button
              onClick={() => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                stopListening();
                setIsOpen(false);
              }}
              className="p-2 rounded-full border border-white/10 bg-white/[0.02] hover:bg-white/10 hover:border-white/20 transition-all text-white/60 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MAIN INTERACTIVE CORE */}
        <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto w-full my-8 space-y-8">
          
          {/* EQUALIZER & PULSING MIC ORB */}
          <div className="relative flex flex-col items-center justify-center">
            
            {/* Spring pulsing core aura */}
            <AnimatePresence>
              {isListening && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0.2 }}
                  animate={{ 
                    scale: [1, 1.35, 1],
                    opacity: [0.15, 0.4, 0.15]
                  }}
                  transition={{ 
                    repeat: Infinity, 
                    duration: 2, 
                    ease: "easeInOut" 
                  }}
                  className="absolute w-36 h-36 rounded-full bg-red-600/20 blur-xl pointer-events-none"
                />
              )}
            </AnimatePresence>

            {/* Mic FAB Trigger */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={isListening ? stopListening : startListening}
              className={`relative z-10 w-24 h-24 rounded-full flex items-center justify-center shadow-2xl border transition-all duration-300 ${
                isListening 
                  ? "bg-red-600 border-red-500 shadow-red-600/30 text-white" 
                  : "bg-white text-black border-white/20 shadow-white/5"
              }`}
            >
              {isListening ? (
                <Mic className="w-10 h-10 animate-pulse" />
              ) : (
                <Mic className="w-10 h-10" />
              )}
            </motion.button>

            {/* Animated Equalizer Waveform */}
            <AnimatePresence>
              {isListening && (
                <div className="flex items-center gap-1.5 h-8 mt-6">
                  {[...Array(9)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{
                        scaleY: [0.3, 1.8, 0.5, 2.2, 0.3],
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 0.7 + (i * 0.1),
                        ease: "easeInOut"
                      }}
                      className="w-1 h-5 bg-red-500 rounded-full origin-center"
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* TRANSCRIPT & STATUS LOGS */}
          <div className="w-full text-center space-y-3">
            {isListening && (
              <p className="text-[10px] font-mono text-red-500 tracking-widest uppercase animate-pulse">
                Listening Hands-Free...
              </p>
            )}

            {/* Main Live Speech text display */}
            <div className="min-h-[4rem] flex items-center justify-center px-4">
              {isListening ? (
                <p className="text-xl md:text-2xl font-light text-white tracking-tight leading-snug">
                  {transcript || interimTranscript ? (
                    <>
                      <span>{transcript}</span>
                      <span className="text-white/40">{interimTranscript}</span>
                    </>
                  ) : (
                    <span className="text-white/30 italic">"Speak your command..."</span>
                  )}
                </p>
              ) : isLoading ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-white/40" />
                  <p className="text-xs font-mono text-white/30 uppercase tracking-widest">
                    Analyzing Transcript...
                  </p>
                </div>
              ) : errorText ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex gap-3 max-w-md items-start text-left">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-400 font-mono leading-relaxed">{errorText}</p>
                </div>
              ) : feedbackText ? (
                <div className="space-y-2 max-w-lg mx-auto">
                  <motion.h3 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-lg md:text-xl font-medium tracking-tight text-white leading-relaxed"
                  >
                    {feedbackText}
                  </motion.h3>
                  {feedbackSubtext && (
                    <motion.p 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.5 }}
                      className="text-xs font-mono text-white uppercase tracking-wider"
                    >
                      {feedbackSubtext}
                    </motion.p>
                  )}
                </div>
              ) : (
                <p className="text-sm font-light text-white/40 max-w-md leading-relaxed">
                  Press the microphone button and state your intent, or choose a simulation chip below to test instant parsing.
                </p>
              )}
            </div>

            {/* Mic Request Reason */}
            {permissionState === 'prompt' && isSupported && (
              <p className="text-[10px] font-mono text-white/30 uppercase tracking-wider">
                Tap to grant mic permission and start hands-free voice control
              </p>
            )}
          </div>

          {/* HISTORY SECTION */}
          {history.length > 0 && (
            <div className="w-full max-w-md mx-auto flex flex-col items-center">
              <button
                onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 transition-colors text-xs text-white/60 hover:text-white"
              >
                <History className="w-3.5 h-3.5" />
                <span>Recent Commands</span>
                {isHistoryExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <AnimatePresence>
                {isHistoryExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="w-full overflow-hidden mt-3"
                  >
                    <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 max-h-[30vh] overflow-y-auto space-y-3 flex flex-col">
                      {history.map((msg, i) => (
                        <div
                          key={msg.id}
                          className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                            msg.type === 'user'
                              ? 'bg-red-500/10 text-white self-end rounded-tr-sm border border-red-500/20'
                              : 'bg-white/5 text-white/80 self-start rounded-tl-sm border border-white/10'
                          }`}
                        >
                          <span className="opacity-50 text-[9px] uppercase tracking-wider mb-1 block">
                            {msg.type === 'user' ? 'You' : 'Clutch'}
                          </span>
                          {msg.text}
                        </div>
                      ))}
                      <div ref={historyEndRef} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* DRAFT PREVIEW & ACTION BOXES (e.g., ADD_TASK Draft) */}
          <AnimatePresence>
            {parsedResult && parsedResult.intent === 'ADD_TASK' && parsedResult.task && (
              <motion.div
                initial={{ opacity: 0, y: 15, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                className="w-full bg-white/[0.02] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <span className="text-[10px] font-mono font-bold text-red-500 uppercase tracking-widest">
                    Drafted Task Details
                  </span>
                  <div className="px-2.5 py-0.5 rounded bg-white/10 text-[9px] font-mono uppercase tracking-wider text-white/80">
                    {parsedResult.task.category}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <h4 className="text-white font-medium text-sm leading-snug">
                      {parsedResult.task.title}
                    </h4>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 bg-black/40 border border-white/5 rounded-xl space-y-0.5">
                      <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block">Priority</span>
                      <span className="font-mono font-bold text-white uppercase tracking-wider">
                        {parsedResult.task.priorityLevel}
                      </span>
                    </div>

                    <div className="p-2.5 bg-black/40 border border-white/5 rounded-xl space-y-0.5">
                      <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block">Effort</span>
                      <span className="font-mono text-white">
                        {parsedResult.task.estimatedEffortMinutes} mins
                      </span>
                    </div>

                    {parsedResult.task.deadline && (
                      <div className="col-span-2 p-2.5 bg-black/40 border border-white/5 rounded-xl flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-white/40" />
                        <div className="space-y-0.5">
                          <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest block">Deadline</span>
                          <span className="font-mono text-[11px] text-white">
                            {new Date(parsedResult.task.deadline).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Draft action buttons */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setParsedResult(null);
                      setFeedbackText('');
                    }}
                    className="flex-1 border border-white/10 hover:border-white/20 bg-black text-white text-xs font-mono py-2.5 rounded-xl uppercase tracking-wider transition-all"
                  >
                    Discard
                  </button>
                  <button
                    onClick={confirmCreateTask}
                    className="flex-1 bg-white hover:bg-white/90 text-black text-xs font-bold py-2.5 rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Task
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* UNSUPPORTED BROWSER OR PERMISSION DENIED TEXT INPUT FALLBACK */}
          {(!isSupported || permissionState === 'denied') && (
            <div className="w-full space-y-4 mt-2">
              <div className="text-center p-3 bg-white/[0.02] border border-white/5 rounded-2xl max-w-md mx-auto">
                <p className="text-xs text-white/40 leading-relaxed font-light">
                  {!isSupported 
                    ? "Your browser doesn't support the SpeechRecognition API. Use the keyboard entry below to test the parsing flow!"
                    : "Microphone permission is currently restricted. Type your phrase below to communicate with Clutch Assistant."
                  }
                </p>
              </div>

              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (manualInput.trim()) {
                    handleSimulateCommand(manualInput);
                    setManualInput('');
                  }
                }}
                className="flex items-center gap-2 max-w-md mx-auto w-full bg-black border border-white/10 rounded-xl px-3 py-2 focus-within:border-white/20 transition-all"
              >
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Type a command e.g. 'what's next'"
                  className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/20"
                />
                <button
                  type="submit"
                  disabled={!manualInput.trim()}
                  className="bg-white text-black font-extrabold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider hover:bg-white/90 disabled:bg-white/10 disabled:text-white/30 transition-all shrink-0 flex items-center gap-1"
                >
                  Send
                  <CornerDownLeft className="w-2.5 h-2.5" />
                </button>
              </form>
            </div>
          )}

        </div>

        {/* BOTTOM AREA: SIMULATION CHIPS (For guaranteed robust walkthrough and demo) */}
        <div className="w-full max-w-2xl mx-auto space-y-3.5 border-t border-white/5 pt-5 md:pt-8">
          <div className="flex items-center justify-between px-1">
            <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">
              Simulation Deck (Instant Demo)
            </span>
            <span className="text-[9px] font-mono text-red-500 uppercase tracking-widest animate-pulse">
              Credit-Free Parsing
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "What's Next?", text: "what's next?" },
              { label: "Add Task", text: "add a task to pay electricity bill Friday at 6pm" },
              { label: "Mark Bill Done", text: "mark the bill as done" },
              { label: "Plan My Day", text: "plan my day" }
            ].map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSimulateCommand(chip.text)}
                className="text-left p-3 rounded-xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/10 text-white transition-all space-y-1.5"
              >
                <span className="text-[10px] font-bold text-white tracking-tight block">
                  {chip.label}
                </span>
                <span className="text-[9px] font-mono text-white/30 line-clamp-1 block leading-normal italic">
                  "{chip.text}"
                </span>
              </button>
            ))}
          </div>
        </div>

      </motion.div>
    </AnimatePresence>
  );
}
