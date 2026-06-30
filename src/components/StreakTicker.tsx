import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame } from 'lucide-react';

export function StreakTicker({ value }: { value: number }) {
  const [prev, setPrev] = useState(value);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (value > prev) setDirection(1);
    else if (value < prev) setDirection(-1);
    setPrev(value);
  }, [value, prev]);

  return (
    <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
      <Flame className="w-3.5 h-3.5 text-white shrink-0" />
      <div className="relative h-[20px] overflow-hidden flex justify-center w-4">
        <AnimatePresence mode="popLayout" custom={direction}>
          <motion.span
            key={value}
            initial={{ y: direction * 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: direction * -20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="absolute font-mono font-bold text-sm text-white"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-[--color-muted]">Streak</span>
    </div>
  );
}
