import { useState, useRef, useCallback } from 'react';
import { useSocket } from '../../context/SocketContext';

const MessageInput = ({ onSend, recipientId, conversationId, disabled }) => {
  const [text, setText] = useState('');
  const { socket } = useSocket();
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  const emitTypingStop = useCallback(() => {
    if (isTypingRef.current) {
      socket?.emit('typing:stop', { conversationId, recipientId });
      isTypingRef.current = false;
    }
  }, [socket, conversationId, recipientId]);

  const handleChange = (e) => {
    setText(e.target.value);

    if (!isTypingRef.current) {
      socket?.emit('typing:start', { conversationId, recipientId });
      isTypingRef.current = true;
    }

    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(emitTypingStop, 1500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    clearTimeout(typingTimerRef.current);
    emitTypingStop();
    setText('');

    await onSend(trimmed);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="message-input-bar">
      <form onSubmit={handleSubmit} className="message-input-form">
        <textarea
          className="message-textarea"
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message"
          rows={1}
          disabled={disabled}
          maxLength={5000}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!text.trim() || disabled}
          title="Send message"
        >
          ➤
        </button>
      </form>
    </div>
  );
};

export default MessageInput;
