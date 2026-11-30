import { useEffect, useRef, useState } from 'react';
import { Paperclip, FileText, Image as ImageIcon, Video, Music, Folder } from 'lucide-react';

const DOC_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.rtf,.csv,.md,.epub';

const OPTIONS = [
  { id: 'document', label: 'Document', accept: DOC_ACCEPT, Icon: FileText, color: '#5157ae' },
  { id: 'photo', label: 'Photos', accept: 'image/*', Icon: ImageIcon, color: '#d3396d' },
  { id: 'video', label: 'Videos', accept: 'video/*', Icon: Video, color: '#ac44cf' },
  { id: 'music', label: 'Music', accept: 'audio/*', Icon: Music, color: '#ec7e19' },
  { id: 'file', label: 'Files', accept: '*/*', Icon: Folder, color: '#0d9488' },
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

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        className="flex items-center justify-center rounded-full transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Attach"
        title="Attach"
      >
        <Paperclip className="w-6 h-6" style={{ color: theme.otherUsernameColor }} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Attach a file"
          className="absolute bottom-full right-0 mb-3 z-30 w-48 rounded-2xl p-2 shadow-xl border"
          style={{
            backgroundColor: theme.background,
            borderColor: theme.isLight ? '#dbdbdb' : '#363636',
          }}
        >
          {OPTIONS.map(({ id, label, accept, Icon, color }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); onPick(accept); }}
              className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-black/10 transition text-left"
            >
              <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: color }}>
                <Icon className="w-5 h-5 text-white" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium" style={{ color: theme.otherMessageText }}>{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
