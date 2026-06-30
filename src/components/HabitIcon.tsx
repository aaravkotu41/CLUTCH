import { 
  Target, Droplet, Dumbbell, Code, BookOpen, Compass, Apple, Footprints, Clock, Lightbulb, Flame 
} from 'lucide-react';

interface HabitIconProps {
  icon: string;
  className?: string;
}

export function HabitIcon({ icon, className = "w-5 h-5 text-white" }: HabitIconProps) {
  // Normalize icon indicator, support emoji as well as lowercase strings
  const key = icon ? icon.trim() : '';

  switch (key) {
    case '🎯':
    case 'target':
      return <Target className={className} />;
    case '💧':
    case 'hydration':
      return <Droplet className={className} />;
    case '🏋️':
    case 'fitness':
      return <Dumbbell className={className} />;
    case '💻':
    case 'coding':
      return <Code className={className} />;
    case '📚':
    case 'reading':
      return <BookOpen className={className} />;
    case '🧘':
    case 'mindfulness':
      return <Compass className={className} />;
    case '🍎':
    case 'nutrition':
      return <Apple className={className} />;
    case '🚶':
    case 'walking':
      return <Footprints className={className} />;
    case '⏰':
    case 'sleep':
      return <Clock className={className} />;
    case '💡':
    case 'idea':
      return <Lightbulb className={className} />;
    default:
      return <Flame className={className} />;
  }
}
