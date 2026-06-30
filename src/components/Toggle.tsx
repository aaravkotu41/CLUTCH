import { motion } from 'motion/react';
import { cn } from '../lib/utils';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ checked, onChange }: ToggleProps) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={cn(
        "relative w-12 h-6 rounded-full p-1 transition-colors duration-300 focus:outline-none",
        checked ? 'bg-white' : 'bg-white/10'
      )}
    >
      <motion.div
        initial={false}
        animate={{
          x: checked ? 24 : 0,
          backgroundColor: checked ? '#000000' : 'rgba(255,255,255,0.4)'
        }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className="w-4 h-4 rounded-full shadow-sm"
      />
    </button>
  );
}
