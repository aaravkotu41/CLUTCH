import { motion } from 'motion/react';

interface GoalProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
}

export function GoalProgressRing({ percentage, size = 44, strokeWidth = 3 }: GoalProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  
  // Ensure the percentage is clamped between 0 and 100
  const clampedPercentage = Math.min(100, Math.max(0, percentage));

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="absolute -rotate-90 transform" width={size} height={size}>
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255, 255, 255, 0.05)"
          strokeWidth={strokeWidth}
        />
        {/* Animated Progress Ring */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="white"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - (clampedPercentage / 100) * circumference }}
          transition={{
            type: "spring",
            stiffness: 85,
            damping: 15,
            mass: 0.8,
            restDelta: 0.01,
          }}
          strokeLinecap="round"
          className="drop-shadow-[0_0_4px_rgba(255,255,255,0.4)]"
        />
      </svg>
      {/* Inner Percentage Text */}
      <span className="text-[10px] font-mono font-extrabold text-white z-10 select-none">
        {clampedPercentage}%
      </span>
    </div>
  );
}
