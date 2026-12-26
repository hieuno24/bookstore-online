import { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import {
  BookOpen,
  Store,
  ShoppingCart,
  LogOut,
  User,
  Sun,
  Moon,
  Search,
  Bell,
  Sparkles,
  Package,
  Gift,
  UserCheck,
  Briefcase,
  ShoppingBag,
  Ticket,
  ChevronRight,
  Heart,
  Star,
  Quote,
  Bookmark,
  Award,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import BookDetailPage from './pages/BookDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import ProfilePage from './pages/ProfilePage';
import AdminBooksPage from './pages/AdminBooksPage';
import AdminVouchersPage from './pages/AdminVouchersPage';
import BecomeSellerPage from './pages/BecomeSellerPage';
import SellerDashboardPage from './pages/SellerDashboardPage';
import AdminSellerRequestsPage from './pages/AdminSellerRequestsPage';
import ChatbotWidget from './components/ChatbotWidget';
import {
  getActivePromoCatalog,
  NOON_PROMO_POOL,
  getTodayDateKey,
  getDefaultNotifications,
} from './utils/promoUtils';
import './App.css';
import Footer from './components/Footer';

const IMAGE_BASE = (import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads').replace(/\/$/, '');

const BOOK_QUOTES = [
  {
    text: '“Một cuốn sách hay cho ta một điều tốt, một người bạn tốt cho ta một điều hay.”',
    author: 'Gustav Le Bon',
  },
  {
    text: '“Đọc sách không chỉ để tích lũy tri thức, mà còn để thắp sáng tâm hồn.”',
    author: 'BookStore Quote',
  },
  {
    text: '“Việc đọc rất quan trọng. Nếu bạn biết cách đọc, cả thế giới sẽ mở ra cho bạn.”',
    author: 'Barack Obama',
  },
];

function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl) return '';
  if (avatarUrl.startsWith('http')) return avatarUrl;
  return `${IMAGE_BASE}${avatarUrl.replace(/^\/uploads/, '')}`;
}

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
}

function AdminRoute({ children }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/login" />;
}

function SellerRoute({ children }) {
  const { user } = useAuth();
  const allowed = user && (user.role === 'ROLE_SELLER' || user.role === 'ROLE_ADMIN');
  return allowed ? children : <Navigate to="/become-seller" />;
}

function AppContent() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isLoginPage = location.pathname === '/login';
  const showSidePanels = Boolean(user) && location.pathname === '/';
  const [quoteIdx, setQuoteIdx] = useState(0);

  const accountKey = user?.username || 'guest';
  const cartStorageKey = `bookstore_cart_${accountKey}`;
  const loadedCartOwnerRef = useRef(accountKey);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(`bookstore_cart_${user?.username || 'guest'}`);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [navSearch, setNavSearch] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const notifRef = useRef(null);
  const accountMenuRef = useRef(null);
  const [notifications, setNotifications] = useState([]);

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');

  // Nạp giỏ hàng khi đổi tài khoản & tự gộp giỏ hàng tạm của khách nếu vừa đăng nhập
  useEffect(() => {
    try {
      const rawUserCart = JSON.parse(localStorage.getItem(cartStorageKey) || '[]');
      const savedUserCart = Array.isArray(rawUserCart) ? rawUserCart : [];

      if (accountKey !== 'guest') {
        const rawGuestCart = JSON.parse(localStorage.getItem('bookstore_cart_guest') || '[]');
        const guestCart = Array.isArray(rawGuestCart) ? rawGuestCart : [];

        if (guestCart.length > 0) {
          const merged = [...savedUserCart];
          for (const gItem of guestCart) {
            const idx = merged.findIndex((i) => i.id === gItem.id);
            if (idx >= 0) {
              const maxStock =
                merged[idx].stock !== undefined && merged[idx].stock !== null
                  ? Number(merged[idx].stock)
                  : Infinity;
              merged[idx] = {
                ...merged[idx],
                quantity: Math.min(maxStock, merged[idx].quantity + gItem.quantity),
              };
            } else {
              merged.push(gItem);
            }
          }
          localStorage.removeItem('bookstore_cart_guest');
          loadedCartOwnerRef.current = accountKey;
          setCart(merged);
          return;
        }
      }

      loadedCartOwnerRef.current = accountKey;
      setCart(savedUserCart);
    } catch {
      loadedCartOwnerRef.current = accountKey;
      setCart([]);
    }
  }, [accountKey, cartStorageKey]);

  // Tự động lưu giỏ hàng vào localStorage mỗi khi thay đổi
  useEffect(() => {
    if (loadedCartOwnerRef.current !== accountKey) return;
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
  }, [cart, cartStorageKey, accountKey]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotif(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isSellerOrAdmin = user?.role === 'ROLE_SELLER' || user?.role === 'ROLE_ADMIN';

  useEffect(() => {
    const notifStorageKey = `bookstore_notifs_${accountKey}`;
    const noonStorageKey = `bookstore_noon_drop_${accountKey}`;

    const syncNotificationsAndOrders = async () => {
      let currentList = [];
      try {
        const saved = localStorage.getItem(notifStorageKey);
        currentList = saved ? JSON.parse(saved) : getDefaultNotifications();
      } catch {
        currentList = getDefaultNotifications();
      }

      const now = new Date();
      const todayKey = getTodayDateKey();
      const lastDropDate = localStorage.getItem(noonStorageKey);
      const activeCatalog = getActivePromoCatalog();

      if (now.getHours() >= 12 && lastDropDate !== todayKey) {
        const availableNoonPool = NOON_PROMO_POOL.filter((code) => Boolean(activeCatalog[code]));
        const randomCode =
          availableNoonPool[Math.floor(Math.random() * availableNoonPool.length)] ||
          NOON_PROMO_POOL[0];
        const promoInfo = activeCatalog[randomCode] || {
          code: randomCode,
          value: 15,
          title: `Quà 12h trưa: Mã ${randomCode}!`,
        };

        const newNoonNotif = {
          id: `noon-${todayKey}`,
          code: randomCode,
          title: promoInfo.title,
          desc: `Quà tặng 12h trưa dành riêng cho ${user ? user.username : 'bạn'}! Bấm để dùng mã ${randomCode}.`,
          tagText: `Nhận mã ${randomCode} (-${promoInfo.value}%) →`,
          tagColor: 'rose',
          isNoonGift: true,
          read: false,
        };

        currentList = [newNoonNotif, ...currentList];
        localStorage.setItem(noonStorageKey, todayKey);
        localStorage.setItem(`bookstore_today_noon_code_${accountKey}`, randomCode);
      }

      if (isSellerOrAdmin) {
        try {
          const token =
            localStorage.getItem('token') ||
            localStorage.getItem('accessToken') ||
            JSON.parse(localStorage.getItem('user') || '{}')?.accessToken ||
            '';
          if (token) {
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'}/seller/dashboard`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              const data = await res.json();
              const orders = data.orders || [];
              const existingIds = new Set(currentList.map((n) => n.id));
              const newOrderNotifs = [];
              const pctLabel = data.isAdmin ? '100%' : '90%';

              for (const ord of orders) {
                const notifId = `seller-order-${ord.orderItemId || `${ord.orderCode}-${ord.bookId}`}`;
                if (!existingIds.has(notifId)) {
                  newOrderNotifs.push({
                    id: notifId,
                    type: 'SELLER_ORDER',
                    title: `🛒 Đơn hàng mới #${ord.orderCode}`,
                    desc: `Khách ${ord.receiverName} (${ord.receiverPhone}) đã đặt ${ord.quantity}x "${ord.bookTitle}". Thu về +${Number(ord.sellerIncome || 0).toLocaleString('vi-VN')}đ (${pctLabel}).`,
                    tagText: 'Xem thông tin người mua trong Kênh người bán →',
                    tagColor: 'emerald',
                    read: false,
                  });
                }
              }

              if (newOrderNotifs.length > 0) {
                currentList = [...newOrderNotifs, ...currentList];
              }
            }
          }
        } catch (err) {
          console.error(err);
        }
      }

      localStorage.setItem(notifStorageKey, JSON.stringify(currentList));
      setNotifications(currentList);
    };

    syncNotificationsAndOrders();
    const timer = setInterval(syncNotificationsAndOrders, 10000);
    return () => clearInterval(timer);
  }, [accountKey, user, isSellerOrAdmin]);

  const handleToggleNotif = () => {
    const nextOpen = !showNotif;
    setShowNotif(nextOpen);
    setShowAccountMenu(false);

    if (nextOpen && notifications.some((n) => !n.read)) {
      const updated = notifications.map((n) => ({ ...n, read: true }));
      setNotifications(updated);
      localStorage.setItem(`bookstore_notifs_${accountKey}`, JSON.stringify(updated));
    }
  };

  const handleSelectNotif = (item) => {
    setShowNotif(false);
    if (item.type === 'SELLER_ORDER') {
      navigate('/seller/dashboard');
      return;
    }
    if (item.code) {
      localStorage.setItem('pendingPromo', item.code);
      navigator.clipboard?.writeText(item.code);
    }
    navigate('/checkout');
  };

  const handleAddToCart = (book) => {
    const availableStock =
      book.stock !== undefined && book.stock !== null ? Number(book.stock) : Infinity;

    if (availableStock <= 0) {
      alert(`Sách "${book.title}" hiện đã hết hàng!`);
      return;
    }

    const unitPrice = Number(book.discountPrice || book.price);
    setCart((prev) => {
      const found = prev.find((i) => i.id === book.id);
      if (found) {
        if (found.quantity + 1 > availableStock) {
          alert(`Kho chỉ còn tối đa ${availableStock} cuốn "${book.title}"!`);
          return prev;
        }
        return prev.map((i) =>
          i.id === book.id ? { ...i, quantity: i.quantity + 1, stock: availableStock } : i
        );
      }
      return [
        ...prev,
        { id: book.id, title: book.title, unitPrice, quantity: 1, stock: availableStock },
      ];
    });
  };

  const handleNavSearch = (e) => {
    e.preventDefault();
    navigate(`/?q=${encodeURIComponent(navSearch.trim())}`);
  };

  const totalItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayName = user?.fullName || user?.username || 'Tài khoản';
  const avatarLetter = displayName.trim().charAt(0).toUpperCase();
  const avatarSrc = resolveAvatarUrl(user?.avatarUrl);
  const roleLabel = isAdmin
    ? 'Quản trị viên'
    : user?.role === 'ROLE_SELLER'
      ? 'Người bán'
      : 'Thành viên';
  const currentQuote = BOOK_QUOTES[quoteIdx];

  return (
    <div className="app-wrapper">
      <header className="navbar">
        <Link to="/" className="logo" onClick={() => setNavSearch('')}>
          <span className="logo-icon">
            <BookOpen size={20} />
          </span>
          BookStore
        </Link>

        <form className="nav-search" onSubmit={handleNavSearch}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Tìm nhanh sách, tác giả..."
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
          />
        </form>

        <nav className="nav-links nav-links-right">
          <Link to="/" className="nav-item">
            <Store size={16} /> Cửa hàng
          </Link>

          <Link to="/checkout" className="nav-item nav-cart">
            <ShoppingCart size={16} /> Giỏ hàng
            <span className="cart-badge">{totalItems}</span>
          </Link>

          {user && !isSellerOrAdmin && (
            <Link to="/become-seller" className="nav-item">
              <Briefcase size={16} /> Đăng ký bán
            </Link>
          )}

          {isSellerOrAdmin && (
            <Link to="/seller/dashboard" className="nav-item nav-admin">
              <Store size={16} /> Kênh bán
            </Link>
          )}

          {isAdmin && (
            <Link to="/admin/seller-requests" className="nav-item nav-admin">
              <UserCheck size={16} /> Duyệt bán
            </Link>
          )}

          <div className="notif-wrapper" ref={notifRef}>
            <button
              type="button"
              className="nav-circle-btn"
              title="Thông báo đơn hàng & Ưu đãi"
              onClick={handleToggleNotif}
            >
              <Bell size={17} />
              {unreadCount > 0 && <span className="notif-dot">{unreadCount}</span>}
            </button>

            {showNotif && (
              <div className="notif-dropdown">
                <div className="notif-header">
                  <strong>Thông báo ({notifications.length})</strong>
                  <span>{isSellerOrAdmin ? 'Đơn hàng & Ưu đãi' : 'Quà 12h trưa mỗi ngày'}</span>
                </div>

                <div className="notif-list-scroll">
                  {notifications.map((item) => (
                    <div
                      key={item.id}
                      className="notif-item clickable"
                      onClick={() => handleSelectNotif(item)}
                    >
                      {item.type === 'SELLER_ORDER' ? (
                        <ShoppingBag size={18} color="#4f46e5" style={{ flexShrink: 0, marginTop: 2 }} />
                      ) : item.isNoonGift ? (
                        <Gift size={18} color="#e11d48" style={{ flexShrink: 0, marginTop: 2 }} />
                      ) : item.code === 'FREESHIP' ? (
                        <Package size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      ) : (
                        <Sparkles size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
                      )}

                      <div style={{ flex: 1 }}>
                        <strong>{item.title}</strong>
                        <p>{item.desc}</p>
                        <span className={`notif-action-tag ${item.tagColor || ''}`}>
                          {item.tagText}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <Link
                  to={isSellerOrAdmin ? '/seller/dashboard' : '/checkout'}
                  className="notif-footer-link"
                  onClick={() => setShowNotif(false)}
                >
                  {isSellerOrAdmin ? 'Mở Kênh người bán →' : 'Xem giỏ hàng & Lịch sử đơn hàng →'}
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className="nav-circle-btn theme-toggle-btn"
            onClick={() => setDarkMode(!darkMode)}
            title={darkMode ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
          >
            {darkMode ? <Sun size={17} color="#fbbf24" /> : <Moon size={17} />}
          </button>

          <div className="nav-auth-slot">
            {user ? (
              <div className="account-menu-wrapper" ref={accountMenuRef}>
                <button
                  type="button"
                  className="account-trigger-btn"
                  onClick={() => {
                    setShowAccountMenu((prev) => !prev);
                    setShowNotif(false);
                  }}
                >
                  {avatarSrc ? (
                    <img src={avatarSrc} alt={displayName} className="account-avatar-img" />
                  ) : (
                    <span className="account-avatar-fallback">{avatarLetter}</span>
                  )}
                  <span className="account-trigger-label">Tài khoản</span>
                </button>

                {showAccountMenu && (
                  <div className="account-dropdown">
                    <Link
                      to="/profile"
                      className="account-dropdown-header"
                      onClick={() => setShowAccountMenu(false)}
                    >
                      {avatarSrc ? (
                        <img src={avatarSrc} alt={displayName} className="account-dropdown-avatar" />
                      ) : (
                        <span className="account-dropdown-avatar account-avatar-fallback">
                          {avatarLetter}
                        </span>
                      )}
                      <div className="account-dropdown-info">
                        <strong>{displayName}</strong>
                        <span>{roleLabel}</span>
                      </div>
                      <ChevronRight size={16} color="#94a3b8" />
                    </Link>

                    <div className="account-dropdown-list">
                      <Link
                        to="/profile"
                        className="account-dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <User size={16} /> Hồ sơ &amp; ảnh đại diện
                      </Link>
                      <Link
                        to="/checkout"
                        className="account-dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Package size={16} /> Đơn hàng của tôi
                      </Link>
                      <Link
                        to="/profile?tab=wishlist"
                        className="account-dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Heart size={16} /> Sản phẩm yêu thích
                      </Link>
                      <Link
                        to="/profile?tab=reviews"
                        className="account-dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Star size={16} /> Nhận xét của tôi
                      </Link>

                      {isSellerOrAdmin ? (
                        <>
                          <Link
                            to="/seller/dashboard"
                            className="account-dropdown-item"
                            onClick={() => setShowAccountMenu(false)}
                          >
                            <Store size={16} /> Kênh bán
                          </Link>
                          <Link
                            to="/admin/books"
                            className="account-dropdown-item"
                            onClick={() => setShowAccountMenu(false)}
                          >
                            <BookOpen size={16} /> Kho sách
                          </Link>
                          <Link
                            to="/admin/vouchers"
                            className="account-dropdown-item"
                            onClick={() => setShowAccountMenu(false)}
                          >
                            <Ticket size={16} /> Voucher của shop
                          </Link>
                        </>
                      ) : (
                        <Link
                          to="/become-seller"
                          className="account-dropdown-item"
                          onClick={() => setShowAccountMenu(false)}
                        >
                          <Briefcase size={16} /> Đăng ký bán hàng
                        </Link>
                      )}
                    </div>

                    <div className="account-dropdown-footer">
                      <button
                        type="button"
                        className="account-dropdown-item account-logout-btn"
                        onClick={() => {
                          setShowAccountMenu(false);
                          logout();
                        }}
                      >
                        <LogOut size={16} /> Đăng xuất
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="nav-item nav-login">
                <User size={15} /> Đăng nhập
              </Link>
            )}
          </div>
        </nav>
      </header>

      <div
        className={
          isLoginPage
            ? 'app-body-fullscreen'
            : showSidePanels
              ? 'app-body-with-panels'
              : 'app-body-default'
        }
      >
        {showSidePanels && (
          <aside className="login-side-panel left is-on app-sticky-panel">
            <div className="side-panel-glow top" />
            <div className="side-panel-glow bottom" />

            <div className="login-side-inner">
              <span className="login-side-badge">
                <Bookmark size={12} /> GÓC ĐỌC SÁCH
              </span>

              <div className="login-side-icon">
                <Quote size={22} />
              </div>

              <h4>LỜI HAY MỖI NGÀY</h4>

              <div className="quote-box">
                <p>{currentQuote.text}</p>
                <span>— {currentQuote.author}</span>
              </div>

              <button
                type="button"
                className="side-mini-action"
                onClick={() => setQuoteIdx((prev) => (prev + 1) % BOOK_QUOTES.length)}
                title="Xem câu trích dẫn khác"
              >
                <RefreshCw size={13} /> Đổi trích dẫn
              </button>

              <div className="side-stats-pill">
                <BookOpen size={13} /> 500+ Đầu sách hay
              </div>
            </div>
          </aside>
        )}

        <main className={isLoginPage ? 'login-main-fullscreen' : 'container'}>
          <Routes>
            <Route path="/" element={<HomePage onAddToCart={handleAddToCart} />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/books/:id"
              element={<BookDetailPage onAddToCart={handleAddToCart} />}
            />
            <Route
              path="/checkout"
              element={<CheckoutPage cart={cart} setCart={setCart} />}
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route path="/become-seller" element={<BecomeSellerPage />} />
            <Route
              path="/seller/dashboard"
              element={
                <SellerRoute>
                  <SellerDashboardPage />
                </SellerRoute>
              }
            />
            <Route
              path="/admin/books"
              element={
                <SellerRoute>
                  <AdminBooksPage />
                </SellerRoute>
              }
            />
            <Route
              path="/admin/vouchers"
              element={
                <SellerRoute>
                  <AdminVouchersPage />
                </SellerRoute>
              }
            />
            <Route
              path="/admin/seller-requests"
              element={
                <AdminRoute>
                  <AdminSellerRequestsPage />
                </AdminRoute>
              }
            />
          </Routes>
        </main>

        {showSidePanels && (
          <aside className="login-side-panel right is-on app-sticky-panel">
            <div className="side-panel-glow top" />
            <div className="side-panel-glow bottom" />

            <div className="login-side-inner">
              <span className="login-side-badge amber">
                <Award size={12} /> HỘI VIÊN
              </span>

              <div className="login-side-icon warm">
                <Gift size={22} />
              </div>

              <h4>ĐẶC QUYỀN THÀNH VIÊN</h4>

              <ul className="member-perk-list">
                <li>
                  <Heart size={13} /> Lưu tủ sách yêu thích
                </li>
                <li>
                  <Sparkles size={13} /> Săn mã 12h trưa tới 50%
                </li>
                <li>
                  <ShieldCheck size={13} /> Theo dõi đơn &amp; VietQR
                </li>
              </ul>

              <button
                type="button"
                className="side-register-btn"
                onClick={() => navigate('/profile?tab=wishlist')}
              >
                <Heart size={14} /> Tủ sách yêu thích
              </button>
            </div>
          </aside>
        )}
      </div>

      {!isLoginPage && <Footer />}

      <ChatbotWidget />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}