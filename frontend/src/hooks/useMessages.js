import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/axiosInstance';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

const useMessages = (conversationId) => {
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, hasMore: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { socket } = useSocket();
  const { user } = useAuth();
  // Guard against duplicate socket events
  const messageIds = useRef(new Set());

  const fetchMessages = useCallback(async (page = 1) => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/messages/${conversationId}?page=${page}`);
      if (page === 1) {
        messageIds.current = new Set(data.messages.map((m) => m._id));
        setMessages(data.messages);
      } else {
        // Prepend older messages
        setMessages((prev) => {
          const newMsgs = data.messages.filter((m) => !messageIds.current.has(m._id));
          newMsgs.forEach((m) => messageIds.current.add(m._id));
          return [...newMsgs, ...prev];
        });
      }
      setPagination(data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  const loadMore = useCallback(() => {
    if (pagination.hasMore && !loading) {
      fetchMessages(pagination.page + 1);
    }
  }, [fetchMessages, pagination, loading]);

  // Handle incoming real-time messages
  useEffect(() => {
    if (!socket || !conversationId) return;

    const handleNewMessage = ({ message, conversationId: incomingConvId }) => {
      if (incomingConvId !== conversationId) return;
      if (messageIds.current.has(message._id)) return; // Deduplicate
      messageIds.current.add(message._id);
      setMessages((prev) => [...prev, message]);

      // Acknowledge delivery
      if (message.senderId._id !== user._id) {
        socket.emit('message:delivered', {
          messageId: message._id,
          senderId: message.senderId._id,
        });
      }
    };

    const handleStatusUpdate = ({ messageId, status }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, status } : m))
      );
    };

    const handleRead = ({ conversationId: convId }) => {
      if (convId !== conversationId) return;
      setMessages((prev) => prev.map((m) => (m.status !== 'read' ? { ...m, status: 'read' } : m)));
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:status', handleStatusUpdate);
    socket.on('message:read', handleRead);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:status', handleStatusUpdate);
      socket.off('message:read', handleRead);
    };
  }, [socket, conversationId, user._id]);

  // Reload messages when conversation changes
  useEffect(() => {
    messageIds.current = new Set();
    setMessages([]);
    fetchMessages(1);
  }, [conversationId, fetchMessages]);

  return { messages, pagination, loading, error, loadMore, refetch: () => fetchMessages(1) };
};

export default useMessages;
