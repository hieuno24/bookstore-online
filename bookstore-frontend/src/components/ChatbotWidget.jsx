import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Send,
  X,
  Sparkles,
  RotateCcw,
  BookOpen,
  MessageCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';

const QUICK_QUESTIONS = [
  'Gợi ý sách hay',
  'Các thể loại sách',
  'Mã giảm giá hôm nay',
  'Phí giao hàng & thanh toán',
  'Hướng dẫn đặt hàng',
];

const INITIAL_MESSAGES = [
  {
    sender: 'bot',
    text: 'Xin chào! 👋 Mình là trợ lý ảo của BookStore. Bạn cần tìm sách, hỏi về ưu đãi hay hướng dẫn đặt hàng hãy nhắn cho mình nhé!',
    books: [],
  },
];

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const imgBase = import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads';

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const sendMessage = async (textToSend) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await axiosClient.post('/chat', { message: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: res.data.reply,
          books: res.data.books || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: 'Hiện kết nối tới máy chủ đang gián đoạn. Bạn vui lòng kiểm tra lại server Backend (cổng 8080) nhé!',
          books: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="chatbot-container">
      {/* Cửa sổ chat */}
      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <div className="chatbot-header-info">
              <div className="chatbot-avatar">
                <Bot size={22} />
              </div>
              <div>
                <h4>Trợ lý BookStore</h4>
                <span className="chatbot-status">
                  <i className="status-dot" /> Trực tuyến • Hỗ trợ 24/7
                </span>
              </div>
            </div>
            <div className="chatbot-header-actions">
              <button
                type="button"
                title="Làm mới cuộc trò chuyện"
                onClick={() => setMessages(INITIAL_MESSAGES)}
              >
                <RotateCcw size={15} />
              </button>
              <button type="button" title="Thu nhỏ" onClick={() => setIsOpen(false)}>
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="chatbot-body">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-msg-row ${m.sender}`}>
                {m.sender === 'bot' && (
                  <div className="chat-mini-avatar">
                    <Sparkles size={13} />
                  </div>
                )}
                <div className="chat-bubble-wrap">
                  <div className={`chat-bubble ${m.sender}`}>{m.text}</div>

                  {/* Thẻ gợi ý sách bấm xem chi tiết ngay trong khung chat */}
                  {m.books && m.books.length > 0 && (
                    <div className="chat-book-list">
                      {m.books.map((b) => (
                        <Link
                          key={b.id}
                          to={`/books/${b.id}`}
                          className="chat-book-card"
                          onClick={() => setIsOpen(false)}
                        >
                          <img
                            src={
                              b.imageUrl
                                ? `${imgBase}/${b.imageUrl}`
                                : 'https://placehold.co/60x80?text=Book'
                            }
                            alt={b.title}
                          />
                          <div className="chat-book-info">
                            <strong>{b.title}</strong>
                            <span>{b.author}</span>
                            <div className="chat-book-bottom">
                              <b>{Number(b.price).toLocaleString('vi-VN')} ₫</b>
                              <small>Còn {b.stock}</small>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="chat-msg-row bot">
                <div className="chat-mini-avatar">
                  <Sparkles size={13} />
                </div>
                <div className="chat-bubble bot typing-dots">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Các nút gợi ý câu hỏi nhanh */}
          <div className="chatbot-suggestions">
            {QUICK_QUESTIONS.map((q) => (
              <button key={q} type="button" onClick={() => sendMessage(q)}>
                {q}
              </button>
            ))}
          </div>

          <form className="chatbot-input-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Nhập câu hỏi hoặc tên sách cần tìm..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={!input.trim() || loading} title="Gửi">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Nút bong bóng mở Chatbot ở góc dưới bên phải */}
      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setIsOpen(!isOpen)}
        title="Trò chuyện với trợ lý BookStore"
      >
        {isOpen ? (
          <X size={24} />
        ) : (
          <>
            <MessageCircle size={24} />
            <span className="chatbot-fab-label">
              <BookOpen size={14} /> Hỏi trợ lý
            </span>
          </>
        )}
      </button>
    </div>
  );
}