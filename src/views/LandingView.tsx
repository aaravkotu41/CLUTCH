import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Brain, Sparkles, BellRing, Smartphone, CheckCircle2 } from 'lucide-react';
import { useStore } from '../store';

export default function LandingView() {
  const navigate = useNavigate();
  const tasks = useStore(s => s.tasks);
  const hasTasks = tasks.length > 0;
  
  const ctaText = hasTasks ? "Open Clutch" : "Get Started";

  return (
    <div className="bg-black text-white w-full min-h-screen font-sans selection:bg-[--color-accent] selection:text-white overflow-x-hidden">
      
      {/* 1. HERO */}
      <section className="relative min-h-[90vh] flex flex-col justify-center items-center text-center px-4 overflow-hidden pt-20">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_center,rgba(255,255,255,0.05),transparent_50%)] pointer-events-none" />
        
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="z-10 flex flex-col items-center max-w-4xl"
        >
          <div className="mb-8 font-mono text-xs tracking-[0.3em] text-[--color-muted] uppercase">
            Clutch // Productivity Agent
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
            Clutch does the work — <br className="hidden md:block" />
            then makes sure you finish.
          </h1>
          
          <p className="text-lg md:text-xl text-[--color-muted] max-w-2xl mb-12 leading-relaxed">
            The AI productivity agent that preps your tasks ahead of time and refuses to let you ignore them.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={() => navigate('/app')}
              className="px-8 py-4 bg-white text-black rounded-full font-semibold text-lg hover:scale-105 active:scale-95 transition-transform flex items-center gap-2"
            >
              {ctaText} <ArrowRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => document.getElementById('problem')?.scrollIntoView({ behavior: 'smooth' })}
              className="px-8 py-4 text-[--color-muted] hover:text-white transition-colors text-sm font-medium"
            >
              See how it works
            </button>
          </div>
        </motion.div>
      </section>

      {/* 2. THE PROBLEM */}
      <section id="problem" className="py-32 px-4 border-t border-[--color-border] bg-gradient-to-b from-black to-[--color-card]">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={{
            hidden: { opacity: 0, y: 40 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.8 } }
          }}
          className="max-w-3xl mx-auto text-center"
        >
          <h2 className="text-3xl md:text-5xl font-bold leading-tight text-white/90">
            Other apps remind you. <br />
            You swipe them away. <br />
            <span className="text-[--color-accent]">The task is still there.</span>
          </h2>
        </motion.div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="py-32 px-4 max-w-5xl mx-auto">
        <div className="text-center mb-20">
          <h2 className="text-sm font-mono tracking-[0.2em] text-[--color-muted] uppercase mb-4">How it Works</h2>
          <h3 className="text-3xl font-bold">From intent to done.</h3>
        </div>

        <div className="grid md:grid-cols-3 gap-12">
          {[
            { step: '01', title: 'Add it', desc: 'Type, talk, or screenshot. Clutch captures the task and schedules it.' },
            { step: '02', title: 'Clutch Preps', desc: 'Before it\'s due, Gemini drafts the email, finds the link, or gathers research.' },
            { step: '03', title: 'You Finish', desc: 'Clutch alerts you. The work is ready. One tap and it\'s off your plate.' }
          ].map((item, i) => (
            <motion.div
              key={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { delay: i * 0.2, duration: 0.6 } }
              }}
              className="flex flex-col items-center text-center"
            >
              <div className="text-5xl font-mono font-bold text-white/10 mb-6">{item.step}</div>
              <h4 className="text-xl font-semibold mb-3">{item.title}</h4>
              <p className="text-[--color-muted] leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 4. FEATURES GRID */}
      <section className="py-32 px-4 max-w-6xl mx-auto border-t border-[--color-border]">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { icon: Sparkles, title: 'Smart Prep', desc: 'Does the boring part for you.' },
            { icon: Brain, title: 'Coach Mode', desc: 'Research & outlines, never plagiarism.' },
            { icon: BellRing, title: 'Escalating Alerts', desc: 'Rings louder until you finish it.' },
            { icon: CheckCircle2, title: 'Google Calendar Sync', desc: 'Fits around your actual free time.' },
            { icon: Smartphone, title: 'Multimodal Capture', desc: 'Just brain dump. We structure it.' },
            { icon: ArrowRight, title: 'Premium Design', desc: 'Minimalist, fast, distraction-free.' }
          ].map((feat, i) => (
            <motion.div
              key={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={{
                hidden: { opacity: 0, scale: 0.95 },
                visible: { opacity: 1, scale: 1, transition: { delay: i * 0.1, duration: 0.5 } }
              }}
              className="bg-[--color-card] border border-[--color-border] p-8 rounded-3xl hover:border-white/20 transition-colors"
            >
              <feat.icon className="w-8 h-8 text-white/80 mb-6" />
              <h4 className="text-lg font-bold mb-2">{feat.title}</h4>
              <p className="text-sm text-[--color-muted]">{feat.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 5. THE ESCALATION HOOK */}
      <section className="py-32 px-4 bg-gradient-to-b from-black via-[--color-card] to-black">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center gap-16">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              hidden: { opacity: 0, x: -40 },
              visible: { opacity: 1, x: 0, transition: { duration: 0.8 } }
            }}
            className="flex-1"
          >
            <h2 className="text-4xl font-bold mb-6">Built to be impossible to ignore.</h2>
            <p className="text-[--color-muted] text-lg mb-8">
              For tasks that matter, Clutch doesn't just send a notification. It calls you. It rings louder. It locks your screen. It escalates until the work is done.
            </p>
          </motion.div>
          
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              hidden: { opacity: 0, x: 40 },
              visible: { opacity: 1, x: 0, transition: { duration: 0.8, staggerChildren: 0.2 } }
            }}
            className="flex-1 w-full space-y-4"
          >
            {[
              { label: 'Gentle Nudge', color: 'bg-white/10 text-white/50 border-white/5' },
              { label: 'Preps the work', color: 'bg-white/20 text-white/70 border-white/10' },
              { label: 'Rings like a call', color: 'bg-[--color-accent]/20 text-[--color-accent] border-[--color-accent]/30' },
              { label: 'Lockdown', color: 'bg-[--color-accent] text-white border-[--color-accent]' }
            ].map((level, i) => (
              <motion.div
                key={i}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0 }
                }}
                className={`p-4 rounded-xl border font-bold text-center ${level.color}`}
              >
                {level.label}
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 6. FINAL CTA */}
      <section className="py-40 px-4 text-center">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            hidden: { opacity: 0, scale: 0.9 },
            visible: { opacity: 1, scale: 1, transition: { duration: 0.6 } }
          }}
          className="flex flex-col items-center"
        >
          <h2 className="text-4xl font-bold mb-8">Ready to clear the queue?</h2>
          <button
            onClick={() => navigate('/app')}
            className="px-10 py-5 bg-white text-black rounded-full font-bold text-xl hover:scale-105 active:scale-95 transition-transform shadow-[0_0_40px_rgba(255,255,255,0.2)] mb-8"
          >
            {ctaText}
          </button>
          <p className="text-sm font-mono text-[--color-muted]">
            Built with Gemini on Google AI Studio.
          </p>
        </motion.div>
      </section>

      {/* 7. FOOTER */}
      <footer className="py-8 text-center text-xs text-[--color-muted] border-t border-[--color-border]">
        <p>© {new Date().getFullYear()} Clutch Productivity. All rights reserved.</p>
      </footer>
    </div>
  );
}
