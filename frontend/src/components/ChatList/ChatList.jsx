import { useState, useEffect, useCallback } from 'react';
import api from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { formatConversationTime } from '../../utils/dateUtils';

const Avatar = ({ name, size = 40 }) => {
  const colors = ['#128C7E', '#25D366', '#075E54', '#34B7F1', '#ECE5DD'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%', background: color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 600, fontSize: size * 0.4, flexShrink: 0,
      }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
};

const ChatList = ({ activeConversationId, onSelectConversation }) => {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data.conversations);
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/users');
      setUsers(data.users);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  useEffect(() => { fetchConversations(); }, [fetchConversations]);

  // Real-time: update last message preview on new message
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ message, conversationId }) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversationId);
        
        // If the conversation isn't in our list yet (e.g., first message from a new user),
        // we need to fetch the full conversation details from the server.
        if (!exists) {
          fetchConversations();
          return prev;
        }

        const updated = prev.map((c) =>
          c._id === conversationId
            ? { ...c, lastMessage: message, lastActivity: message.createdAt }
            : c
        );
        // Sort by latest activity
        return updated.sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity));
      });
    };

    const handleUserOnline = ({ userId, isOnline, lastSeen }) => {
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          participants: c.participants.map((p) =>
            p._id === userId ? { ...p, isOnline, lastSeen } : p
          ),
        }))
      );
    };

    socket.on('message:new', handleNewMessage);
    socket.on('user:online', handleUserOnline);
    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('user:online', handleUserOnline);
    };
  }, [socket]);

  const startConversation = async (recipientId) => {
    try {
      const { data } = await api.post('/conversations', { recipientId });
      setShowNewChat(false);
      onSelectConversation(data.conversation);
      setConversations((prev) => {
        const exists = prev.find((c) => c._id === data.conversation._id);
        if (exists) return prev;
        return [data.conversation, ...prev];
      });
    } catch (err) {
      console.error('Failed to start conversation:', err);
    }
  };

  const getOtherParticipant = (conversation) =>
    conversation.participants.find((p) => p._id !== user._id);

  const filteredConversations = conversations.filter((c) => {
    const other = getOtherParticipant(c);
    return other?.username.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <aside className="chat-list">
      {/* Header */}
      <div className="chat-list-header">
        <div className="chat-list-header-left">
          <Avatar name={user.username} size={38} />
          <span className="current-username">{user.username}</span>
        </div>
        <div className="chat-list-header-actions">
          <button className="icon-btn" title="Logout" onClick={logout}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
              <path d="M10 2v2H5v16h5v2H3V2h7zm10.59 11H9v-2h11.59l-3.3-3.3 1.42-1.42L23.41 12l-4.7 4.72-1.42-1.42 3.3-3.3z"></path>
            </svg>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="search-bar">
        <div className="search-input-container">
          <input
            type="text"
            placeholder="Search or start new chat"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => { setShowNewChat(true); fetchUsers(); }}
          />
        </div>
      </div>

      {/* New Chat Panel */}
      {showNewChat && (
        <div className="new-chat-panel">
          <div className="new-chat-header">
            <button className="back-btn" onClick={() => setShowNewChat(false)}>←</button>
            <span>New Chat</span>
          </div>
          <div className="user-list">
            {users.map((u) => (
              <div key={u._id} className="user-list-item" onClick={() => startConversation(u._id)}>
                <Avatar name={u.username} />
                <div className="user-info">
                  <span className="user-name">{u.username}</span>
                  <span className="user-status">{u.isOnline ? 'Online' : 'Offline'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Conversations */}
      <div className="conversations-list">
        {loading && <div className="list-loading">Loading chats...</div>}
        {!loading && filteredConversations.length === 0 && (
          <div className="empty-list">
            {search ? 'No chats found' : 'No conversations yet. Start a new chat!'}
          </div>
        )}
        {filteredConversations.map((conversation) => {
          const other = getOtherParticipant(conversation);
          if (!other) return null;
          const isActive = conversation._id === activeConversationId;

          return (
            <div
              key={conversation._id}
              className={`conversation-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectConversation(conversation)}
            >
              <div className="conv-avatar-wrap">
                <Avatar name={other.username} />
                {other.isOnline && <span className="online-dot" />}
              </div>
              <div className="conv-details">
                <div className="conv-top">
                  <span className="conv-name">{other.username}</span>
                  <span className="conv-time">
                    {conversation.lastActivity
                      ? formatConversationTime(conversation.lastActivity)
                      : ''}
                  </span>
                </div>
                <div className="conv-bottom">
                  <span className="conv-preview">
                    {conversation.lastMessage?.content || 'No messages yet'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

export default ChatList;
