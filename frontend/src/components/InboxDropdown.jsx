import { useState, useEffect } from 'react';
import { Trash2, Mail, MailOpen } from 'lucide-react';
import { useConfirm } from '../context/ConfirmContext';
import { useInbox } from '../context/InboxContext';
import { API_URL } from '../config';
import '../styles/InboxDropdown.css';

export default function InboxDropdown({ isOpen, onClose, onMessageClick }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const { showConfirm } = useConfirm();
  const { refreshUnreadCount } = useInbox();

  useEffect(() => {
    if (isOpen) fetchMessages();
  }, [isOpen]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/inbox`, {
        credentials: 'include'
      });
      const data = await response.json();
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMessageClick = async (message) => {

    if (!message.isRead) {
      try {
        await fetch(`${API_URL}/inbox/${message._id}/read`, {
          method: 'PATCH',
          credentials: 'include'
        });

        setMessages(prev => prev.map(msg =>
          msg._id === message._id ? { ...msg, isRead: true, readAt: new Date() } : msg
        ));

        refreshUnreadCount();
      } catch (error) {
        console.error('Error marking message as read:', error);
      }
    }

    onMessageClick(message);
    onClose();
  };

  const handleDeleteMessage = async (messageId, e) => {
    e.stopPropagation();

    const confirmed = await showConfirm({
      title: "Delete Message",
      message: "Are you sure you want to delete this message? This action cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
      type: "danger"
    });

    if (!confirmed) {
      return;
    }

    try {
      await fetch(`${API_URL}/inbox/${messageId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      setMessages(prev => prev.filter(msg => msg._id !== messageId));

      // Refresh unread count after deleting message
      refreshUnreadCount();
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const handleDeleteAll = async () => {
    if (messages.length === 0) return;

    const confirmed = await showConfirm({
      title: "Delete All Messages",
      message: "Are you sure you want to delete all messages? This action cannot be undone.",
      confirmText: "Delete All",
      cancelText: "Cancel",
      type: "danger"
    });

    if (!confirmed) return;

    try {
      await fetch(`${API_URL}/inbox`, {
        method: 'DELETE',
        credentials: 'include'
      });
      setMessages([]);
      refreshUnreadCount();
    } catch (error) {
      console.error('Error deleting all messages:', error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 24 * 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="nav-panel inbox-dropdown" id="nav-inbox">
      <div className="inbox-header">
        <h3>Inbox <span className="message-count">{messages.length}</span></h3>
        <div className="inbox-header-actions">
          {messages.length > 0 && (
            <button
              type="button" className="inbox-delete-all-btn"
              onClick={handleDeleteAll}
              aria-label="Delete all messages" title="Delete all messages"
            >
              <Trash2 size={13} />
              Delete all
            </button>
          )}
        </div>
      </div>

      <div className="inbox-messages">
        {loading ? (
          <div className="inbox-loading">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="inbox-empty">
            <Mail size={24} strokeWidth={1.6} />
            <p>No messages yet</p>
          </div>
        ) : (
          messages.map(message => (
            <div key={message._id} className={`inbox-message-item${message.isRead ? '' : ' unread'}`}>
              <button type="button" className="inbox-read" onClick={() => handleMessageClick(message)}>
                {message.isRead ? <MailOpen size={16} /> : <Mail size={16} aria-label="Unread" />}
                <span className="inbox-summary">
                  <span className="inbox-meta">{message.sender}<time>{formatDate(message.createdAt)}</time></span>
                  <strong>{message.title}</strong>
                  <span>{message.description}</span>
                </span>
              </button>
              <button type="button" className="delete-message-btn"
                onClick={event => handleDeleteMessage(message._id, event)}
                aria-label={`Delete ${message.title}`} title="Delete message">
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
