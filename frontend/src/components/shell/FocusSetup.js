import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Search } from 'lucide-react';
import { KIND_LABELS, useInbox } from '../../lib/inbox';
import { getAvatarUrl } from '../../utils/avatar';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MEMORY = 'clara-focus-last';

const DURATIONS = [
  { id: 30, label: '30 min' },
  { id: 60, label: '1 hour' },
  { id: 120, label: '2 hours' },
  { id: 0, label: 'Until I turn it off' },
];

// Kinds that make sense to let through; warnings and errors always do.
const KIND_HINTS = {
  approval: 'Articles waiting for your approval',
  mention: 'When someone mentions or tags you',
  reminder: 'Your own reminders',
  ticket: 'Replies on support tickets',
  task: 'Changes to your tasks',
  call: 'Missed calls',
  flow: 'Clara Flows that notify you',
  social: 'Social channels',
  system: 'Other messages from Clara',
};
const DEFAULT_KINDS = ['reminder', 'mention'];

function remembered() {
  try { return JSON.parse(localStorage.getItem(MEMORY) || 'null') || {}; } catch { return {}; }
}

function Toggle({ on, onClick, label, hint, testId }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-zinc-50 text-left" data-testid={testId}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-zinc-900">{label}</span>
        {hint && <span className="block text-[12px] text-zinc-500 truncate">{hint}</span>}
      </span>
      <span className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${on ? 'bg-violet-500' : 'bg-zinc-200'}`}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow ${on ? 'right-0.5' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/** Set up focus mode: how long, what still comes through and who can reach you. */
export default function FocusSetup() {
  const { focusSetupOpen: open, setFocusSetupOpen, setStatus, status, focus } = useInbox();
  const last = useMemo(remembered, [open]);
  const [minutes, setMinutes] = useState(60);
  const [kinds, setKinds] = useState(DEFAULT_KINDS);
  const [people, setPeople] = useState([]);
  const [members, setMembers] = useState(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const src = status === 'focus' && focus ? focus : last;
    setMinutes(last.minutes ?? 60);
    setKinds(src.allow_kinds?.length ? src.allow_kinds : (last.allow_kinds || DEFAULT_KINDS));
    setPeople(src.allow_people || last.allow_people || []);
    setQuery('');
    axios.get(`${API}/chat/members`).then(({ data }) => setMembers(Array.isArray(data) ? data : [])).catch(() => setMembers([]));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => setFocusSetupOpen(false);
  const toggleKind = (k) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const togglePerson = (id) => setPeople((ps) => (ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id]));

  const start = async () => {
    const settings = { allow_kinds: kinds, allow_people: people, focus_minutes: minutes || null };
    try { localStorage.setItem(MEMORY, JSON.stringify({ minutes, allow_kinds: kinds, allow_people: people })); } catch { /* ignore */ }
    await setStatus('focus', settings);
    close();
  };
  const stop = async () => { await setStatus('online'); close(); };

  const q = query.trim().toLowerCase();
  const list = (members || []).filter((m) => !q || (m.name || '').toLowerCase().includes(q) || (m.email || '').toLowerCase().includes(q));

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[2100] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[3px]" onClick={close} />
          <motion.div
            role="dialog"
            aria-label="Focus mode"
            initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="relative w-full max-w-[520px] max-h-[88vh] overflow-hidden rounded-[30px] bg-white shadow-[0_32px_80px_-20px_rgba(15,23,42,0.4)] flex flex-col"
            data-testid="focus-setup"
          >
            <div className="relative shrink-0 px-7 pt-7 pb-5 overflow-hidden">
              <div className="absolute inset-0 clara-aurora opacity-70" style={{ '--c': '#8b5cf6' }} />
              <div className="relative">
                <h2 className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-zinc-900">Focus mode</h2>
                <p className="text-[14px] text-zinc-600 mt-1">Stay with what you're doing. Warnings and errors always reach you; choose what else may.</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-2 space-y-6">
              <section>
                <p className="px-2 mb-2 text-[12px] font-medium text-zinc-500">How long</p>
                <div className="flex flex-wrap gap-2 px-2">
                  {DURATIONS.map((d) => (
                    <button key={d.id} type="button" onClick={() => setMinutes(d.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors ${minutes === d.id ? 'bg-violet-500 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'}`}
                      data-testid={`focus-duration-${d.id}`}>
                      {d.label}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <p className="px-2 mb-1 text-[12px] font-medium text-zinc-500">Still let through</p>
                <div>
                  {Object.keys(KIND_HINTS).filter((k) => KIND_LABELS[k]).map((k) => (
                    <Toggle key={k} on={kinds.includes(k)} onClick={() => toggleKind(k)} label={KIND_LABELS[k]} hint={KIND_HINTS[k]} testId={`focus-kind-${k}`} />
                  ))}
                </div>
              </section>

              <section>
                <p className="px-2 mb-1 text-[12px] font-medium text-zinc-500">Who can reach you</p>
                <p className="px-2 mb-2 text-[12px] text-zinc-500">They can call you, and what they send comes through. {people.length ? `${people.length} chosen.` : 'Nobody chosen yet.'}</p>
                <label className="mx-2 mb-1 flex items-center gap-2 h-10 px-3.5 rounded-full bg-zinc-100 text-zinc-400">
                  <Search className="w-4 h-4" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search colleagues" className="flex-1 bg-transparent outline-none text-sm text-zinc-900 placeholder:text-zinc-400" />
                </label>
                <div className="max-h-56 overflow-y-auto">
                  {members === null && <p className="px-3 py-3 text-sm text-zinc-400">Loading colleagues…</p>}
                  {members && !list.length && <p className="px-3 py-3 text-sm text-zinc-400">No colleagues found.</p>}
                  {list.map((m) => {
                    const on = people.includes(m.id);
                    return (
                      <button key={m.id} type="button" onClick={() => togglePerson(m.id)} className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl hover:bg-zinc-50 text-left" data-testid={`focus-person-${m.id}`}>
                        <img src={getAvatarUrl(m)} alt="" className="w-8 h-8 rounded-full object-cover bg-zinc-100" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-zinc-900 truncate">{m.name || m.email}</span>
                          {m.name && <span className="block text-[12px] text-zinc-500 truncate">{m.email}</span>}
                        </span>
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${on ? 'bg-violet-500 text-white' : 'ring-1 ring-zinc-300'}`}>
                          {on && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="shrink-0 flex items-center gap-2 px-6 py-4 border-t border-black/[0.05]">
              {status === 'focus' && (
                <button type="button" onClick={stop} className="h-11 px-4 rounded-full text-sm font-medium text-zinc-600 hover:bg-zinc-100" data-testid="focus-stop">Turn off focus</button>
              )}
              <span className="flex-1" />
              <button type="button" onClick={close} className="h-11 px-4 rounded-full text-sm font-medium text-zinc-600 hover:bg-zinc-100">Cancel</button>
              <button type="button" onClick={start} className="h-11 px-5 rounded-full text-sm font-medium bg-violet-500 hover:bg-violet-600 text-white shadow-[0_8px_20px_-8px_rgba(139,92,246,0.8)]" data-testid="focus-start">
                {status === 'focus' ? 'Update focus' : 'Start focus'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
