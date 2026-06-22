// pages/livechat/LiveChatPage.jsx — Panel de Live Chat para handoff humano
import { MessageSquare, Headphones } from 'lucide-react';
export default function LiveChatPage() {
  return (
    <div className="animate-in">
      <h1 style={{ marginBottom: 8 }}>Live Chat</h1>
      <p className="text-secondary" style={{ marginBottom: 24 }}>Panel de atención humana en tiempo real</p>
      <div className="empty-state card" style={{ minHeight: 300 }}>
        <Headphones size={60} />
        <h3>Panel de Live Chat</h3>
        <p>Aquí aparecerán las conversaciones que requieran atención humana.<br/>
        Cuando un cliente solicite hablar con una persona, recibirás una notificación aquí.</p>
      </div>
    </div>
  );
}
