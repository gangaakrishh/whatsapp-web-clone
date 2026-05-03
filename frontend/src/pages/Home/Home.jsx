import { useState } from 'react';
import ChatList from '../../components/ChatList/ChatList';
import ChatWindow from '../../components/ChatWindow/ChatWindow';

const Home = () => {
  const [activeConversation, setActiveConversation] = useState(null);

  return (
    <div className="home-layout">
      <ChatList
        activeConversationId={activeConversation?._id}
        onSelectConversation={setActiveConversation}
      />
      <ChatWindow conversation={activeConversation} />
    </div>
  );
};

export default Home;
