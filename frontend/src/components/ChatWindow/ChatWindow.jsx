import { useEffect, useRef, useState } from 'react';
import api from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import useMessages from '../../hooks/useMessages';
import MessageBubble from '../MessageBubble/MessageBubble';
import MessageInput from '../MessageInput/MessageInput';
import { formatLastSeen } from '../../utils/dateUtils';

const ChatWindow = ({ conversation }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { messages, loading, loadMore, pagination } = useMessages(conversation?._id);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesTopRef = useRef(null);
  const isFirstLoad = useRef(true);

  const otherParticipant = conversation?.participants?.find((p) => p._id !== user._id);

  // Auto-scroll to bottom on new messages (but not when loading older ones)
  useEffect(() => {
    if (isFirstLoad.current || messages.length === 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      isFirstLoad.current = false;
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  // Mark messages as read when conversation is opened
  useEffect(() => {
    if (!conversation?._id) return;
    isFirstLoad.current = true;
    api.patch(`/messages/read/${conversation._id}`).catch(console.error);
  }, [conversation?._id]);

  // Typing indicator
  useEffect(() => {
    if (!socket) return;
    let timer;

    const handleTypingStart = ({ conversationId }) => {
      if (conversationId === conversation?._id) {
        setIsTyping(true);
        clearTimeout(timer);
        timer = setTimeout(() => setIsTyping(false), 3000);
      }
    };

    const handleTypingStop = ({ conversationId }) => {
      if (conversationId === conversation?._id) setIsTyping(false);
    };

    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    return () => {
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      clearTimeout(timer);
    };
  }, [socket, conversation?._id]);

  const handleSend = async (content) => {
    if (!conversation?._id || !otherParticipant) return;
    setSending(true);
    try {
      await api.post('/messages', {
        conversationId: conversation._id,
        receiverId: otherParticipant._id,
        content,
      });
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setSending(false);
    }
  };

  if (!conversation) {
    return (
      <div className="chat-empty">
        <div className="chat-empty-content">
          <div className="chat-empty-icon">💬</div>
          <h2>WhatsApp Web Clone</h2>
          <p>Select a chat to start messaging</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-window">
      {/* Header */}
      <div className="chat-window-header">
        <div className="chat-header-info">
          <div className="chat-header-avatar">
            {otherParticipant?.username?.charAt(0).toUpperCase()}
          </div>
          <div className="chat-header-details">
            <span className="chat-header-name">{otherParticipant?.username}</span>
            <span className="chat-header-status">
              {isTyping
                ? 'typing...'
                : otherParticipant?.isOnline
                ? 'online'
                : `last seen ${formatLastSeen(otherParticipant?.lastSeen)}`}
            </span>
          </div>
        </div>
      </div>

      {/* Messages area */}
      <div className="messages-area">
        {/* Load more button */}
        {pagination.hasMore && (
          <div className="load-more-wrap">
            <button className="load-more-btn" onClick={loadMore} disabled={loading}>
              {loading ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}
        <div ref={messagesTopRef} />

        {loading && messages.length === 0 && (
          <div className="messages-loading">Loading messages...</div>
        )}

        {messages.length === 0 && !loading && (
          <div className="messages-empty">
            No messages yet. Say hello to {otherParticipant?.username}! 👋
          </div>
        )}

        {messages.map((message) => (
          <MessageBubble
            key={message._id}
            message={message}
            isOwn={message.senderId._id === user._id || message.senderId === user._id}
          />
        ))}

        {isTyping && (
          <div className="typing-indicator">
            <span /><span /><span />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <MessageInput
        onSend={handleSend}
        recipientId={otherParticipant?._id}
        conversationId={conversation._id}
        disabled={sending}
      />
    </div>
  );
};

export default ChatWindow;
