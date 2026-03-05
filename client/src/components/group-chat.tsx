import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { MessageCircle, X, Send, Image, Camera, Pencil, Reply, Check, ChevronDown, Download, Trash2 } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import PlayerAvatar from '@/components/player-avatar';
import { format } from 'date-fns';

type ChatMessage = {
  id: string;
  playerId: string;
  text: string | null;
  imageData: string | null;
  replyToId: string | null;
  editedAt: string | null;
  createdAt: string;
};

function fetchLastReadFromDb(userId: string): Promise<number> {
  return fetch(`/api/app-state/chatLastRead_${userId}`)
    .then(res => res.ok ? res.json() : null)
    .then(data => (data?.value && typeof data.value === 'number') ? data.value : 0)
    .catch(() => 0);
}

function saveLastReadToDb(userId: string, ts: number) {
  fetch(`/api/app-state/chatLastRead_${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: ts }),
  }).catch(() => {});
}

export function GroupChatBubble() {
  const { groupChatEnabled, groupChatVisible, groupChatMessages } = useData();
  const { currentUser } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [lastRead, setLastRead] = useState<number>(0);
  const [lastReadReady, setLastReadReady] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setLastReadReady(false);
      fetchLastReadFromDb(currentUser.id).then(ts => {
        setLastRead(ts);
        setLastReadReady(true);
      });
    }
  }, [currentUser]);

  const markAsRead = useCallback(() => {
    if (!currentUser) return;
    const now = Date.now();
    setLastRead(now);
    saveLastReadToDb(currentUser.id, now);
  }, [currentUser]);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    markAsRead();
  }, [markAsRead]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    markAsRead();
  }, [markAsRead]);

  if (!currentUser || !groupChatEnabled) return null;

  const userVisible = groupChatVisible[currentUser.id] !== false;
  if (!userVisible) return null;

  const unreadCount = isOpen || !lastReadReady
    ? 0
    : groupChatMessages.filter(
        (msg) => msg.playerId !== currentUser.id && new Date(msg.createdAt).getTime() > lastRead
      ).length;

  return (
    <>
      {!isOpen && (
        <button
          data-testid="button-open-group-chat"
          onClick={handleOpen}
          className="fixed bottom-20 right-4 z-40 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        >
          <MessageCircle size={24} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold h-5 w-5 flex items-center justify-center rounded-full">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {isOpen && (
        <GroupChatPanel onClose={handleClose} lastRead={lastRead} onMarkRead={markAsRead} />
      )}
    </>
  );
}

function GroupChatPanel({ onClose, lastRead, onMarkRead }: { onClose: () => void; lastRead: number; onMarkRead: () => void }) {
  const { groupChatMessages, sendGroupChatMessage, editChatMessage, deleteChatMessage, getMergedPlayerData } = useData();
  const { currentUser } = useUser();
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [contextMenu, setContextMenu] = useState<{ msg: ChatMessage; x: number; y: number } | null>(null);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const firstUnreadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasScrolledToUnread = useRef(false);
  const prevMessageCount = useRef(groupChatMessages.length);

  const sortedMessages = useMemo(() => {
    return groupChatMessages
      .slice()
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [groupChatMessages]);

  const firstUnreadIndex = useMemo(() => {
    if (!currentUser) return -1;
    return sortedMessages.findIndex(
      (msg) => msg.playerId !== currentUser.id && new Date(msg.createdAt).getTime() > lastRead
    );
  }, [sortedMessages, lastRead, currentUser]);

  useEffect(() => {
    if (!hasScrolledToUnread.current && sortedMessages.length > 0) {
      hasScrolledToUnread.current = true;
      setTimeout(() => {
        if (firstUnreadIndex >= 0 && firstUnreadRef.current) {
          firstUnreadRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
        } else {
          messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
        }
      }, 100);
    }
  }, [sortedMessages.length, firstUnreadIndex]);

  useEffect(() => {
    if (hasScrolledToUnread.current && groupChatMessages.length > prevMessageCount.current) {
      const lastMsg = sortedMessages[sortedMessages.length - 1];
      const isOwnMessage = lastMsg && lastMsg.playerId === currentUser?.id;
      const container = scrollContainerRef.current;
      if (container) {
        const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
        if (isOwnMessage || isNearBottom) {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
    prevMessageCount.current = groupChatMessages.length;
  }, [groupChatMessages.length, sortedMessages, currentUser?.id]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollDown(distFromBottom > 150);
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const preventScroll = (e: TouchEvent) => {
      const el = container;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight;
      if (atTop && atBottom) {
        e.preventDefault();
        return;
      }
      if (el.scrollHeight > el.clientHeight) {
        e.stopPropagation();
      }
    };
    container.addEventListener('touchmove', preventScroll, { passive: false });
    return () => container.removeEventListener('touchmove', preventScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleClickOutside = () => {
      if (contextMenu) setContextMenu(null);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [contextMenu]);

  useEffect(() => {
    onMarkRead();
  }, []);

  const handleSend = () => {
    if (!currentUser) return;

    if (editingMessage) {
      if (message.trim()) {
        editChatMessage(editingMessage.id, message.trim());
      }
      setEditingMessage(null);
      setMessage('');
      return;
    }

    if (!message.trim()) return;
    sendGroupChatMessage(currentUser.id, message.trim(), undefined, replyTo?.id);
    setMessage('');
    setReplyTo(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape') {
      if (editingMessage) {
        setEditingMessage(null);
        setMessage('');
      } else if (replyTo) {
        setReplyTo(null);
      }
    }
  };

  const handleImageUpload = (file: File) => {
    if (!currentUser) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = document.createElement('img');
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 800;
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) { h = (h / w) * maxSize; w = maxSize; }
          else { w = (w / h) * maxSize; h = maxSize; }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const base64 = canvas.toDataURL('image/jpeg', 0.7);
        sendGroupChatMessage(currentUser.id, '', base64, replyTo?.id);
        setReplyTo(null);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleLongPressStart = (msg: ChatMessage, e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    longPressTimerRef.current = setTimeout(() => {
      setContextMenu({ msg, x: clientX, y: clientY });
    }, 2000);
  };

  const handleLongPressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleUnsend = (msg: ChatMessage) => {
    deleteChatMessage(msg.id);
    setContextMenu(null);
  };

  const handleSavePhoto = (imageData: string) => {
    const link = document.createElement('a');
    link.href = imageData;
    link.download = `golf-chat-photo-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setContextMenu(null);
  };

  const handleEdit = (msg: ChatMessage) => {
    setEditingMessage(msg);
    setMessage(msg.text || '');
    setReplyTo(null);
    setContextMenu(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleReply = (msg: ChatMessage) => {
    setReplyTo(msg);
    setEditingMessage(null);
    setMessage('');
    setContextMenu(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const getReplyMessage = (replyToId: string | null): ChatMessage | undefined => {
    if (!replyToId) return undefined;
    return groupChatMessages.find(m => m.id === replyToId);
  };

  return (
    <>
      <div
        ref={containerRef}
        className="fixed right-4 left-4 z-40 sm:max-w-sm sm:ml-auto bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ bottom: '5rem', height: 'calc(75vh - 5rem)' }}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground rounded-t-2xl flex-shrink-0">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} />
            <span className="font-bold text-sm">Group Chat</span>
          </div>
          <button data-testid="button-close-group-chat" onClick={onClose} className="hover:opacity-70 transition-opacity">
            <X size={18} />
          </button>
        </div>

        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-3 space-y-3 overscroll-contain"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {sortedMessages.length === 0 && (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm py-12">
              No messages yet. Start the conversation!
            </div>
          )}
          {sortedMessages.map((msg, idx) => {
            const isMe = msg.playerId === currentUser?.id;
            const player = getMergedPlayerData(msg.playerId);
            const repliedMsg = getReplyMessage(msg.replyToId);
            const repliedPlayer = repliedMsg ? getMergedPlayerData(repliedMsg.playerId) : null;
            const isFirstUnread = idx === firstUnreadIndex;
            return (
              <React.Fragment key={msg.id}>
                {isFirstUnread && (
                  <div ref={firstUnreadRef} className="flex items-center gap-2 py-1">
                    <div className="flex-1 h-px bg-red-400/50" />
                    <span className="text-[10px] font-semibold text-red-400 uppercase tracking-wider px-2">New Messages</span>
                    <div className="flex-1 h-px bg-red-400/50" />
                  </div>
                )}
                <div
                  className={`flex gap-2 ${isMe ? 'flex-row-reverse' : ''}`}
                  onTouchStart={(e) => handleLongPressStart(msg, e)}
                  onTouchEnd={handleLongPressEnd}
                  onTouchCancel={handleLongPressEnd}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    handleLongPressStart(msg, e);
                    setTimeout(handleLongPressEnd, 600);
                  }}
                >
                  {!isMe && (
                    <div className="flex-shrink-0 mt-1">
                      <PlayerAvatar playerId={msg.playerId} size="sm" />
                    </div>
                  )}
                  <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'}`}>
                    {!isMe && (
                      <p className="text-[10px] text-muted-foreground mb-0.5 px-1">{player?.name || 'Unknown'}</p>
                    )}

                    {repliedMsg && (
                      <div className={`rounded-lg px-2 py-1 mb-1 text-[10px] border-l-2 border-primary/50 bg-muted/50 ${isMe ? 'ml-auto' : ''}`} style={{ maxWidth: '100%' }}>
                        <span className="font-semibold text-primary/70">{repliedPlayer?.name || 'Unknown'}</span>
                        <p className="text-muted-foreground truncate">
                          {repliedMsg.imageData ? '📷 Photo' : repliedMsg.text}
                        </p>
                      </div>
                    )}

                    <div className={`rounded-2xl overflow-hidden ${isMe ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md'}`}>
                      {msg.imageData && (
                        <img
                          src={msg.imageData}
                          alt="Shared photo"
                          className="max-w-full cursor-pointer"
                          onClick={() => setFullScreenImage(msg.imageData)}
                          data-testid={`img-chat-${msg.id}`}
                        />
                      )}
                      {msg.text && (
                        <div className="px-3 py-2 text-sm">{msg.text}</div>
                      )}
                    </div>
                    <div className={`flex items-center gap-1 mt-0.5 px-1 ${isMe ? 'justify-end' : ''}`}>
                      <p className="text-[10px] text-muted-foreground">
                        {format(new Date(msg.createdAt), 'h:mm a')}
                      </p>
                      {msg.editedAt && (
                        <span className="text-[9px] text-muted-foreground italic">edited</span>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {showScrollDown && (
          <button
            data-testid="button-scroll-to-bottom"
            onClick={scrollToBottom}
            className="absolute bottom-[72px] right-6 z-10 h-8 w-8 rounded-full bg-primary/90 text-primary-foreground shadow-md flex items-center justify-center hover:bg-primary transition-colors"
          >
            <ChevronDown size={16} />
          </button>
        )}

        {(replyTo || editingMessage) && (
          <div className="px-3 py-2 border-t border-border bg-muted/30 flex items-center gap-2 flex-shrink-0">
            <div className="flex-1 min-w-0">
              {editingMessage && (
                <div className="flex items-center gap-1">
                  <Pencil size={12} className="text-primary flex-shrink-0" />
                  <span className="text-xs text-primary font-medium">Editing message</span>
                </div>
              )}
              {replyTo && (
                <div className="flex items-center gap-1">
                  <Reply size={12} className="text-primary flex-shrink-0" />
                  <span className="text-xs text-primary font-medium truncate">
                    Replying to {getMergedPlayerData(replyTo.playerId)?.name || 'Unknown'}
                  </span>
                </div>
              )}
            </div>
            <button
              onClick={() => { setReplyTo(null); setEditingMessage(null); setMessage(''); }}
              className="text-muted-foreground hover:text-foreground flex-shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="p-3 border-t border-border flex gap-2 items-center flex-shrink-0">
          {!editingMessage && (
            <>
              <button
                data-testid="button-upload-photo"
                onClick={() => fileInputRef.current?.click()}
                className="h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
              >
                <Image size={18} />
              </button>
              <button
                data-testid="button-take-photo"
                onClick={() => cameraInputRef.current?.click()}
                className="h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
              >
                <Camera size={18} />
              </button>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageUpload(file);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageUpload(file);
              e.target.value = '';
            }}
          />
          <input
            ref={inputRef}
            data-testid="input-group-chat-message"
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={editingMessage ? 'Edit message...' : 'Type a message...'}
            className="flex-1 bg-muted rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/50"
          />
          <button
            data-testid="button-send-group-chat"
            onClick={handleSend}
            disabled={!message.trim() && !editingMessage}
            className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 hover:opacity-90 transition-opacity flex-shrink-0"
          >
            {editingMessage ? <Check size={16} /> : <Send size={16} />}
          </button>
        </div>
      </div>

      {contextMenu && (
        <div
          className="fixed z-50 bg-card border border-border rounded-xl shadow-xl overflow-hidden"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 160),
            top: Math.min(contextMenu.y - 10, window.innerHeight - 100),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.msg.playerId === currentUser?.id && contextMenu.msg.text && (
            <button
              data-testid="button-edit-message"
              onClick={() => handleEdit(contextMenu.msg)}
              className="flex items-center gap-3 px-4 py-3 w-full text-left text-sm hover:bg-muted transition-colors"
            >
              <Pencil size={14} />
              Edit
            </button>
          )}
          {contextMenu.msg.playerId === currentUser?.id && (
            <button
              data-testid="button-unsend-message"
              onClick={() => handleUnsend(contextMenu.msg)}
              className="flex items-center gap-3 px-4 py-3 w-full text-left text-sm text-red-500 hover:bg-muted transition-colors"
            >
              <Trash2 size={14} />
              Unsend
            </button>
          )}
          <button
            data-testid="button-reply-message"
            onClick={() => handleReply(contextMenu.msg)}
            className="flex items-center gap-3 px-4 py-3 w-full text-left text-sm hover:bg-muted transition-colors"
          >
            <Reply size={14} />
            Reply
          </button>
          {contextMenu.msg.imageData && (
            <button
              data-testid="button-save-photo"
              onClick={() => handleSavePhoto(contextMenu.msg.imageData!)}
              className="flex items-center gap-3 px-4 py-3 w-full text-left text-sm hover:bg-muted transition-colors"
            >
              <Download size={14} />
              Save Photo
            </button>
          )}
        </div>
      )}

      {fullScreenImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setFullScreenImage(null)}
        >
          <button
            className="absolute top-4 right-4 text-white hover:opacity-70"
            onClick={() => setFullScreenImage(null)}
          >
            <X size={24} />
          </button>
          <img src={fullScreenImage} alt="Full size" className="max-w-[90vw] max-h-[90vh] object-contain" />
        </div>
      )}
    </>
  );
}
