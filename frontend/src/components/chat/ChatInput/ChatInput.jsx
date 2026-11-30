import { Send, Sticker, X } from 'lucide-react';
import { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle, memo } from 'react';
import { toast } from 'sonner';
import { useTheme } from '../../../contexts/ThemeContext';
import { useNeumorphism } from '../../../hooks/useNeumorphism';
import ChatMediaPreview from './ChatMediaPreview';
import ChatVoiceRecorder from './ChatVoiceRecorder';
import AttachMenu from './AttachMenu';
import StickerPicker from './StickerPicker';
import MentionDropdown from './MentionDropdown';
import { SUPPORTED_FORMATS } from '../../../utils/constants.js';
import roomService from '../../../services/room.service.js';
import { getMaxFileSize, isGenericFile, isBlockedFile, getFileExtension } from '../../../utils/media.utils.js';
import { zipFiles } from '../../../utils/zip.utils.js';
import { MAX_GENERIC_FILE_MB } from '../../../utils/constants.js';

const ChatInput = memo(forwardRef(({
  user,
  inputMessage,
  setInputMessage,
  taggedUserId,
  setTaggedUserId,
  sendMessage,
  disabled,
  onFileSelect,
  selectedFile,
  onRemoveFile,
  onStickerSend,
  socket,
  currentRoom,
  currentPrivateChat,
  roomMembers = [],
  replyingTo,
  onCancelReply,

}, ref) => {
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const mentionListRef = useRef(null);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [mentionQuery, setMentionQuery] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const [isMentionLoading, setIsMentionLoading] = useState(false);
  const [taggedMention, setTaggedMention] = useState(null);
  const { theme } = useTheme();
  const { getShadow } = useNeumorphism();
  const MAX_CHARS = 1000;
  const TYPING_STOP_DELAY = 2000;
  const TYPING_HEARTBEAT_INTERVAL = 3000;

  const isTypingRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const typingTargetRef = useRef(null);
  const lastTypingEmitRef = useRef(0);
  const mentionDebounceRef = useRef(null);
  const mentionAbortRef = useRef(null);



  const getMentionQuery = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return null;
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE) return null;
    const text = node.textContent.slice(0, range.startOffset);
    const match = text.match(/@(\S*)$/);
    return match ? match[1] : null;
  };

  const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const insertMention = (member) => {
    const username = member.username;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE) return;
    const text = node.textContent;
    const offset = range.startOffset;
    const before = text.slice(0, offset);
    const after = text.slice(offset);
    const replaced = before.replace(/@(\S*)$/, `@${username} `);
    node.textContent = replaced + after;
    const newOffset = replaced.length;
    const newRange = document.createRange();
    newRange.setStart(node, newOffset);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);
    setInputMessage(inputRef.current?.innerText || '');
    setMentionQuery(null);
    setMentionSuggestions([]);
    const taggedId = member._id || member.id || null;
    setTaggedMention(taggedId ? { id: taggedId, username } : null);
    setTaggedUserId?.(taggedId);
  };

  const fetchMentionSuggestions = useCallback((roomId, query) => {
    clearTimeout(mentionDebounceRef.current);
    if (mentionAbortRef.current) mentionAbortRef.current.abort();

    if (query === null) {
      setMentionSuggestions([]);
      setIsMentionLoading(false);
      return;
    }

    setIsMentionLoading(true);
    mentionDebounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      mentionAbortRef.current = controller;
      try {
        let results = await roomService.searchRoomMembers(roomId, query, 6, controller.signal);
        const currentUserId = user?._id || user?.id;
        if (currentUserId) {
          results = results.filter(m => m._id !== currentUserId && m.id !== currentUserId);
        }
        setMentionSuggestions(results);
        setMentionIndex(0);
      } catch (err) {
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          setMentionSuggestions([]);
        }
      } finally {
        setIsMentionLoading(false);
      }
    }, 200);
  }, []);

  useEffect(() => {
    if (!currentRoom?._id) return;
    fetchMentionSuggestions(currentRoom._id, mentionQuery);
  }, [mentionQuery, currentRoom?._id, fetchMentionSuggestions]);

  useEffect(() => {
    setMentionQuery(null);
    setMentionSuggestions([]);
    setTaggedMention(null);
    setTaggedUserId?.(null);
    clearTimeout(mentionDebounceRef.current);
    if (mentionAbortRef.current) mentionAbortRef.current.abort();
  }, [currentRoom?._id]);

  useEffect(() => {
    const handler = (e) => {
      if (
        mentionListRef.current &&
        !mentionListRef.current.contains(e.target) &&
        !inputRef.current?.contains(e.target)
      ) {
        setMentionQuery(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isTyping = inputMessage.trim() !== '';
  const hasContent = isTyping || !!selectedFile;

  const getTypingPayload = (charCount) => {
    if (currentRoom) return { type: 'room', roomId: currentRoom._id };
    if (currentPrivateChat) return { type: 'private', receiverId: currentPrivateChat.id, charCount };
    return null;
  };

  const stopTyping = () => {
    clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current && socket && typingTargetRef.current) {
      socket.emit('stopTyping', typingTargetRef.current);
    }
    isTypingRef.current = false;
    lastTypingEmitRef.current = 0;
  };

  const handleTypingActivity = (charCount) => {
    if (!socket) return;
    const payload = getTypingPayload(charCount);
    if (!payload) return;

    typingTargetRef.current = payload;

    const now = Date.now();
    const needsHeartbeat = now - lastTypingEmitRef.current >= TYPING_HEARTBEAT_INTERVAL;

    if (!isTypingRef.current || needsHeartbeat) {
      isTypingRef.current = true;
      lastTypingEmitRef.current = now;
      socket.emit('typing', payload);
    } else if (currentPrivateChat) {
      socket.emit('typing', payload);
    }

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(stopTyping, TYPING_STOP_DELAY);
  };

  useEffect(() => {
    return () => stopTyping();
  }, [currentRoom?._id, currentPrivateChat?.id]);

  useEffect(() => {
    let interval;
    if (isRecording) {
      if (inputRef.current) inputRef.current.blur();
      interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingTime(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (inputRef.current) {
        inputRef.current.focus();
        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(inputRef.current);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  }));

  const getFormatCategory = (mimeType) => {
    for (const [category, types] of Object.entries(SUPPORTED_FORMATS)) {
      if (types.includes(mimeType)) return category;
    }
    return null;
  };

  const resetFileInput = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = async (e) => {
    const picked = Array.from(e.target.files || []);
    resetFileInput();
    if (!picked.length) return;

    // Anything that is not a plain image/video/audio file goes out as ONE zip.
    const generic = [];
    const visual = [];
    for (const file of picked) {
      if (isGenericFile(file) && isBlockedFile(file)) {
        toast.error(`".${getFileExtension(file.name)}" files are not allowed for security reasons`);
        return;
      }
      (isGenericFile(file) ? generic : visual).push(file);
    }

    // Several files in one pick: zip everything together so the message carries one attachment.
    const toZip = picked.length > 1 ? picked : generic;
    if (toZip.length === 0) {
      const file = visual[0];
      const maxSize = getMaxFileSize(file.type, file);
      if (file.size > maxSize) {
        toast.error(`File size must be ${maxSize / 1024 / 1024}MB or less!`);
        return;
      }
      onFileSelect?.(file);
      return;
    }

    // A lone .zip is already what we want to send.
    if (toZip.length === 1 && /\.zip$/i.test(toZip[0].name)) {
      if (toZip[0].size > MAX_GENERIC_FILE_MB * 1024 * 1024) {
        toast.error(`File size must be ${MAX_GENERIC_FILE_MB}MB or less!`);
        return;
      }
      onFileSelect?.(toZip[0]);
      return;
    }

    const total = toZip.reduce((sum, f) => sum + f.size, 0);
    if (total > MAX_GENERIC_FILE_MB * 1024 * 1024) {
      toast.error(`Selected files total ${(total / 1024 / 1024).toFixed(1)}MB - the limit is ${MAX_GENERIC_FILE_MB}MB`);
      return;
    }

    const toastId = toast.loading(toZip.length > 1 ? `Zipping ${toZip.length} files…` : 'Zipping file…');
    try {
      const archive = await zipFiles(toZip, (percent) => {
        toast.loading(`Zipping… ${percent}%`, { id: toastId });
      });
      toast.dismiss(toastId);
      onFileSelect?.(archive);
    } catch (err) {
      toast.error(err?.message || 'Could not zip the selected files', { id: toastId });
    }
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    let handled = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1 || items[i].type.indexOf('video') !== -1) {
        const file = items[i].getAsFile();
        handleFileSelect({ target: { files: [file] } });
        e.preventDefault();
        handled = true;
        break;
      }
    }

    if (!handled && e.clipboardData) {
      const html = e.clipboardData.getData('text/html');
      if (html) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const img = doc.querySelector('img');
        if (img && img.src && !img.src.startsWith('file://')) {
          e.preventDefault();
          handled = true;
          setIsProcessingMedia(true);
          fetch(img.src)
            .then(res => res.blob())
            .then(blob => {
              const file = new File([blob], 'gif-image.gif', { type: blob.type });
              handleFileSelect({ target: { files: [file] } });
            })
            .catch(err => {
              console.error("Failed to parse GIF URL blob:", err);
              toast.error("Failed to fetch GIF from clipboard.");
            })
            .finally(() => setIsProcessingMedia(false));
        }
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.dataTransfer?.files?.length > 0) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        handleFileSelect({ target: { files: [file] } });
        return;
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const stickerPickerRef = useRef(null);

  const handleToggleStickerPicker = () => {
    setShowStickerPicker(prev => !prev);
  };

  const handleStickerSelect = (sticker) => {
    setShowStickerPicker(false);
    if (onStickerSend) {
      onStickerSend(sticker);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        stickerPickerRef.current &&
        !stickerPickerRef.current.contains(event.target) &&
        !event.target.closest('button[title="Open sticker picker"]')
      ) {
        setShowStickerPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (inputRef.current) {
      if (inputMessage === '') {
        if (inputRef.current.innerHTML !== '<br>' && inputRef.current.innerHTML !== '') {
          inputRef.current.innerHTML = '<br>';
        }
      } else if (
        inputRef.current.innerText !== inputMessage &&
        inputRef.current.textContent !== inputMessage
      ) {
        inputRef.current.innerText = inputMessage;

        try {
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNodeContents(inputRef.current);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        } catch (err) {
          console.error(err);
        }
      }
    }
  }, [inputMessage]);

  return (
    <div data-tour="chat-input" className="px-2 py-1.5 sm:px-3 sm:py-2 border-t relative" style={{ borderColor: theme.isLight ? '#cbd5e0' : '#4a5568' }}>
      {disabled && (
        <div className="absolute inset-0 z-20 cursor-not-allowed" style={{ backgroundColor: theme.background, opacity: 0.6 }} />
      )}
      <ChatMediaPreview
        selectedFile={selectedFile}
        isProcessingMedia={isProcessingMedia}
        onRemoveFile={onRemoveFile}
        theme={theme}
      />

      {replyingTo && (
        <div
          className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg border-l-2"
          style={{
            backgroundColor: theme.isLight ? '#f3f4f6' : '#1f2937',
            borderLeftColor: theme.primary || theme.myMessageBubble || '#16a34a',
          }}
        >
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: theme.primary || theme.myMessageBubble || '#16a34a' }}>
              Replying to {replyingTo.username || 'message'}
            </p>
            <p className="text-xs truncate" style={{ color: theme.otherMessageText }}>
              {replyingTo.media
                ? { image: 'Photo', video: 'Video', audio: 'Voice message', sticker: 'Sticker', gif: 'GIF', file: 'File' }[replyingTo.media.type] || 'Attachment'
                : replyingTo.text || 'Message'}
            </p>
          </div>
          <button type="button" onClick={onCancelReply} className="p-1 rounded-full hover:bg-black/10 flex-shrink-0" aria-label="Cancel reply">
            <X className="w-4 h-4" style={{ color: theme.otherUsernameColor }} />
          </button>
        </div>
      )}

      {showStickerPicker && (
        <StickerPicker
          pickerRef={stickerPickerRef}
          onStickerSelect={handleStickerSelect}
          onClose={() => setShowStickerPicker(false)}
        />
      )}


      <MentionDropdown
        mentionQuery={mentionQuery}
        isMentionLoading={isMentionLoading}
        mentionSuggestions={mentionSuggestions}
        theme={theme}
        mentionIndex={mentionIndex}
        setMentionIndex={setMentionIndex}
        insertMention={insertMention}
        mentionListRef={mentionListRef}
      />

      <form onSubmit={(e) => { stopTyping(); sendMessage(e); }} className="flex items-center justify-center">
        <div
          className="w-full flex items-center gap-2 rounded-[22px] border px-3 py-1 relative transition-colors"
          style={{
            backgroundColor: theme.background,
            borderColor: theme.isLight ? '#dbdbdb' : '#363636',
          }}
        >
          <input
            ref={fileInputRef}
            id="file-upload"
            name="file"
            type="file"
            accept="*/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            disabled={disabled}
          />

          <button
            type="button"
            onClick={handleToggleStickerPicker}
            onMouseDown={(e) => e.preventDefault()}
            onTouchStart={(e) => e.preventDefault()}
            className="flex items-center justify-center rounded-full transition-all flex-shrink-0"
            style={{ boxShadow: 'none' }}
            title="Open sticker picker"
          >
            <Sticker className="w-6 h-6" style={{ color: theme.otherUsernameColor }} />
          </button>

          <div className="flex-1 relative min-w-0">
            {isRecording && (
              <div className="absolute inset-0 flex items-center gap-3 px-2 rounded-[22px] z-10" style={{ backgroundColor: theme.background }}>
                <div className="flex-shrink-0 flex items-center justify-center">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                  </span>
                </div>
                <span className="font-mono text-sm sm:text-base tabular-nums font-semibold" style={{ color: theme.otherMessageText }}>
                  {formatTime(recordingTime)}
                </span>
                <span className="text-sm ml-2 animate-pulse" style={{ color: theme.otherUsernameColor }}>
                  Recording…
                </span>
              </div>
            )}
            <div
              ref={inputRef}
              id="chat-message"
              contentEditable={!disabled && !isRecording}
              onPaste={handlePaste}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onInput={(e) => {
                let text = e.currentTarget.innerText;
                if (!text.trim()) text = '';
                if (text.length > MAX_CHARS) {
                  e.currentTarget.innerText = text.slice(0, MAX_CHARS);
                  const range = document.createRange();
                  const sel = window.getSelection();
                  range.selectNodeContents(e.currentTarget);
                  range.collapse(false);
                  sel.removeAllRanges();
                  sel.addRange(range);
                  setInputMessage(e.currentTarget.innerText);
                } else {
                  setInputMessage(text);
                }
                if (text.trim()) {
                  handleTypingActivity(text.length);
                } else {
                  stopTyping();
                }
                if (currentRoom) {
                  const q = getMentionQuery();
                  setMentionQuery(q);
                } else {
                  setMentionQuery(null);
                }
                if (taggedMention && !new RegExp(`(^|\\s)@${escapeRegExp(taggedMention.username)}(\\s|$)`).test(text)) {
                  setTaggedMention(null);
                  setTaggedUserId?.(null);
                }
              }}
              onKeyDown={(e) => {
                if (mentionQuery !== null && mentionSuggestions.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMentionIndex(i => (i + 1) % mentionSuggestions.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMentionIndex(i => (i - 1 + mentionSuggestions.length) % mentionSuggestions.length);
                    return;
                  }
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    insertMention(mentionSuggestions[mentionIndex]);
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setMentionQuery(null);
                    return;
                  }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if ((inputMessage.trim() || selectedFile) && !disabled) {
                    stopTyping();
                    sendMessage(e);
                  }
                }
              }}
              className="chat-editor py-1.5 sm:py-2 rounded-2xl border-none focus:outline-none min-w-0 text-[15px] px-1 overflow-y-auto whitespace-pre-wrap outline-none break-words overflow-x-hidden"
              style={{
                opacity: isRecording ? 0 : 1,
                pointerEvents: isRecording ? 'none' : 'auto',
                backgroundColor: 'transparent',
                color: theme.otherMessageText,
                minHeight: '2.25rem',
                maxHeight: 'calc(1.5rem * 3 + 0.75rem)',
                lineHeight: '1.5rem'
              }}
              role="textbox"
              aria-multiline="true"
            />
            {!isRecording && inputMessage === '' && (
              <span style={{
                color: theme.otherUsernameColor,
                opacity: 0.6,
                position: 'absolute',
                top: '50%',
                left: '0.6rem',
                transform: 'translateY(-50%)',
                pointerEvents: 'none'
              }}>
                Message
              </span>
            )}
            {!isRecording && inputMessage.length >= MAX_CHARS - 100 && (
              <span style={{
                position: 'absolute',
                bottom: '0.15rem',
                right: '0.5rem',
                fontSize: '0.7rem',
                pointerEvents: 'none',
                color: inputMessage.length >= MAX_CHARS ? '#ef4444' : theme.otherUsernameColor,
                opacity: 0.8,
                fontWeight: inputMessage.length >= MAX_CHARS ? '600' : '400',
              }}>
                {inputMessage.length}/{MAX_CHARS}
              </span>
            )}
          </div>


          {hasContent ? (
            <button
              type="submit"
              onMouseDown={(e) => e.preventDefault()}
              onTouchStart={(e) => e.preventDefault()}
              className="pop-in flex items-center justify-center rounded-full transition-[transform,filter] duration-150 active:scale-90 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 w-9 h-9"
              style={{ backgroundColor: theme.primary || theme.myMessageBubble || '#0095f6' }}
              disabled={disabled}
              aria-label="Send message"
              title="Send"
            >
              <Send className="w-5 h-5" style={{ color: theme.onPrimary || '#ffffff' }} />
            </button>
          ) : (
            <>
              <AttachMenu
                theme={theme}
                disabled={disabled}
                onPick={(accept) => {
                  if (!fileInputRef.current) return;
                  fileInputRef.current.accept = accept;
                  fileInputRef.current.click();
                }}
              />

              <ChatVoiceRecorder
                theme={theme}
                isRecording={isRecording}
                setIsRecording={setIsRecording}
                onAudioReady={(audioFile) => handleFileSelect({ target: { files: [audioFile] } })}
              />
            </>
          )}
        </div>
      </form>
    </div>
  );
}));

export default ChatInput;