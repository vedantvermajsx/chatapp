import { useEffect, useRef, useState } from 'react';
import { Paperclip, FileText, Image as ImageIcon, Video, Music, Folder, X } from 'lucide-react';

const DOC_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.rtf,.csv,.md,.epub';

const OPTIONS = [
  { id: 'photo', label: 'Photos', hint: 'JPG, PNG, GIF', accept: 'image/*', Icon: ImageIcon, from: '#f0568a', to: '#c42a60' },
  { id: 'video', label: 'Videos', hint: 'MP4, MOV, WebM', accept: 'video/*', Icon: Video, from: '#c566e8', to: '#8f2fb3' },
  { id: 'music', label: 'Music', hint: 'MP3, WAV, OGG', accept: 'audio/*', Icon: Music, from: '#f7973a', to: '#d9680c' },
  { id: 'document', label: 'Document', hint: 'PDF, DOCX, XLSX', accept: DOC_ACCEPT, Icon: FileText, from: '#6f76d6', to: '#444a9c' },
  { id: 'file', label: 'Any file', hint: 'Up to 50 MB', accept: '*/*', Icon: Folder, from: '#2bb5a8', to: '#0b7f75' },
];

export default function AttachMenu({ theme, disabled, onPick }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const border = theme.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)';

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        className="flex items-center justify-center rounded-full transition-transform duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-110 active:scale-95"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Attach"
        title="Attach"
      >
        <span
          className="block transition-transform duration-200"
          style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
        >
          {open
            ? <X className="w-6 h-6" style={{ color: theme.otherUsernameColor }} />
            : <Paperclip className="w-6 h-6" style={{ color: theme.otherUsernameColor }} />}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Attach a file"
          className="attach-menu absolute bottom-full right-0 mb-3 z-30 w-60 rounded-2xl p-1.5 backdrop-blur-md"
          style={{
            backgroundColor: theme.background,
            border: `1px solid ${border}`,
            boxShadow: theme.isLight
              ? '0 12px 32px rgba(0,0,0,0.16), 0 2px 6px rgba(0,0,0,0.06)'
              : '0 12px 32px rgba(0,0,0,0.6), 0 2px 6px rgba(0,0,0,0.4)',
            transformOrigin: 'bottom right',
            animation: 'attachMenuIn 160ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
        >
          <style>{`
            @keyframes attachMenuIn {
              from { opacity: 0; transform: translateY(8px) scale(0.96); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
            @media (prefers-reduced-motion: reduce) { .attach-menu { animation: none !important; } }
          `}</style>
          {OPTIONS.map(({ id, label, hint, accept, Icon, from, to }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); onPick(accept); }}
              className="group w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors duration-150 cursor-pointer hover:bg-black/[0.07] focus-visible:bg-black/[0.07] focus-visible:outline-none active:scale-[0.98]"
            >
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm transition-transform duration-150 group-hover:scale-105"
                style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
              >
                <Icon className="w-5 h-5 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex flex-col leading-tight">
                <span className="text-sm font-semibold truncate" style={{ color: theme.otherMessageText }}>{label}</span>
                <span className="text-[11px] truncate opacity-60" style={{ color: theme.otherMessageText }}>{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
