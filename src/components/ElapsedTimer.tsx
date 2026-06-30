import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

export function ElapsedTimer({ startedAt }: { startedAt?: number }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = startedAt || Date.now();
    setElapsed(Math.floor((Date.now() - start) / 1000));
    
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const hrs = Math.floor(elapsed / 3600);
  const mins = Math.floor((elapsed % 3600) / 60);
  const secs = elapsed % 60;
  const timeStr = hrs > 0 
    ? `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    : `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="flex items-center gap-2 text-white font-mono font-medium bg-white/10 border border-white/10 px-3 py-1.5 rounded-full w-fit">
      <Clock className="w-4 h-4 animate-pulse" />
      {timeStr}
    </div>
  );
}
