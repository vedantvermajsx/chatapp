import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Download, MessageSquare, Users, Lock, Phone, Gamepad2, Palette, KeyRound, Mic, WifiOff, Smartphone,
} from 'lucide-react';
import MarketingShell from './MarketingShell';
import { useAuth } from '../../contexts/AuthContext';
import { APP_NAME } from '../../utils/appLinks';

const FEATURES = [
  { icon: Users, title: 'Rooms & communities', body: 'Public rooms to explore, private rooms for your crew, and invite keys to let people in.' },
  { icon: MessageSquare, title: 'Direct messages', body: 'One-to-one chats with replies, mentions, stickers, files and media.' },
  { icon: Phone, title: 'Voice & video calls', body: 'Jump on a call from any chat, right in the browser or the app.' },
  { icon: Mic, title: 'Voice notes', body: 'Hold to record, release to send. Quick, personal, no typing.' },
  { icon: Gamepad2, title: 'Games in chat', body: 'Challenge a friend to chess or a minigame without leaving the conversation.' },
  { icon: Palette, title: 'Make it yours', body: 'Dozens of themes and custom chat backgrounds, all in clean liquid glass.' },
  { icon: WifiOff, title: 'Works offline', body: 'Messages queue when you drop connection and send the moment you are back.' },
  { icon: KeyRound, title: 'Guest access', body: 'Jump in instantly as a guest. Make an account later, or never.' },
];

const PRIVACY = [
  'Private messages are encrypted with keys that live on your device.',
  'Signing out wipes chats, keys and downloads from this device.',
  'Report and block tools, with moderators who actually review.',
];

const fade = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
};

function SectionHead({ eyebrow, title, sub }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--g-accent)' }}>{eyebrow}</p>
      <h2 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{title}</h2>
      {sub && <p className="mk-muted mt-3 text-[15px] leading-relaxed">{sub}</p>}
    </div>
  );
}

function ChatPreview() {
  const rows = [
    { n: 'Design crew', m: 'New mockups are up', t: '2', on: true },
    { n: 'Campus lounge', m: 'Who is joining the quiz?', t: '' },
    { n: 'Aarav', m: 'Sent a voice note', t: '1' },
    { n: 'Study group', m: 'Chess at 8?', t: '' },
  ];
  return (
    <div className="glass-strong mx-auto w-full max-w-[520px] overflow-hidden rounded-3xl" aria-hidden="true">
      <div className="grid grid-cols-[38%_1fr]">
        <div className="border-r p-2.5" style={{ borderColor: 'var(--g-line)' }}>
          {rows.map((r) => (
            <div key={r.n} className="mb-1 flex items-center gap-2 rounded-xl px-2 py-2"
              style={{ background: r.on ? 'color-mix(in srgb, var(--g-accent) 22%, transparent)' : 'transparent' }}>
              <div className="h-8 w-8 shrink-0 rounded-full" style={{ background: 'color-mix(in srgb, var(--g-accent) 55%, var(--g-bg))' }} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-semibold">{r.n}</div>
                <div className="mk-muted truncate text-[11px]">{r.m}</div>
              </div>
              {r.t && <span className="rounded-full px-1.5 text-[10px] font-bold" style={{ background: 'var(--g-accent)', color: '#fff' }}>{r.t}</span>}
            </div>
          ))}
        </div>
        <div className="flex min-h-[260px] flex-col justify-end gap-2 p-3">
          <div className="bubble-gloss max-w-[78%] rounded-[18px] rounded-bl-[5px] px-3 py-2 text-[12px]" style={{ background: 'color-mix(in srgb, var(--g-fg) 10%, var(--g-bg))' }}>
            Mockups are up. Thoughts?
          </div>
          <div className="bubble-gloss ml-auto max-w-[78%] rounded-[18px] rounded-br-[5px] px-3 py-2 text-[12px] text-white" style={{ background: 'var(--g-accent)' }}>
            Love the new glass look
          </div>
          <div className="glass-input mt-1 flex items-center rounded-full px-3 py-2 text-[12px]">
            <span className="mk-muted">Message</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { state } = useLocation();

  useEffect(() => {
    const id = state?.section;
    if (!id) return;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <MarketingShell>
      {/* Hero */}
      <section className="mk-hero relative">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <motion.div {...fade}>
            <span className="glass-lite mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12px] font-medium">
              Free · Web · Android
            </span>
            <h1 className="font-display text-[40px] font-bold leading-[1.05] tracking-tight sm:text-[56px]">
              Chat that feels <span style={{ color: 'var(--g-accent)' }}>light</span>.
            </h1>
            <p className="mk-muted mt-5 max-w-xl text-[17px] leading-relaxed">
              {APP_NAME} brings your rooms, friends and games together in one clean, fast, private space. Jump in as a guest, no account needed.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={user ? '/chat' : '/login'} className="mk-btn mk-btn-primary mk-btn-lg">
                {user ? 'Open chat' : 'Start chatting'} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/downloads" className="mk-btn mk-btn-glass mk-btn-lg">
                <Download className="h-4 w-4" /> Get the app
              </Link>
            </div>
          </motion.div>
          <motion.div {...fade} transition={{ ...fade.transition, delay: 0.1 }}>
            <ChatPreview />
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <SectionHead eyebrow="Features" title="Everything a good chat app needs" sub="And nothing that gets in the way." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <motion.article key={f.title} {...fade} transition={{ ...fade.transition, delay: (i % 4) * 0.05 }} className="mk-card">
              <div className="mk-icon mb-4"><f.icon className="h-5 w-5" /></div>
              <h3 className="text-[15px] font-semibold">{f.title}</h3>
              <p className="mk-muted mt-1.5 text-[13.5px] leading-relaxed">{f.body}</p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <motion.div {...fade} className=" grid items-center gap-8 rounded-3xl p-6 sm:p-10 md:grid-cols-[auto_1fr]">
          <div className="mk-icon mk-icon-lg"><Lock className="h-7 w-7" /></div>
          <div>
            <h2 className="font-display text-[26px] font-bold tracking-tight sm:text-[30px]">Private by design</h2>
            <ul className="mt-4 space-y-2.5">
              {PRIVACY.map((p) => (
                <li key={p} className="flex gap-2.5 text-[14.5px] leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--g-accent)' }} />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      </section>

    </MarketingShell>
  );
}
