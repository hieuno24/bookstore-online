import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Heart,
  Search,
  ShoppingCart,
  Sparkles,
  BookOpen,
  Layers,
  Tag,
  User,
  Truck,
  ShieldCheck,
  Award,
  Flame,
  Gift,
  Star,
  Copy,
  Check,
  Zap,
  X,
  Store,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const BOOKS_PER_PAGE = 20;

// Chuẩn hóa tên gian hàng: Admin và BookStore Official là cùng 1 gian hàng chính thức
function normalizeShopName(rawName) {
  const cleaned = String(rawName || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'admin' || cleaned.toLowerCase() === 'bookstore official') {
    return 'BookStore Official';
  }
  return cleaned;
}

export default function HomePage({ onAddToCart }) {
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [selectedShop, setSelectedShop] = useState('');
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setKeyword(q);

    const shopParam = searchParams.get('shop');
    if (shopParam !== null) {
      setSelectedShop(normalizeShopName(shopParam));
      setTimeout(() => {
        document.getElementById('book-catalog')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [searchParams]);

  const [wishlistIds, setWishlistIds] = useState([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showSideBanners, setShowSideBanners] = useState(true);
  const { user } = useAuth();

  const imgBase = import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads';

  useEffect(() => {
    axiosClient.get('/categories').then((res) => setCategories(res.data));
  }, []);

  useEffect(() => {
    if (user) {
      axiosClient.get('/wishlists').then((res) => {
        setWishlistIds(res.data.map((item) => item.book.id));
      });
    } else {
      setWishlistIds([]);
      setOnlyFavorites(false);
    }
  }, [user]);

  useEffect(() => {
    const params = {};
    if (selectedCat) params.categoryId = selectedCat;
    if (keyword.trim()) params.keyword = keyword.trim();
    axiosClient.get('/books', { params }).then((res) => setBooks(res.data));
  }, [selectedCat, keyword]);

  // Quay về trang 1 mỗi khi thay đổi bộ lọc hoặc từ khóa tìm kiếm
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCat, selectedShop, keyword, onlyFavorites]);

  // Tổng hợp danh sách các Gian hàng (gộp admin vào BookStore Official)
  const availableShops = useMemo(() => {
    const map = new Map();
    for (const b of books) {
      const name = normalizeShopName(b.shopDisplayName);
      map.set(name, (map.get(name) || 0) + 1);
    }
    if (selectedShop && !map.has(selectedShop)) {
      map.set(selectedShop, 0);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [books, selectedShop]);

  const toggleWishlist = async (bookId) => {
    if (!user) {
      alert('Vui lòng đăng nhập để lưu sách yêu thích!');
      return;
    }
    await axiosClient.post(`/wishlists/${bookId}`);
    setWishlistIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText('SACHMOI30');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const scrollToBooks = () => {
    document.getElementById('book-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectShop = (shopName) => {
    const normalized = normalizeShopName(shopName);
    setSelectedShop((prev) => (prev === normalized ? '' : normalized));
    scrollToBooks();
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    scrollToBooks();
  };

  const displayedBooks = books.filter((b) => {
    if (onlyFavorites && !wishlistIds.includes(b.id)) return false;
    if (selectedShop) {
      const bShop = normalizeShopName(b.shopDisplayName);
      if (bShop !== selectedShop) return false;
    }
    return true;
  });

  // Phân trang 20 cuốn sách / trang
  const totalPages = Math.max(1, Math.ceil(displayedBooks.length / BOOKS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * BOOKS_PER_PAGE;
  const paginatedBooks = displayedBooks.slice(startIdx, startIdx + BOOKS_PER_PAGE);

  return (
    <div className="store-page-root">
      {/* --- BANNER TRÁI: KHUYẾN MÃI & MÃ GIẢM GIÁ --- */}
      {showSideBanners && (
        <aside className="side-banner left">
          <button
            type="button"
            className="side-banner-close"
            title="Ẩn banner"
            onClick={() => setShowSideBanners(false)}
          >
            <X size={13} />
          </button>
          <div className="side-shape circle-top" />
          <div className="side-shape circle-bottom" />

          <div className="side-banner-inner">
            <span className="side-tag">
              <Flame size={13} /> FLASH SALE
            </span>
            <div className="side-icon-box">
              <Sparkles size={26} color="#fde047" />
            </div>
            <h4>ƯU ĐÃI ĐỘC QUYỀN</h4>
            <div className="side-discount-box">
              <span>GIẢM ĐẾN</span>
              <strong>30%</strong>
            </div>
            <p>Áp dụng cho toàn bộ đầu sách mới trong tháng</p>

            <button
              type="button"
              className="side-code-btn"
              onClick={handleCopyCode}
              title="Bấm để sao chép mã"
            >
              {copiedCode ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedCode ? 'Đã chép mã!' : 'SACHMOI30'}</span>
            </button>

            <button type="button" className="side-cta-btn" onClick={scrollToBooks}>
              Săn sách ngay
            </button>
          </div>
        </aside>
      )}

      {/* --- BANNER PHẢI: FREESHIP & QUÀ TẶNG --- */}
      {showSideBanners && (
        <aside className="side-banner right">
          <button
            type="button"
            className="side-banner-close"
            title="Ẩn banner"
            onClick={() => setShowSideBanners(false)}
          >
            <X size={13} />
          </button>
          <div className="side-shape circle-top" />
          <div className="side-shape circle-bottom" />

          <div className="side-banner-inner">
            <span className="side-tag">
              <Gift size={13} /> QUÀ TẶNG
            </span>
            <div className="side-icon-box">
              <Truck size={26} color="#ffffff" />
            </div>
            <h4>MIỄN PHÍ VẬN CHUYỂN</h4>
            <div className="side-discount-box">
              <span>ĐƠN TỪ</span>
              <strong>150K</strong>
            </div>
            <p>Tặng kèm Bookmark thiết kế nghệ thuật cho mọi đơn hàng</p>

            <div className="side-perk-pill">
              <ShieldCheck size={13} /> Đổi trả 7 ngày
            </div>

            <button type="button" className="side-cta-btn" onClick={scrollToBooks}>
              Khám phá
            </button>
          </div>
        </aside>
      )}

      {/* --- DẢI THÔNG BÁO ƯU ĐÃI NỔI BẬT --- */}
      <div className="promo-strip">
        <span className="promo-strip-badge">
          <Zap size={14} /> HOT
        </span>
        <div className="promo-strip-items">
          <span>
            Nhập mã <strong>SACHMOI30</strong> giảm ngay 30%
          </span>
          <span className="dot">•</span>
          <span>
            <strong>Freeship</strong> toàn quốc cho đơn từ 150.000 ₫
          </span>
          <span className="dot">•</span>
          <span>Tặng Bookmark độc quyền kèm mỗi cuốn sách</span>
        </div>
      </div>

      {/* --- HERO BANNER CHÍNH --- */}
      <section className="hero-banner">
        <div className="hero-shape-1" />
        <div className="hero-shape-2" />
        <div className="hero-shape-3" />

        <div className="hero-content">
          <div className="hero-pill">
            <Sparkles size={15} /> Khám phá thế giới tri thức mỗi ngày
          </div>
          <h1>Không gian sách hay dành cho người yêu đọc</h1>
          <p>
            Tuyển chọn hàng trăm đầu sách Toán học, Văn học, Truyện tranh và Ngoại ngữ với
            nhiều ưu đãi hấp dẫn cùng dịch vụ giao hàng tận nơi.
          </p>
          <div className="hero-features">
            <span className="hero-feature-item">
              <ShieldCheck size={16} color="#fde68a" /> Sách bản quyền 100%
            </span>
            <span className="hero-feature-item">
              <Truck size={16} color="#fde68a" /> Giao nhanh toàn quốc
            </span>
            <button type="button" className="hero-cta-btn" onClick={scrollToBooks}>
              Mua sắm ngay
            </button>
          </div>
        </div>

        <div className="hero-visual">
          <div className="floating-book-card">
            <BookOpen size={36} color="#fde68a" style={{ margin: '0 auto' }} />
            <span>Đa dạng thể loại</span>
          </div>
          <div className="floating-book-card second">
            <Award size={36} color="#ffffff" style={{ margin: '0 auto' }} />
            <span>Đánh giá thực tế</span>
          </div>
        </div>
      </section>

      {/* --- 2 BANNER PHỤ DẠNG BENTO THU HÚT ÁNH NHÌN --- */}
      <div className="mini-banners-grid">
        <div className="mini-banner amber" onClick={scrollToBooks}>
          <div className="mini-banner-icon">
            <Flame size={24} color="#ffffff" />
          </div>
          <div>
            <span className="mini-banner-sub">BÁN CHẠY TUẦN NÀY</span>
            <h3>Tuyển tập Sách Tư Duy & Toán Học</h3>
            <p>Khơi nguồn sáng tạo, rèn luyện logic sắc bén mỗi ngày</p>
          </div>
        </div>

        <div className="mini-banner emerald" onClick={scrollToBooks}>
          <div className="mini-banner-icon">
            <Gift size={24} color="#ffffff" />
          </div>
          <div>
            <span className="mini-banner-sub">COMBO TIẾT KIM</span>
            <h3>Đọc Sách Cuối Tuần — Nhận Quà Xinh</h3>
            <p>Ưu đãi thêm khi đặt từ 2 cuốn sách thuộc bất kỳ thể loại nào</p>
          </div>
        </div>
      </div>

      {/* --- HỘP TÌM KIẾM VÀ THANH CHỌN NHANH THỂ LOẠI & GIAN HÀNG --- */}
      <div id="book-catalog" className="search-filter-box">
        <div className="toolbar">
          <div className="search-input-wrap">
            <Search size={18} />
            <input
              type="text"
              placeholder="Tìm theo tên sách hoặc tác giả..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>

          {user && (
            <button
              type="button"
              className={onlyFavorites ? 'btn-primary' : 'btn-secondary'}
              style={{ flex: 'none' }}
              onClick={() => setOnlyFavorites(!onlyFavorites)}
            >
              <Heart
                size={16}
                fill={onlyFavorites ? '#ffffff' : '#e11d48'}
                color={onlyFavorites ? '#ffffff' : '#e11d48'}
              />
              Yêu thích ({wishlistIds.length})
            </button>
          )}
        </div>

        {/* Lọc theo thể loại */}
        <div className="category-pills">
          <button
            type="button"
            className={`cat-pill ${selectedCat === '' ? 'active' : ''}`}
            onClick={() => setSelectedCat('')}
          >
            <Layers size={14} /> Tất cả thể loại
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-pill ${String(selectedCat) === String(c.id) ? 'active' : ''}`}
              onClick={() => setSelectedCat(c.id)}
            >
              <Tag size={14} /> {c.name}
            </button>
          ))}
        </div>

        {/* Lọc theo Gian hàng (Shop Storefront) */}
        {availableShops.length > 0 && (
          <div
            className="category-pills"
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: '1px dashed #e2e8f0',
            }}
          >
            <button
              type="button"
              className={`cat-pill ${selectedShop === '' ? 'active' : ''}`}
              onClick={() => setSelectedShop('')}
            >
              <Store size={14} /> Tất cả gian hàng ({books.length})
            </button>
            {availableShops.map((shop) => (
              <button
                key={shop.name}
                type="button"
                className={`cat-pill ${selectedShop === shop.name ? 'active' : ''}`}
                onClick={() => setSelectedShop(shop.name)}
              >
                <Store size={14} /> {shop.name} ({shop.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* --- BANNER GIAN HÀNG ĐANG XEM (KHI BẤM VÀO 1 SHOP) --- */}
      {selectedShop && (
        <div
          style={{
            background: 'linear-gradient(135deg, #eef2ff, #ecfdf5)',
            border: '1px solid #c7d2fe',
            borderRadius: 14,
            padding: '14px 18px',
            marginBottom: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: '#4f46e5',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Store size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 16, color: '#1e1b4b' }}>
                  Gian hàng: {selectedShop}
                </strong>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 20,
                    background: '#dcfce7',
                    color: '#15803d',
                  }}
                >
                  <BadgeCheck size={13} />
                  {selectedShop === 'BookStore Official'
                    ? 'Gian hàng chính thức của sàn'
                    : 'Shop đã ký quỹ bảo đảm 2.000.000đ'}
                </span>
              </div>
              <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>
                Đang hiển thị <strong>{displayedBooks.length}</strong> đầu sách thuộc gian hàng này
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 'none', padding: '7px 14px', fontSize: 13 }}
            onClick={() => setSelectedShop('')}
          >
            <X size={14} /> Xem tất cả gian hàng
          </button>
        </div>
      )}

      {/* --- DANH SÁCH SÁCH (PHÂN TRANG 20 CUỐN / TRANG) --- */}
      {displayedBooks.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <BookOpen size={42} color="#94a3b8" style={{ marginBottom: 10 }} />
          <p className="muted">
            Chưa có cuốn sách nào phù hợp với bộ lọc hiện tại.
          </p>
        </div>
      ) : (
        <>
          <div className="book-grid">
            {paginatedBooks.map((book) => {
              const thumb = book.images?.[0]?.imageUrl;
              const isLiked = wishlistIds.includes(book.id);
              const currentPrice = Number(book.discountPrice || book.price);
              const fakeOriginalPrice = Math.round((currentPrice * 1.15) / 1000) * 1000;
              const shopName = normalizeShopName(book.shopDisplayName);
              const isOfficial = shopName === 'BookStore Official';
              const stockCount = Number(book.stock ?? 0);
              const isOutOfStock = stockCount <= 0;

              return (
                <div key={book.id} className="book-card">
                  <div>
                    <Link
                      to={`/books/${book.id}`}
                      className="book-img-wrap"
                      style={{ display: 'block' }}
                    >
                      <img
                        src={
                          thumb
                            ? `${imgBase}/${thumb}`
                            : 'https://placehold.co/240x320?text=No+Image'
                        }
                        alt={book.title}
                      />
                      <span className="hot-ribbon">
                        <Flame size={12} /> HOT
                      </span>
                      <span
                        className="stock-tag"
                        style={isOutOfStock ? { background: '#dc2626', color: '#ffffff' } : undefined}
                      >
                        {!isOutOfStock ? `Còn ${stockCount} cuốn` : 'Hết hàng'}
                      </span>
                    </Link>

                    <div className="card-meta-top">
                      <span className="badge">
                        <Tag size={12} /> {book.category?.name || 'Chưa phân loại'}
                      </span>
                      <span className="card-rating">
                        <Star size={13} fill="#f59e0b" color="#f59e0b" /> 4.9
                      </span>
                    </div>

                    <h3>
                      <Link to={`/books/${book.id}`}>{book.title}</Link>
                    </h3>
                    <p className="author-row">
                      <User size={14} /> {book.author}
                    </p>

                    {/* Bấm vào tên gian hàng để lọc toàn bộ sách của shop đó */}
                    <button
                      type="button"
                      onClick={() => handleSelectShop(shopName)}
                      title={`Bấm để xem tất cả sách của ${shopName}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 600,
                        padding: '4px 9px',
                        borderRadius: 6,
                        marginBottom: 8,
                        border:
                          selectedShop === shopName
                            ? '1.5px solid #4f46e5'
                            : '1px solid transparent',
                        background: isOfficial ? '#eef2ff' : '#ecfdf5',
                        color: isOfficial ? '#4338ca' : '#047857',
                        cursor: 'pointer',
                      }}
                    >
                      <Store size={12} /> {shopName}
                    </button>
                  </div>

                  <div>
                    <div className="price-row">
                      <span className="price">{currentPrice.toLocaleString('vi-VN')} ₫</span>
                      <span className="old-price">
                        {fakeOriginalPrice.toLocaleString('vi-VN')} ₫
                      </span>
                      <span className="discount-pill">-15%</span>
                    </div>

                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={isOutOfStock}
                        style={
                          isOutOfStock
                            ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.85 }
                            : undefined
                        }
                        onClick={() => onAddToCart(book)}
                      >
                        <ShoppingCart size={16} />
                        {!isOutOfStock ? 'Thêm giỏ hàng' : 'Hết hàng'}
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Yêu thích"
                        onClick={() => toggleWishlist(book.id)}
                      >
                        <Heart
                          size={18}
                          fill={isLiked ? '#e11d48' : 'none'}
                          color={isLiked ? '#e11d48' : '#64748b'}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Thanh điều hướng phân trang (20 cuốn / trang) */}
          <div
            className="card"
            style={{
              marginTop: 22,
              padding: '14px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              fontSize: 13.5,
            }}
          >
            <span className="muted">
              Hiển thị{' '}
              <strong style={{ color: '#0f172a' }}>
                {startIdx + 1}–{Math.min(startIdx + BOOKS_PER_PAGE, displayedBooks.length)}
              </strong>{' '}
              trên tổng <strong style={{ color: '#0f172a' }}>{displayedBooks.length}</strong> cuốn
              sách (20 cuốn/trang)
            </span>

            {totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => handlePageChange(Math.max(1, safePage - 1))}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: safePage <= 1 ? '#f1f5f9' : '#ffffff',
                    color: safePage <= 1 ? '#94a3b8' : '#1e293b',
                    cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontWeight: 600,
                  }}
                >
                  <ChevronLeft size={15} /> Trước
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                  const active = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => handlePageChange(pageNum)}
                      style={{
                        minWidth: 34,
                        height: 34,
                        borderRadius: 8,
                        border: active ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                        background: active ? '#4f46e5' : '#ffffff',
                        color: active ? '#ffffff' : '#1e293b',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => handlePageChange(Math.min(totalPages, safePage + 1))}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: safePage >= totalPages ? '#f1f5f9' : '#ffffff',
                    color: safePage >= totalPages ? '#94a3b8' : '#1e293b',
                    cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontWeight: 600,
                  }}
                >
                  Sau <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}