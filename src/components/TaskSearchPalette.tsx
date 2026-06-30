import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, Tag } from 'lucide-react';
import { useStore } from '../store';
import { cn } from '../lib/utils';
import type { Task } from '../types';

export function TaskSearchPalette() {
  const isOpen = useStore(s => s.isSearchOpen);
  const setOpen = useStore(s => s.setSearchOpen);
  const tasks = useStore(s => s.tasks);
  const navigate = useNavigate();
  
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setOpen(false);
      }
      // Quick open on Cmd/Ctrl + K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const filteredTasks = tasks.filter(t => {
    if (!query.trim()) return false;
    const q = query.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || (t.tags && t.tags.some(tag => tag.toLowerCase().includes(q)));
  }).slice(0, 10);

  const handleSelect = (taskId: string) => {
    setOpen(false);
    navigate(`/app/task/${taskId}`);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[20vh] px-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', damping: 25, stiffness: 400 }}
            className="w-full max-w-xl bg-[#1A1A1A] border border-[--color-border] shadow-2xl rounded-2xl overflow-hidden relative z-10 flex flex-col"
          >
            <div className="flex items-center px-4 py-3 border-b border-[--color-border]">
              <Search className="w-5 h-5 text-[--color-muted] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks by title or tag..."
                className="flex-1 bg-transparent border-none text-white focus:outline-none focus:ring-0 px-3 text-lg placeholder:text-[--color-muted]"
              />
              <button 
                onClick={() => setOpen(false)}
                className="p-1 rounded-md text-[--color-muted] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="max-h-[60vh] overflow-y-auto">
              {query.trim() && filteredTasks.length === 0 ? (
                <div className="py-12 text-center text-[--color-muted]">
                  No tasks found matching "{query}"
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {filteredTasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() => handleSelect(task.id)}
                      className="w-full text-left px-3 py-3 rounded-xl hover:bg-white/5 transition-colors flex items-start gap-3 group"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-white/90 group-hover:text-white truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-[--color-muted] flex items-center gap-2 mt-1">
                          <span className="capitalize">{task.category}</span>
                          {task.status === 'DONE' && <span className="text-white/60">• Done</span>}
                          {task.status !== 'DONE' && <span className="text-white/60">• {task.status.replace('_', ' ')}</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {!query.trim() && (
                <div className="py-6 px-4 text-center text-[--color-muted] text-sm">
                  Start typing to search tasks...
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
