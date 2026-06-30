import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { googleSignIn, logout } from '../lib/auth';
import { LogOut, CalendarPlus, Bell, Moon, Volume2, Shield, Info, Download, Smartphone, Check, Clock, Sparkles, AlertTriangle, Mic, Battery } from 'lucide-react';
import { requestNotificationPermission } from '../lib/notifications';
import { Toggle } from '../components/Toggle';

export default function SettingsView() {
  const navigate = useNavigate();
  const resetOnboarding = useStore(s => s.resetOnboarding);
  const isConnected = useStore(s => s.isCalendarConnected);
  const notificationsEnabled = useStore(s => s.notificationsEnabled);
  const setNotificationsEnabled = useStore(s => s.setNotificationsEnabled);
  const alarmNotificationsEnabled = useStore(s => s.alarmNotificationsEnabled);
  const setAlarmNotificationsEnabled = useStore(s => s.setAlarmNotificationsEnabled);
  
  // Preferences & Defaults from store
  const soundsEnabled = useStore(s => s.soundsEnabled);
  const setSoundsEnabled = useStore(s => s.setSoundsEnabled);
  const voiceResponsesEnabled = useStore(s => s.voiceResponsesEnabled);
  const setVoiceResponsesEnabled = useStore(s => s.setVoiceResponsesEnabled);
  const darkMode = useStore(s => s.darkMode);
  const setDarkMode = useStore(s => s.setDarkMode);
  const privacyMode = useStore(s => s.privacyMode);
  const setPrivacyMode = useStore(s => s.setPrivacyMode);
  const conservativeMode = useStore(s => s.conservativeMode);
  const setConservativeMode = useStore(s => s.setConservativeMode);
  const dndMode = useStore(s => s.dndMode);
  const setDndMode = useStore(s => s.setDndMode);
  const use24HourClock = useStore(s => s.use24HourClock);
  const setUse24HourClock = useStore(s => s.setUse24HourClock);
  const defaultAlertLeadTimeMinutes = useStore(s => s.defaultAlertLeadTimeMinutes);
  const setDefaultAlertLeadTimeMinutes = useStore(s => s.setDefaultAlertLeadTimeMinutes);
  const defaultIntensity = useStore(s => s.defaultIntensity);
  const setDefaultIntensity = useStore(s => s.setDefaultIntensity);

  const [isEditingDefaultLead, setIsEditingDefaultLead] = useState(false);
  const deferredPrompt = useStore(s => s.deferredPrompt);
  const setDeferredPrompt = useStore(s => s.setDeferredPrompt);
  const [isInstalling, setIsInstalling] = useState(false);
  
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('prompt');
  const [isSecureContext, setIsSecureContext] = useState(false);
  const [swStatus, setSwStatus] = useState<string>('Checking...');
  const [notificationStatusText, setNotificationStatusText] = useState<string>('');

  useEffect(() => {
    const secure = typeof window !== 'undefined' && window.isSecureContext;
    setIsSecureContext(secure);

    let currentPerm: NotificationPermission | 'unsupported' = 'default';
    if ('Notification' in window) {
      currentPerm = Notification.permission;
      setNotificationPermission(currentPerm);
    } else {
      currentPerm = 'unsupported';
      setNotificationPermission('unsupported');
    }

    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as any })
        .then((permissionStatus) => {
          setMicPermission(permissionStatus.state as any);
          permissionStatus.onchange = () => {
            setMicPermission(permissionStatus.state as any);
          };
        })
        .catch(() => {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMicPermission('unsupported');
          }
        });
    } else if (typeof navigator !== 'undefined' && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
      setMicPermission('unsupported');
    }

    console.log(`[SettingsView Mount] Permission: ${currentPerm}, Secure Context: ${secure}`);

    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(reg => {
          const isRegistered = !!reg;
          setSwStatus(isRegistered ? 'Registered' : 'Not Registered');
          console.log(`[SettingsView Mount] Service Worker Status: ${isRegistered ? 'Registered' : 'Not Registered'} (Scope: ${reg?.scope || 'none'})`);
        }).catch(err => {
          setSwStatus('Error');
          console.error('[SettingsView Mount] Service Worker Check Error:', err);
        });
      } else {
        setSwStatus('Unsupported');
        console.log('[SettingsView Mount] Service Worker not supported in this browser.');
      }
    } catch (e) {
      setSwStatus('Blocked');
      console.warn('[SettingsView Mount] Service Worker is blocked or inaccessible:', e);
    }
  }, []);

  const sendTestNotification = () => {
    import('../lib/notifications').then(({ sendLocalNotification }) => {
      sendLocalNotification('Test Notification from Clutch', {
        body: 'Notifications are fully operational! Click this to focus Clutch.',
        icon: '/icon-192.jpg',
        badge: '/icon-192.jpg',
        requireInteraction: true,
        tag: 'settings-test-notification',
        data: { taskId: 'demo-1' }
      });
    });

    const originalTitle = document.title;
    document.title = 'TEST ALERT';
    setTimeout(() => { document.title = originalTitle; }, 2000);

    setNotificationStatusText('✓ Test notification fired');
    setTimeout(() => setNotificationStatusText(''), 4000);
  };

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationStatusText('Notification API not supported in this browser.');
      return;
    }

    const currentPerm = Notification.permission;
    console.log(`[Settings Action] Enable notifications clicked. Current state: ${currentPerm}, Secure context: ${window.isSecureContext}`);

    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        console.log('[Settings Action] Service Worker registered:', !!reg, reg?.scope);
      }
    } catch (e) {
      console.warn('Service Worker check blocked in handleEnableNotifications:', e);
    }

    if (currentPerm === 'granted') {
      setNotificationStatusText('Firing test notification...');
      sendTestNotification();
    } else if (currentPerm === 'default') {
      setNotificationStatusText('Requesting permission...');
      try {
        const granted = await requestNotificationPermission();
        const afterPerm = Notification.permission;
        setNotificationPermission(afterPerm);
        setNotificationsEnabled(granted);
        setAlarmNotificationsEnabled(granted);
        
        try {
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            setSwStatus(reg ? 'Registered' : 'Not Registered');
          }
        } catch (e) {
          console.warn('Service Worker check blocked during permission request:', e);
        }

        if (granted) {
          setNotificationStatusText('Permission granted! Firing test...');
          sendTestNotification();
        } else {
          setNotificationStatusText('Notifications not enabled yet — tap to try again.');
        }
      } catch (err) {
        console.error('[Settings Action] Error requesting permission:', err);
        setNotificationStatusText('Error requesting permission.');
      }
    } else if (currentPerm === 'denied') {
      setNotificationStatusText('Blocked by browser. Follow instructions below.');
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
  
  const handleDisconnect = async () => {
    try {
      await logout();
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleNotifications = async () => {
    if (!notificationsEnabled) {
      const granted = await requestNotificationPermission();
      setNotificationsEnabled(granted);
    } else {
      setNotificationsEnabled(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 pt-12 pb-24 max-w-4xl mx-auto w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Settings</h1>
      
      <div className="space-y-4 mb-8">
        <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2">Integrations</h2>
        
        {isConnected ? (
          <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex flex-col gap-4">
             <div className="flex justify-between items-center">
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                   <CalendarPlus className="w-5 h-5 text-white" />
                 </div>
                 <div>
                   <h3 className="font-semibold">Google Calendar</h3>
                   <p className="text-xs text-white font-medium">Connected</p>
                 </div>
               </div>
               <button onClick={handleDisconnect} className="p-2 bg-white/5 rounded-full hover:bg-white/10 text-[--color-muted]">
                 <LogOut className="w-4 h-4" />
               </button>
             </div>
          </div>
        ) : (
          <button 
             onClick={handleConnect}
             className="w-full bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex items-center gap-4 hover:border-white/20 transition-colors"
          >
             <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center">
               <CalendarPlus className="w-5 h-5 text-white/80" />
             </div>
             <div className="text-left flex-1">
               <h3 className="font-semibold">Connect Google Calendar</h3>
               <p className="text-xs text-[--color-muted]">Sync tasks to your real schedule</p>
             </div>
          </button>
        )}
      </div>

      <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2 mb-4">Notifications</h2>
      <div className="space-y-4 mb-8">
        
        {/* Live Permission state & Environment details */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-4 bg-black/40 border border-[#222] rounded-2xl font-mono text-[10px] text-white/80">
          <div className="flex flex-col gap-0.5">
            <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Secure Context (HTTPS)</span>
            <span className={isSecureContext ? 'text-white font-bold' : 'text-white/50 font-bold'}>
              {isSecureContext ? 'YES' : 'NO'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Service Worker</span>
            <span className={swStatus === 'Registered' ? 'text-white font-bold' : 'text-white/50 font-bold'}>
              {swStatus}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Notification permission</span>
            <span className={
              notificationPermission === 'granted' 
                ? 'text-white font-extrabold uppercase' 
                : notificationPermission === 'denied' 
                ? 'text-white/60 font-extrabold uppercase' 
                : 'text-white/80 font-extrabold uppercase'
            }>
              {notificationPermission}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[--color-muted] uppercase tracking-wider text-[8px]">Microphone permission</span>
            <span className={
              micPermission === 'granted' 
                ? 'text-white font-extrabold uppercase' 
                : micPermission === 'denied' 
                ? 'text-white/60 font-extrabold uppercase' 
                : 'text-white/80 font-extrabold uppercase'
            }>
              {micPermission}
            </span>
          </div>
        </div>

        {/* Unblock explainer for denied state */}
        {notificationPermission === 'denied' && (
          <div className="bg-[#141414] border border-[#2A2A2A] rounded-2xl p-4 text-xs text-[--color-muted] leading-relaxed space-y-2">
            <div className="font-bold flex items-center gap-1.5 text-white uppercase tracking-wider text-[10px]">
              <AlertTriangle className="w-4 h-4" />
              Action Required: Notifications are Blocked
            </div>
            <p>
              Notifications are blocked. To enable: click the Lock icon in your browser's address bar → Site settings → Notifications → Allow, then reload.
            </p>
          </div>
        )}

        {notificationStatusText && (
          <div className="text-xs bg-white/5 border border-white/10 rounded-2xl p-3 text-center text-white/90">
            {notificationStatusText}
          </div>
        )}

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
               <Bell className="w-5 h-5 text-white" />
             </div>
             <div>
               <h3 className="font-semibold">Clutch Ready Alerts</h3>
               <p className="text-xs text-[--color-muted]">Alerts when Clutch is ready</p>
             </div>
           </div>
           
           <Toggle 
             checked={notificationsEnabled}
             onChange={async (val) => {
               setNotificationsEnabled(val);
               if (val) {
                 await requestNotificationPermission();
                 setNotificationPermission(Notification.permission);
               }
             }}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
               <Bell className="w-5 h-5 text-white" />
             </div>
             <div>
               <h3 className="font-semibold">Alarm Notifications</h3>
               <p className="text-xs text-[--color-muted]">Alerts for task deadlines</p>
             </div>
           </div>
           
           <Toggle 
             checked={alarmNotificationsEnabled}
             onChange={async (val) => {
               setAlarmNotificationsEnabled(val);
               if (val) {
                 await requestNotificationPermission();
                 setNotificationPermission(Notification.permission);
               }
             }}
           />
        </div>

        <button 
          onClick={handleEnableNotifications}
          className="w-full bg-white hover:bg-white/90 text-black font-bold rounded-2xl p-4 text-center font-semibold transition-all duration-200 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2 text-sm"
        >
          {notificationPermission === 'granted' ? 'Send Test Notification' : 'Enable Notifications'}
        </button>
      </div>

      <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2 mb-4">Preferences</h2>
      <div className="space-y-4 mb-8">
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Volume2 className="w-4 h-4 text-white/80" />
             </div>
             <span className="font-medium">Sound Effects</span>
           </div>
           <Toggle 
             checked={soundsEnabled}
             onChange={setSoundsEnabled}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Mic className="w-4 h-4 text-white/80" />
             </div>
             <span className="font-medium">Voice Responses (TTS)</span>
           </div>
           <Toggle 
             checked={voiceResponsesEnabled}
             onChange={setVoiceResponsesEnabled}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex flex-col gap-4">
           <div className="flex justify-between items-center">
             <div className="flex items-center gap-3">
               <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
                 <Mic className="w-4 h-4 text-white/80" />
               </div>
               <div>
                 <span className="font-medium block">Voice Assistant Microphone</span>
                 <p className="text-xs text-[--color-muted]">For hands-free vocal commands</p>
               </div>
             </div>
             
             <button
               onClick={async () => {
                 try {
                   if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                     const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                     stream.getTracks().forEach(track => track.stop());
                     setMicPermission('granted');
                   } else {
                     setMicPermission('unsupported');
                   }
                 } catch (e) {
                   console.warn("Microphone access request denied or failed:", e);
                   setMicPermission('denied');
                 }
               }}
               className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                 micPermission === 'granted'
                   ? 'bg-white/10 text-white border border-white/20'
                   : 'bg-white text-black hover:bg-white/90'
               }`}
             >
               {micPermission === 'granted' ? 'Allowed ✓' : 'Allow'}
             </button>
           </div>

           {micPermission === 'denied' && (
             <div className="text-xs text-[--color-muted] border-t border-white/5 pt-2 flex gap-2 items-start">
               <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
               <p>
                 Microphone access is blocked. Click the Lock/Microphone icon in your browser address bar and choose "Allow" to enable voice features.
               </p>
             </div>
           )}
         </div>
        
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Moon className="w-4 h-4 text-white/80" />
             </div>
             <span className="font-medium">Dark Theme</span>
           </div>
           <Toggle 
             checked={darkMode}
             onChange={setDarkMode}
           />
        </div>
        
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Shield className="w-4 h-4 text-white/80" />
             </div>
             <span className="font-medium">Privacy Mode</span>
           </div>
           <Toggle 
             checked={privacyMode}
             onChange={setPrivacyMode}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Battery className="w-4 h-4 text-white/80" />
             </div>
             <div>
               <span className="font-medium block">Clutch AI: High Conservativity</span>
               <span className="text-xs text-[--color-muted]">Conserve AI credits using batch generation</span>
             </div>
           </div>
           <Toggle 
             checked={conservativeMode}
             onChange={setConservativeMode}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Bell className="w-4 h-4 text-white/80" />
             </div>
             <div>
               <span className="font-medium block">Do Not Disturb</span>
               <span className="text-xs text-[--color-muted]">Silence all alarms and notifications</span>
             </div>
           </div>
           <Toggle 
             checked={dndMode}
             onChange={setDndMode}
           />
        </div>

        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
               <Clock className="w-4 h-4 text-white/80" />
             </div>
             <div>
               <span className="font-medium block">24-Hour Clock</span>
               <span className="text-xs text-[--color-muted]">Toggle between 12h and 24h format</span>
             </div>
           </div>
            <Toggle 
              checked={use24HourClock}
              onChange={setUse24HourClock}
            />
        </div>
      </div>
      
      <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2 mb-4">Task Defaults</h2>
      <div className="space-y-4">
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center hover:border-white/20 transition-colors">
           <span>Default Alert Lead Time</span>
           <div className="flex items-center gap-3">
             <button 
               onClick={() => setDefaultAlertLeadTimeMinutes(Math.max(0, defaultAlertLeadTimeMinutes - 15))}
               className="text-white/40 hover:text-white p-2"
             >
               —
             </button>
             
             {isEditingDefaultLead ? (
               <div className="flex items-center gap-1 bg-white/5 border border-white/20 rounded-xl px-2 py-1 w-20">
                 <input
                   type="number"
                   autoFocus
                   className="bg-transparent text-white font-bold w-full text-center outline-none text-sm font-mono [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                   value={defaultAlertLeadTimeMinutes || ''}
                   onChange={(e) => {
                     const val = parseInt(e.target.value);
                     setDefaultAlertLeadTimeMinutes(isNaN(val) ? 0 : val);
                   }}
                   onBlur={() => setIsEditingDefaultLead(false)}
                   onKeyDown={(e) => {
                     if (e.key === 'Enter') setIsEditingDefaultLead(false);
                   }}
                 />
                 <span className="text-white/40 text-xs font-mono">m</span>
               </div>
             ) : (
               <span 
                 onClick={() => setIsEditingDefaultLead(true)}
                 className="font-bold text-[--color-muted] cursor-pointer hover:text-white hover:underline decoration-dotted transition-all text-sm"
                 title="Click to type custom minutes"
               >
                 {defaultAlertLeadTimeMinutes}m
               </span>
             )}

             <button 
               onClick={() => setDefaultAlertLeadTimeMinutes(defaultAlertLeadTimeMinutes + 15)}
               className="text-white/40 hover:text-white p-2 text-xl leading-none"
             >
               +
             </button>
           </div>
        </div>
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center hover:border-white/20 transition-colors">
           <span>Default Intensity</span>
           <div className="flex gap-1.5 bg-black/40 p-1 border border-white/10 rounded-xl">
             {(['GENTLE', 'AGGRESSIVE'] as const).map((intensity) => (
               <button
                 key={intensity}
                 onClick={() => setDefaultIntensity(intensity)}
                 className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all uppercase tracking-wider ${
                   defaultIntensity === intensity 
                     ? 'bg-white text-black font-extrabold scale-105 shadow-md' 
                     : 'text-white/40 hover:text-white/80'
                 }`}
               >
                 {intensity}
               </button>
             ))}
           </div>
        </div>
      </div>

      {/* PWA & Desktop App Section */}
      <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2 mt-8 mb-4">PWA & Desktop App</h2>
      
      {window.matchMedia('(display-mode: standalone)').matches ? (
        <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex justify-between items-center hover:border-white/20 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white/10 border border-white/20 rounded-full flex items-center justify-center">
              <Check className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-medium block text-sm">PWA Installed</span>
              <span className="text-xs text-[--color-muted]">Running as standalone desktop / home screen app</span>
            </div>
          </div>
          <span className="px-3 py-1 bg-white/10 border border-white/20 text-white rounded-xl text-[10px] font-mono font-bold uppercase tracking-wider">
            Active
          </span>
        </div>
      ) : deferredPrompt ? (
        <div className="bg-[--color-card] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between hover:border-white/20 transition-all">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white/10 border border-white/20 rounded-full flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-medium block text-sm text-white">Install Clutch App</span>
              <span className="text-xs text-[--color-muted]">Add to your home screen or desktop for full closed-tab alerts</span>
            </div>
          </div>
          <button
            onClick={async () => {
              if (!deferredPrompt) return;
              setIsInstalling(true);
              deferredPrompt.prompt();
              const { outcome } = await deferredPrompt.userChoice;
              console.log('[PWA] User choice outcome:', outcome);
              if (outcome === 'accepted') {
                setDeferredPrompt(null);
              }
              setIsInstalling(false);
            }}
            disabled={isInstalling}
            className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-white/90 text-black rounded-xl text-xs font-bold transition-all uppercase tracking-wider shrink-0 text-center"
          >
            {isInstalling ? 'Installing...' : 'Install Now'}
          </button>
        </div>
      ) : /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream ? (
        <div className="bg-[--color-card] border border-white/5 rounded-2xl p-4 flex gap-3 hover:border-white/10 transition-colors">
          <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-white/80" />
          </div>
          <div>
            <span className="font-medium block text-sm">Install on iOS Safari</span>
            <span className="text-xs text-[--color-muted] leading-relaxed block mt-1">
              Tap the <span className="text-white font-bold">Share</span> button in Safari, then select <span className="text-white font-bold">"Add to Home Screen"</span> to install Clutch.
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-[--color-card] border border-white/5 rounded-2xl p-4 flex justify-between items-center hover:border-white/10 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
              <Download className="w-4 h-4 text-white/40" />
            </div>
            <div>
              <span className="font-medium block text-sm text-white/60">Desktop / Mobile PWA</span>
              <span className="text-xs text-white/30">Already installed or managed by your browser system</span>
            </div>
          </div>
          <span className="px-3 py-1 bg-white/5 border border-white/10 text-white/40 rounded-xl text-[10px] font-mono uppercase tracking-wider">
            Ready
          </span>
        </div>
      )}

      <h2 className="text-sm font-semibold text-[--color-muted] uppercase tracking-wider pl-2 mt-8 mb-4">About</h2>
      <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-4 flex flex-col gap-4 mb-8">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
              <Info className="w-4 h-4 text-white/80" />
            </div>
            <div>
              <span className="font-medium block text-sm">Clutch Productivity</span>
              <span className="text-xs text-[--color-muted]">Standalone</span>
            </div>
          </div>
          <button
            onClick={() => navigate('/app/demo')}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 rounded-xl text-xs font-bold transition-all uppercase tracking-wider animate-fade-in"
          >
            Demo Showcase
          </button>
        </div>
      </div>

    </motion.div>
  );
}
