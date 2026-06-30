import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { googleSignIn } from '../lib/auth';
import { requestNotificationPermission } from '../lib/notifications';
import { 
  ArrowRight, 
  ArrowLeft,
  Calendar, 
  Sparkles, 
  Bell, 
  Volume2, 
  Check, 
  Lock, 
  ShieldAlert, 
  FileText, 
  ChevronRight,
  Sparkle,
  Laptop,
  Smartphone,
  Mic,
  AlertTriangle
} from 'lucide-react';

export default function OnboardingView() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPlayingSound, setIsPlayingSound] = useState(false);

  // Store actions and states
  const completeOnboarding = useStore(s => s.completeOnboarding);
  const seedDemoData = useStore(s => s.seedDemoData);
  const isCalendarConnected = useStore(s => s.isCalendarConnected);
  const setCalendarConnected = useStore(s => s.setCalendarConnected);
  const notificationsEnabled = useStore(s => s.notificationsEnabled);
  const setNotificationsEnabled = useStore(s => s.setNotificationsEnabled);
  const alarmNotificationsEnabled = useStore(s => s.alarmNotificationsEnabled);
  const setAlarmNotificationsEnabled = useStore(s => s.setAlarmNotificationsEnabled);
  const soundsEnabled = useStore(s => s.soundsEnabled);
  const setSoundsEnabled = useStore(s => s.setSoundsEnabled);

  const [isConnectingCalendar, setIsConnectingCalendar] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [micState, setMicState] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('prompt');

  // Monitor mic live permission
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as any })
        .then((permissionStatus) => {
          setMicState(permissionStatus.state as any);
          permissionStatus.onchange = () => {
            setMicState(permissionStatus.state as any);
          };
        })
        .catch(() => {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMicState('unsupported');
          }
        });
    } else if (typeof navigator !== 'undefined' && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
      setMicState('unsupported');
    }
  }, []);

  const [laptopWidth, setLaptopWidth] = useState(480);
  const [mobileWidth, setMobileWidth] = useState(150);

  const laptopElRef = useRef<HTMLDivElement | null>(null);
  const mobileElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let laptopObserver: ResizeObserver | null = null;
    let mobileObserver: ResizeObserver | null = null;

    if (page === 0) {
      if (laptopElRef.current) {
        laptopObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            setLaptopWidth(entry.contentRect.width);
          }
        });
        laptopObserver.observe(laptopElRef.current);
      }

      if (mobileElRef.current) {
        mobileObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            setMobileWidth(entry.contentRect.width);
          }
        });
        mobileObserver.observe(mobileElRef.current);
      }
    }

    return () => {
      if (laptopObserver) laptopObserver.disconnect();
      if (mobileObserver) mobileObserver.disconnect();
    };
  }, [page]);

  // Play a premium sci-fi/alert synthesizer beep for gesture activation
  const playIntroSound = () => {
    setIsPlayingSound(true);
    setTimeout(() => setIsPlayingSound(false), 500);
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Simple double-beep synth tone
      const playBeep = (freq: number, delay: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
        
        gainNode.gain.setValueAtTime(0, ctx.currentTime + delay);
        gainNode.gain.linearRampToValueAtTime(0.15, ctx.currentTime + delay + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + duration);
      };

      playBeep(587.33, 0, 0.2); // D5 note
      playBeep(880.00, 0.12, 0.35); // A5 note
    } catch (e) {
      console.warn("Audio Context blocked or failed:", e);
    }
  };

  const handleNextPage = () => {
    if (page < 5) {
      setDirection(1);
      setPage(page + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevPage = () => {
    if (page > 0) {
      setDirection(-1);
      setPage(page - 1);
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  const handleComplete = () => {
    const isReplay = window.location.search.includes('replay=true');
    if (isReplay) {
      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/app');
      }
    } else {
      completeOnboarding();
      navigate('/app');
    }
  };

  // Setup Step Actions
  const handleEnableAlerts = async () => {
    if (!('Notification' in window)) {
      alert("Notifications are not supported in this browser.");
      return;
    }
    
    const currentPerm = Notification.permission;
    if (currentPerm === 'denied') {
      alert("Notifications are blocked. Please unblock them in your browser settings (click the Lock icon next to the URL, set Notifications to 'Allow', and refresh).");
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      const isGranted = perm === 'granted';
      setNotificationsEnabled(isGranted);
      setAlarmNotificationsEnabled(isGranted);
      
      if (isGranted) {
        playIntroSound();
      }
    } catch (err) {
      console.error("Failed to request notification permission:", err);
    }
  };

  const handleRequestMicrophone = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        setMicState('granted');
        playIntroSound();
      } else {
        setMicState('unsupported');
      }
    } catch (e) {
      console.warn("Microphone permission denied:", e);
      setMicState('denied');
    }
  };

  const handleConnectCalendar = async () => {
    setIsConnectingCalendar(true);
    try {
      await googleSignIn();
      setCalendarConnected(true);
    } catch (e: any) {
      if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') {
        console.error(e);
      }
    } finally {
      setIsConnectingCalendar(false);
    }
  };

  const handleToggleSoundPreference = () => {
    const newVal = !soundsEnabled;
    setSoundsEnabled(newVal);
    if (newVal) {
      playIntroSound();
    }
  };

  // Keyboard navigation for carousel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        handleNextPage();
      } else if (e.key === 'ArrowLeft') {
        handlePrevPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [page]);

  // Sliding animation variants
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? '100vw' : '-100vw',
      opacity: 0,
      filter: 'blur(8px)'
    }),
    center: {
      x: 0,
      opacity: 1,
      filter: 'blur(0px)',
      transition: {
        x: { type: 'spring' as const, stiffness: 320, damping: 32 },
        opacity: { duration: 0.35 },
        filter: { duration: 0.3 }
      }
    },
    exit: (dir: number) => ({
      x: dir < 0 ? '100vw' : '-100vw',
      opacity: 0,
      filter: 'blur(8px)',
      transition: {
        x: { type: 'spring' as const, stiffness: 320, damping: 32 },
        opacity: { duration: 0.25 }
      }
    })
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col justify-between relative overflow-hidden select-none font-sans">
      {/* Background elegant overlay / film grain effect */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(239,68,68,0.03),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.08] mix-blend-overlay pointer-events-none" />

      {/* Top Header */}
      <header className="z-20 flex justify-between items-center px-6 pt-8 max-w-lg mx-auto w-full">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
          <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/40">CLUTCH // OS</span>
        </div>
        {page < 5 && (
          <button 
            onClick={handleSkip}
            className="text-xs font-semibold text-white/40 hover:text-white transition-colors"
          >
            Skip
          </button>
        )}
      </header>

      {/* Main Content Carousel */}
      <div className={`flex-1 flex items-center justify-center relative w-full overflow-hidden mx-auto px-6 transition-all duration-300 ${page === 0 ? 'max-w-4xl' : 'max-w-md'}`}>
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={page}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="w-full flex flex-col items-center py-4"
          >
            {/* PAGE 1 — Clutch doesn't just remind you */}
            {page === 0 && (
              <div className="text-center flex flex-col items-center w-full">
                {/* Visual live side-by-side previews */}
                <div className="flex items-end justify-center gap-4 sm:gap-8 mb-8 w-full max-w-4xl mx-auto relative px-2">
                  <div className="absolute inset-0 bg-gradient-to-t from-white/[0.01] to-transparent rounded-3xl blur-3xl -z-10 pointer-events-none" />
                  
                  {/* LAPTOP / DESKTOP FRAME */}
                  <motion.div
                    initial={{ opacity: 0, y: 15, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    className="flex-1 min-w-0 max-w-[180px] xs:max-w-[220px] sm:max-w-[320px] md:max-w-[440px] lg:max-w-[480px] flex flex-col gap-1.5 text-left"
                  >
                    <div className="flex items-center justify-between px-1.5 select-none">
                      <span className="flex items-center gap-1 text-[8px] xs:text-[9px] font-mono font-medium text-white/40 tracking-wider">
                        <Laptop className="w-2.5 h-2.5 xs:w-3 h-3 text-white/50" />
                        DESKTOP LAYOUT
                      </span>
                      <span className="text-[7px] xs:text-[8px] font-mono text-white/20 hidden xs:inline">100% LIVE</span>
                    </div>
                    
                    <div className="bg-[#141414] border border-[#2A2A2A] rounded-lg xs:rounded-xl overflow-hidden shadow-[0_12px_24px_rgba(0,0,0,0.6)] w-full">
                      {/* Top Bar / Title bar */}
                      <div className="bg-[#0a0a0a] border-b border-[#2A2A2A]/50 h-5 xs:h-7 flex items-center px-2 xs:px-3 justify-between select-none">
                        <div className="flex gap-0.5 xs:gap-1">
                          <div className="w-1 h-1 xs:w-1.5 h-1.5 rounded-full bg-white/15" />
                          <div className="w-1 h-1 xs:w-1.5 h-1.5 rounded-full bg-white/15" />
                          <div className="w-1 h-1 xs:w-1.5 h-1.5 rounded-full bg-white/15" />
                        </div>
                        <div className="bg-black border border-white/5 rounded px-2 xs:px-4 py-0 w-[80px] xs:w-[140px] text-[6px] xs:text-[8px] font-mono text-white/30 tracking-tight text-center truncate select-none">
                          clutch.app/today
                        </div>
                        <div className="w-4 xs:w-6" />
                      </div>
                      
                      {/* Viewport for scaling */}
                      <div 
                        style={{ height: `${Math.round(laptopWidth * 0.6)}px` }} 
                        className="w-full relative bg-black overflow-hidden transition-all duration-150"
                      >
                        <div ref={laptopElRef} className="absolute inset-0 w-full h-full">
                          <iframe
                            name="onboarding-preview-iframe"
                            src={window.location.origin + '/app?bypassOnboarding=true'}
                            style={{
                              width: '1024px',
                              height: '614px',
                              transform: `scale(${laptopWidth / 1024})`,
                              transformOrigin: 'top left',
                            }}
                            className="border-none pointer-events-none absolute top-0 left-0"
                            referrerPolicy="no-referrer"
                            title="Clutch Desktop Live Preview"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>

                  {/* MOBILE / SMARTPHONE FRAME */}
                  <motion.div
                    initial={{ opacity: 0, y: 15, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.5, ease: 'easeOut', delay: 0.12 }}
                    className="w-[90px] xs:w-[110px] sm:w-[130px] md:w-[140px] lg:w-[160px] flex flex-col gap-1.5 text-left shrink-0"
                  >
                    <div className="flex items-center justify-between px-1.5 select-none">
                      <span className="flex items-center gap-1 text-[8px] xs:text-[9px] font-mono font-medium text-white/40 tracking-wider">
                        <Smartphone className="w-2.5 h-2.5 xs:w-3 h-3 text-white/50" />
                        MOBILE
                      </span>
                    </div>

                    <div className="relative bg-[#141414] border border-[#2A2A2A] rounded-[16px] xs:rounded-[24px] overflow-hidden shadow-[0_12px_24px_rgba(0,0,0,0.6)] w-full flex flex-col">
                      {/* Notch / Camera */}
                      <div className="absolute top-1 left-1/2 -translate-x-1/2 w-8 xs:w-12 h-2 xs:h-3.5 bg-black rounded-full z-50 flex items-center justify-center">
                        <div className="w-0.5 xs:w-1 h-0.5 xs:h-1 rounded-full bg-zinc-800" />
                      </div>
                      
                      {/* Status Bar */}
                      <div className="bg-black h-4 xs:h-6 flex items-end justify-between px-2 xs:px-3 pb-0.5 text-[5px] xs:text-[7px] font-bold font-mono text-white/40 select-none z-40">
                        <span>12:00</span>
                        <span>LTE</span>
                      </div>

                      {/* Viewport with Scaling */}
                      <div 
                        style={{ height: `${Math.round(mobileWidth * 1.77)}px` }} 
                        className="w-full relative bg-black overflow-hidden transition-all duration-150"
                      >
                        <div ref={mobileElRef} className="absolute inset-0 w-full h-full">
                          <iframe
                            name="onboarding-preview-iframe"
                            src={window.location.origin + '/app?bypassOnboarding=true'}
                            style={{
                              width: '360px',
                              height: '640px',
                              transform: `scale(${mobileWidth / 360})`,
                              transformOrigin: 'top left',
                            }}
                            className="border-none pointer-events-none absolute top-0 left-0"
                            referrerPolicy="no-referrer"
                            title="Clutch Mobile Live Preview"
                          />
                        </div>
                      </div>

                      {/* Home Bar */}
                      <div className="bg-black h-1.5 xs:h-2 flex items-center justify-center z-40 select-none">
                        <div className="w-6 xs:w-10 h-0.5 bg-white/15 rounded-full" />
                      </div>
                    </div>
                  </motion.div>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight mb-4 text-white leading-tight">
                  Clutch doesn't just <br className="hidden xs:block" /> remind you.
                </h1>
                <p className="text-[15px] text-white/50 leading-relaxed max-w-[290px]">
                  It does the boring prep for every task — before it's even due.
                </p>
              </div>
            )}

            {/* PAGE 2 — Alerts you early, work already done */}
            {page === 1 && (
              <div className="text-center flex flex-col items-center w-full">
                {/* Visual items checked checklist */}
                <div className="w-full max-w-[280px] bg-[#090909]/80 border border-white/5 rounded-3xl p-5 mb-10 text-left space-y-3 shadow-lg backdrop-blur-xl relative">
                  <div className="absolute top-0 right-10 w-16 h-16 bg-white/5 rounded-full blur-xl pointer-events-none" />
                  
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkle className="w-4 h-4 text-white" />
                    <span className="text-[9px] font-mono tracking-widest uppercase text-white/30 font-bold">Autopilot Prep</span>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      { label: "Pay electric bill", meta: "Payment link prepped", delay: 0.1 },
                      { label: "Draft weekly update", meta: "Email drafted & polished", delay: 0.3 },
                      { label: "Schedule team sync", meta: "Open calendar slots found", delay: 0.5 }
                    ].map((item, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: item.delay, duration: 0.4 }}
                        className="flex items-center gap-3 p-2.5 bg-white/[0.02] border border-white/5 rounded-xl"
                      >
                        <div className="w-5 h-5 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white">
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white/80">{item.label}</p>
                          <p className="text-[10px] text-white/40 font-medium">{item.meta}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight mb-4 text-white leading-tight">
                  Alerts you early, <br className="hidden xs:block" /> work already done.
                </h1>
                <p className="text-[15px] text-white/50 leading-relaxed max-w-[310px]">
                  When Clutch pings you, the email's drafted, the bill's ready, the plan's made. You just finish.
                </p>
              </div>
            )}

            {/* PAGE 3 — It refuses to let you ignore it (Red single accent escalation theme) */}
            {page === 2 && (
              <div className="text-center flex flex-col items-center w-full">
                {/* Visual high-contrast escalation visualizer */}
                <div className="w-full max-w-[280px] bg-[#090909] border border-red-500/10 rounded-3xl p-5 mb-10 text-left relative overflow-hidden shadow-2xl">
                  {/* Subtle red pulsing ambient glow */}
                  <div className="absolute inset-0 bg-gradient-to-t from-red-500/[0.02] to-transparent animate-pulse pointer-events-none" />
                  
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-[9px] font-mono tracking-widest uppercase text-red-500 font-bold">Escalation Threat</span>
                    <ShieldAlert className="w-4 h-4 text-red-500" />
                  </div>

                  <div className="space-y-2">
                    {[
                      { level: "1 // Gentle Nudge", desc: "Silent lockscreen notification", active: true, color: "text-white/40 border-white/5 bg-white/[0.01]" },
                      { level: "2 // Active Ringing", desc: "Audio feedback & alarm trigger", active: true, color: "text-red-500/60 border-red-500/10 bg-red-500/[0.02]" },
                      { level: "3 // LOCKDOWN ALERT", desc: "Screen-shaking focus takeover", active: true, color: "text-red-500 font-extrabold border-red-500/30 bg-red-500/[0.08]" }
                    ].map((step, idx) => (
                      <div 
                        key={idx}
                        className={`p-3 rounded-xl border flex flex-col gap-0.5 transition-all ${step.color}`}
                      >
                        <p className="text-xs font-bold">{step.level}</p>
                        <p className="text-[10px] opacity-60 font-medium">{step.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight mb-4 text-white leading-tight">
                  It refuses to let <br className="hidden xs:block" /> you ignore it.
                </h1>
                <p className="text-[15px] text-white/50 leading-relaxed max-w-[290px]">
                  Snooze it and it escalates — <span className="text-red-500 font-bold">rings louder each time</span>, and pulls you back if you wander off. Only for what truly matters.
                </p>
              </div>
            )}

            {/* PAGE 4 — Coach, not cheat */}
            {page === 3 && (
              <div className="text-center flex flex-col items-center w-full">
                {/* Visual coach study guide card */}
                <div className="w-full max-w-[280px] bg-[#0c0c0c] border border-white/10 rounded-3xl p-5 mb-10 text-left relative overflow-hidden">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-white/50" />
                      <span className="text-[9px] font-mono tracking-widest text-white/40 font-bold uppercase">Study/Interview Coach</span>
                    </div>
                    <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/70 font-semibold uppercase">COACH</span>
                  </div>

                  <div className="p-3 bg-white/[0.02] border border-white/5 rounded-2xl mb-3">
                    <p className="text-[11px] font-bold text-white/90 mb-1">Interview Prep: Google APM</p>
                    <p className="text-[9px] text-white/40 leading-relaxed">
                      "I gathered the 3 latest product strategy frameworks and created a tailored mock questionnaire. Let's practice."
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] text-white/60 bg-white/5 border border-white/5 px-2.5 py-1.5 rounded-lg">
                      <span>✓ 3 Official Source Journals</span>
                      <span className="text-white/30 font-bold">→</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-white/60 bg-white/5 border border-white/5 px-2.5 py-1.5 rounded-lg">
                      <span>✓ Structured study roadmap</span>
                      <span className="text-white/30 font-bold">→</span>
                    </div>
                  </div>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight mb-4 text-white leading-tight">
                  Coach, not cheat.
                </h1>
                <p className="text-[15px] text-white/50 leading-relaxed max-w-[295px]">
                  For homework and interviews, Clutch gives you sources, a plan, and guidance — <span className="text-white font-semibold">never work to copy.</span>
                </p>
              </div>
            )}

            {/* PAGE 5 — SETUP */}
            {page === 4 && (
              <div className="text-center flex flex-col items-center w-full">
                <div className="w-full max-w-[320px] space-y-3.5 mb-8">
                  {/* Step 1: Alerts */}
                  <div className="bg-[#090909] border border-white/5 rounded-2xl p-4 flex flex-col gap-3 text-left relative overflow-hidden">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-xs font-bold text-white">Enable Alerts</h3>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded uppercase ${
                            notificationPermission === 'granted' ? 'bg-green-500/10 text-green-400' :
                            notificationPermission === 'denied' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400'
                          }`}>
                            {notificationPermission}
                          </span>
                        </div>
                        <p className="text-[10px] text-white/40 max-w-[180px] leading-snug mt-0.5">
                          So Clutch can alert you even when the tab is in the background.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleEnableAlerts}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                          notificationPermission === 'granted'
                            ? 'bg-white/10 text-white border border-white/20'
                            : 'bg-white text-black hover:bg-white/90'
                        }`}
                      >
                        {notificationPermission === 'granted' ? 'Enabled ✓' : 'Allow'}
                      </button>
                    </div>

                    {notificationPermission === 'denied' && (
                      <div className="text-[9px] text-white/50 bg-red-950/20 border border-red-500/10 rounded-xl p-2.5 leading-normal">
                        ⚠️ Alerts are blocked. To unblock: click the Lock icon in your browser's address bar next to the URL, change Notifications to "Allow", then refresh.
                      </div>
                    )}
                  </div>

                  {/* Step 2: Calendar */}
                  <div className="bg-[#090909] border border-white/5 rounded-2xl p-4 flex justify-between items-center text-left">
                    <div>
                      <h3 className="text-xs font-bold text-white">Connect Google Calendar</h3>
                      <p className="text-[10px] text-white/40 max-w-[200px] leading-snug mt-0.5">
                        Sync your real schedule so Clutch plans around your actual events — or skip and use Clutch's built-in calendar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleConnectCalendar}
                      disabled={isConnectingCalendar}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                        isCalendarConnected
                          ? 'bg-white/10 text-white border border-white/20'
                          : 'bg-white text-black hover:bg-white/90'
                      }`}
                    >
                      {isConnectingCalendar ? '...' : isCalendarConnected ? 'Synced ✓' : 'Connect'}
                    </button>
                  </div>

                  {/* Step 3: Sound */}
                  <div className="bg-[#090909] border border-white/5 rounded-2xl p-4 flex justify-between items-center text-left">
                    <div>
                      <h3 className="text-xs font-bold text-white">System Sounds</h3>
                      <p className="text-[10px] text-white/40 max-w-[180px] leading-snug mt-0.5">
                        Allow alarm rings for highly urgent task deadlines.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSoundPreference}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                        soundsEnabled
                          ? 'bg-white/10 text-white border border-white/20'
                          : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {soundsEnabled ? 'Allowed ✓' : 'Muted'}
                    </button>
                  </div>

                  {/* Step 4: Microphone */}
                  <div className="bg-[#090909] border border-white/5 rounded-2xl p-4 flex flex-col gap-3 text-left relative overflow-hidden">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-xs font-bold text-white">Voice Microphone</h3>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded uppercase ${
                            micState === 'granted' ? 'bg-green-500/10 text-green-400' :
                            micState === 'denied' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400'
                          }`}>
                            {micState}
                          </span>
                        </div>
                        <p className="text-[10px] text-white/40 max-w-[180px] leading-snug mt-0.5">
                          Hands-free voice assistant to add tasks, query your day, or plan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRequestMicrophone}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                          micState === 'granted'
                            ? 'bg-white/10 text-white border border-white/20'
                            : 'bg-white text-black hover:bg-white/90'
                        }`}
                      >
                        {micState === 'granted' ? 'Allowed ✓' : 'Allow'}
                      </button>
                    </div>

                    {micState === 'denied' && (
                      <div className="text-[9px] text-white/50 bg-red-950/20 border border-red-500/10 rounded-xl p-2.5 leading-normal">
                        ⚠️ Microphone is blocked. To unblock: click the Lock/Microphone icon in your browser's address bar next to the URL, change Microphone to "Allow", then refresh.
                      </div>
                    )}
                  </div>
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight mb-2 text-white leading-tight">
                  Initialize settings.
                </h1>
                <p className="text-[13px] text-white/40 leading-relaxed max-w-[280px]">
                  Configure your system preferences. All selections are fully customizable inside the system settings panel.
                </p>
              </div>
            )}

            {/* PAGE 6 — You're all set */}
            {page === 5 && (
              <div className="text-center flex flex-col items-center w-full">
                {/* Visual clean final card */}
                <div className="w-[180px] h-[180px] bg-gradient-to-br from-[#0e0e0e] to-black border border-white/10 rounded-full flex items-center justify-center mb-10 relative shadow-2xl">
                  {/* Expanding pulse wave */}
                  <motion.div
                    animate={{ scale: [1, 1.3], opacity: [0.3, 0] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full border border-white/20"
                  />
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                    <Check className="w-8 h-8 text-white" strokeWidth={2.5} />
                  </div>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight mb-4 text-white leading-tight">
                  You're all set.
                </h1>
                <p className="text-[15px] text-white/50 leading-relaxed max-w-[290px] mb-4">
                  Welcome to the elite productivity workflow. Clutch is standing by to prepare your queue.
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer controls: indicator dots + button layout */}
      <footer className="z-20 w-full max-w-sm mx-auto px-6 pb-12 flex flex-col items-center gap-6">
        {/* Progress Dots */}
        <div className="flex gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setDirection(i > page ? 1 : -1);
                setPage(i);
              }}
              className="p-1"
            >
              <motion.div
                animate={{
                  scale: i === page ? 1.25 : 1,
                  backgroundColor: i === page ? '#FAFAFA' : 'rgba(255, 255, 255, 0.15)'
                }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                className="w-2 h-2 rounded-full cursor-pointer"
              />
            </button>
          ))}
        </div>

        {/* Buttons wrapper */}
        <div className="flex gap-3 w-full">
          {page > 0 && (
            <button
              onClick={handlePrevPage}
              className="px-5 py-4 bg-[#0a0a0a] border border-white/10 text-white/80 hover:text-white rounded-2xl font-bold text-sm transition-all flex items-center justify-center hover:bg-white/[0.02]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={handleNextPage}
            className="flex-1 px-8 py-4 bg-white text-black hover:bg-white/90 rounded-2xl font-extrabold text-sm transition-all flex items-center justify-center gap-2 active:scale-[0.99] shadow-lg shadow-white/5"
          >
            <span>{page === 5 ? 'Start using Clutch' : 'Continue'}</span>
            {page < 5 && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </footer>
    </div>
  );
}
