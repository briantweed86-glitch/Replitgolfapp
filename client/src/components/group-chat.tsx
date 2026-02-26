import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import PlayerAvatar from '@/components/player-avatar';
import { format } from 'date-fns';

export function GroupChatBubble() {
  const { groupChatEnabled, groupChatVisible, groupChatMessages } = useData();
  const { currentUser } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [lastReadTimestamp, setLastReadTimestamp] = useState<number>(Date.now());

  const markAsRead = useCallback(() => {
    setLastReadTimestamp(Date.now());
  }, []);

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

  const unreadCount = isOpen
    ? 0
    : groupChatMessages.filter(
        (msg) => msg.playerId !== currentUser.id && msg.timestamp > lastReadTimestamp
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
        <GroupChatPanel onClose={handleClose} />
      )}
    </>
  );
}

function GroupChatPanel({ onClose }: { onClose: () => void }) {
  const { groupChatMessages, sendGroupChatMessage, getMergedPlayerData } = useData();
  const { currentUser } = useUser();
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [groupChatMessages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSend = () => {
    if (!message.trim() || !currentUser) return;
    sendGroupChatMessage(currentUser.id, message.trim());
    setMessage('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="fixed bottom-20 right-4 left-4 z-40 max-w-sm ml-auto bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: '60vh' }}>
      <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground rounded-t-2xl">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} />
          <span className="font-bold text-sm">Group Chat</span>
        </div>
        <button data-testid="button-close-group-chat" onClick={onClose} className="hover:opacity-70 transition-opacity">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[200px]">
        {groupChatMessages.length === 0 && (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm py-12">
            No messages yet. Start the conversation!
          </div>
        )}
        {groupChatMessages.map((msg) => {
          const isMe = msg.playerId === currentUser?.id;
          const player = getMergedPlayerData(msg.playerId);
          return (
            <div key={msg.id} className={`flex gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
              {!isMe && (
                <div className="flex-shrink-0 mt-1">
                  <PlayerAvatar playerId={msg.playerId} size="sm" />
                </div>
              )}
              <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'}`}>
                {!isMe && (
                  <p className="text-[10px] text-muted-foreground mb-0.5 px-1">{player?.name || 'Unknown'}</p>
                )}
                <div className={`rounded-2xl px-3 py-2 text-sm ${isMe ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md'}`}>
                  {msg.text}
                </div>
                <p className={`text-[10px] text-muted-foreground mt-0.5 px-1 ${isMe ? 'text-right' : ''}`}>
                  {format(msg.timestamp, 'h:mm a')}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t border-border flex gap-2">
        <input
          ref={inputRef}
          data-testid="input-group-chat-message"
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="flex-1 bg-muted rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/50"
        />
        <button
          data-testid="button-send-group-chat"
          onClick={handleSend}
          disabled={!message.trim()}
          className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 hover:opacity-90 transition-opacity"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
