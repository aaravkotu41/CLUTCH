import { motion } from 'motion/react';
export default function UpcomingView() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 pt-12 pb-24 max-w-4xl mx-auto w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Upcoming</h1>
      <div className="bg-[--color-card] border border-[--color-border] rounded-2xl p-8 text-center text-[--color-muted]">
         <p>Upcoming tasks grouped by date...</p>
      </div>
    </motion.div>
  );
}
