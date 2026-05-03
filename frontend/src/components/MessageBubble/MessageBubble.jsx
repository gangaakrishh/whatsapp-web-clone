import { formatMessageTime } from '../../utils/dateUtils';

const StatusTick = ({ status }) => {
  if (status === 'sent')
    return <span className="msg-tick sent" title="Sent">✓</span>;
  if (status === 'delivered')
    return <span className="msg-tick delivered" title="Delivered">✓✓</span>;
  if (status === 'read')
    return <span className="msg-tick read" title="Read">✓✓</span>;
  return null;
};

const MessageBubble = ({ message, isOwn }) => {
  return (
    <div className={`message-wrapper ${isOwn ? 'own' : 'other'}`}>
      <div className={`message-bubble ${isOwn ? 'bubble-sent' : 'bubble-received'}`}>
        <p className="message-text">{message.content}</p>
        <div className="message-meta">
          <span className="message-time">{formatMessageTime(message.createdAt)}</span>
          {isOwn && <StatusTick status={message.status} />}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
