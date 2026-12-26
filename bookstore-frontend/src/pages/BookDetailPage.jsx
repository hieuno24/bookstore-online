import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star,
  ShoppingCart,
  ArrowLeft,
  Tag,
  User,
  MessageSquare,
  Package,
  Store,
  ShieldCheck,
  BadgeCheck,
  Lock,
  ExternalLink,
  AlertTriangle,
  Heart,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

function normalizeShopName(rawName) {
  const cleaned = String(rawName || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'admin' || cleaned.toLowerCase() === 'bookstore official') {
    return 'BookStore Official';
  }
  return cleaned;
}

export default function BookDetailPage({ onAddToCart }) {
  const { id } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [activeImg, setActiveImg] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [togglingWish, setTogglingWish] = useState(false);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [checkingPurchase, setCheckingPurchase] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  const imgBase = import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads';

  useEffect(() => {
    let cancelled = false;

    const fetchBookDetail = async () => {
      setLoading(true);
      setErrorState(null);
      setBook(null);
      setReviews([]);
      setActiveImg('');
      setHasPurchased(false);
      setIsLiked(false);

      try {
        const bookRes = await axiosClient.get(`/books/${id}`);
        if (cancelled) return;

        const bookData = bookRes.data;
        if (!bookData) {
          setErrorState({ type: 'NOT_FOUND', message: '' });
          return;
        }

        setBook(bookData);
        setActiveImg(bookData.images?.length > 0 ? bookData.images[0].imageUrl : '');

        try {
          const revRes = await axiosClient.get(`/reviews/book/${id}`);
          if (!cancelled) {
            setReviews(Array.isArray(revRes.data) ? revRes.data : []);
          }
        } catch {
          if (!cancelled) setReviews([]);
        }
      } catch (err) {
        if (cancelled) return;
        const status = err.response?.status;
        if (status === 404 || status === 410) {
          setErrorState({
            type: 'NOT_FOUND',
            message: err.response?.data?.message || '',
          });
        } else {
          setErrorState({
            type: 'ERROR',
            message:
              err.response?.data?.message ||
              'Không thể tải thông tin sách lúc này. Vui lòng kiểm tra kết nối và thử lại.',
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchBookDetail();
    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  // Kiểm tra trạng thái yêu thích của sách hiện tại từ DB
  useEffect(() => {
    if (!user || !book?.id) {
      setIsLiked(false);
      return;
    }

    let isMounted = true;
    axiosClient
      .get('/wishlists')
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const liked = list.some(
          (entry) => Number(entry.book?.id ?? entry.bookId) === Number(id)
        );
        setIsLiked(liked);
      })
      .catch(() => {
        if (isMounted) setIsLiked(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user, id, book?.id]);

  const refreshReviews = async () => {
    try {
      const revRes = await axiosClient.get(`/reviews/book/${id}`);
      setReviews(Array.isArray(revRes.data) ? revRes.data : []);
    } catch {
      // Giữ nguyên danh sách hiện tại nếu tải lại đánh giá lỗi tạm thời
    }
  };

  // Kiểm tra tài khoản hiện tại đã từng đặt mua cuốn sách này (và đơn không bị hủy) hay chưa
  useEffect(() => {
    if (!user || !book?.id || book?.active === false) {
      setHasPurchased(false);
      setCheckingPurchase(false);
      return;
    }

    let isMounted = true;
    setCheckingPurchase(true);
    axiosClient
      .get('/orders/my')
      .then((res) => {
        if (!isMounted) return;
        const orders = Array.isArray(res.data) ? res.data : [];
        const bought = orders.some((o) => {
          const status = String(o.orderStatus || 'PENDING').toUpperCase();
          if (status === 'CANCELLED') return false;
          if (!Array.isArray(o.items)) return false;
          return o.items.some(
            (item) => Number(item.book?.id ?? item.bookId) === Number(id)
          );
        });
        setHasPurchased(bought);
      })
      .catch(() => {
        if (isMounted) setHasPurchased(false);
      })
      .finally(() => {
        if (isMounted) setCheckingPurchase(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user, id, book?.id, book?.active]);

  const handleToggleWishlist = async () => {
    if (!user) {
      alert('Vui lòng đăng nhập để lưu sách vào danh sách yêu thích!');
      return;
    }
    if (togglingWish || !book?.id) return;
    if (book.active === false && !isLiked) {
      alert('Sách này hiện đã ngừng kinh doanh!');
      return;
    }

    setTogglingWish(true);
    try {
      const res = await axiosClient.post(`/wishlists/${id}`);
      setIsLiked(Boolean(res.data?.liked));
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể cập nhật danh sách yêu thích.');
    } finally {
      setTogglingWish(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert('Vui lòng đăng nhập để gửi đánh giá!');
      return;
    }
    if (!hasPurchased) {
      alert('Bạn cần đặt mua cuốn sách này trước khi gửi đánh giá!');
      return;
    }
    const cleanComment = comment.trim();
    if (!cleanComment) {
      alert('Vui lòng nhập nội dung nhận xét!');
      return;
    }
    if (submittingReview) return;

    setSubmittingReview(true);
    try {
      await axiosClient.post('/reviews', {
        bookId: Number(id),
        rating: Number(rating),
        comment: cleanComment,
      });
      setComment('');
      await refreshReviews();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể gửi đánh giá lúc này.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <p>Đang tải thông tin sách...</p>;

  if (errorState) {
    const isNotFound = errorState.type === 'NOT_FOUND';
    return (
      <div>
        <Link to="/" className="btn-secondary" style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} /> Quay lại cửa hàng
        </Link>

        <div
          className="card"
          style={{
            maxWidth: 620,
            margin: '32px auto',
            padding: '36px 28px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: isNotFound ? '#fef3c7' : '#fee2e2',
              color: isNotFound ? '#b45309' : '#dc2626',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <AlertTriangle size={30} />
          </div>

          <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>
            {isNotFound
              ? 'Sách này đã ngừng kinh doanh hoặc không còn tồn tại'
              : 'Không thể tải thông tin sách'}
          </h2>
          <p style={{ margin: '0 0 22px', color: '#64748b', lineHeight: 1.6 }}>
            {errorState.message ||
              (isNotFound
                ? 'Gian hàng cung cấp cuốn sách này có thể đã đóng cửa hoặc sản phẩm đã được ẩn khỏi hệ thống.'
                : 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại sau ít phút.')}
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            {!isNotFound && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setRetryKey((k) => k + 1)}
              >
                Thử lại
              </button>
            )}
            <Link to="/" className="btn-secondary">
              <ArrowLeft size={16} /> Quay lại cửa hàng
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!book) return null;

  const shopName = normalizeShopName(book.shopDisplayName);
  const isOfficial = shopName === 'BookStore Official';
  const stockCount = Number(book.stock ?? 0);
  const isOutOfStock = stockCount <= 0;
  const isInactive = book.active === false;
  const isUnavailable = isOutOfStock || isInactive;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div>
      <Link to="/" className="btn-secondary" style={{ marginBottom: 16 }}>
        <ArrowLeft size={16} /> Quay lại cửa hàng
      </Link>

      {isInactive && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#b91c1c',
            borderRadius: 12,
            padding: '12px 16px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontWeight: 600,
          }}
        >
          <AlertTriangle size={18} />
          Cuốn sách này đã ngừng kinh doanh (đã ẩn khỏi cửa hàng) và không thể đặt mua mới.
        </div>
      )}

      <div className="detail-layout card">
        <div>
          <img
            className="main-img"
            src={activeImg ? `${imgBase}/${activeImg}` : 'https://placehold.co/320x420?text=Book'}
            alt={book.title}
          />
          {book.images?.length > 1 && (
            <div className="thumb-list">
              {book.images.map((img) => (
                <img
                  key={img.id}
                  src={`${imgBase}/${img.imageUrl}`}
                  alt="thumbnail"
                  onClick={() => setActiveImg(img.imageUrl)}
                  className={activeImg === img.imageUrl ? 'selected' : ''}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="badge">
            <Tag size={13} /> {book.category?.name || 'Sách'}
          </span>
          <h2 style={{ margin: '10px 0 6px', fontSize: '1.65rem' }}>{book.title}</h2>
          <p className="author-row" style={{ fontSize: '0.96rem' }}>
            <User size={16} /> Tác giả: <strong>{book.author}</strong>
          </p>

          {/* Khối thông tin gian hàng cung cấp — Bấm vào để xem toàn bộ sách của shop */}
          <Link
            to={`/?shop=${encodeURIComponent(shopName)}`}
            title={`Xem tất cả sách của gian hàng ${shopName}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 10,
              margin: '10px 0 14px',
              textDecoration: 'none',
              background: isOfficial ? '#eef2ff' : '#ecfdf5',
              border: `1px solid ${isOfficial ? '#c7d2fe' : '#a7f3d0'}`,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontWeight: 700,
                color: isOfficial ? '#3730a3' : '#047857',
              }}
            >
              <Store size={16} /> Gian hàng: {shopName}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                fontWeight: 600,
                color: isOfficial ? '#4338ca' : '#059669',
              }}
            >
              <ShieldCheck size={14} />
              {isOfficial ? 'Gian hàng chính thức BookStore' : 'Đã ký quỹ cọc 2.000.000đ'}
              <ExternalLink size={13} style={{ marginLeft: 4 }} />
            </span>
          </Link>

          <p className="price big-price">
            {Number(book.discountPrice || book.price).toLocaleString('vi-VN')} ₫
          </p>
          <p className="author-row">
            <Package size={16} color={isOutOfStock ? '#dc2626' : '#059669'} /> Số lượng trong kho:{' '}
            <strong style={{ color: isOutOfStock ? '#dc2626' : 'inherit' }}>
              {isOutOfStock ? 'Hết hàng (0 cuốn)' : `${stockCount} cuốn`}
            </strong>
          </p>
          <div className="book-desc">
            {book.description || 'Chưa có mô tả chi tiết cho cuốn sách này.'}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              disabled={isUnavailable}
              style={
                isUnavailable
                  ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.85 }
                  : undefined
              }
              onClick={() => onAddToCart(book)}
            >
              <ShoppingCart size={18} />
              {isInactive
                ? 'Đã ngừng kinh doanh'
                : !isOutOfStock
                  ? 'Thêm vào giỏ hàng'
                  : 'Hết hàng'}
            </button>

            <button
              type="button"
              disabled={togglingWish || (isInactive && !isLiked)}
              onClick={handleToggleWishlist}
              title={isLiked ? 'Bỏ khỏi danh sách yêu thích' : 'Lưu vào danh sách yêu thích'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 16px',
                borderRadius: 10,
                fontWeight: 600,
                fontSize: '0.95rem',
                cursor: togglingWish || (isInactive && !isLiked) ? 'not-allowed' : 'pointer',
                opacity: isInactive && !isLiked ? 0.65 : 1,
                border: isLiked ? '1px solid #fda4af' : '1px solid #cbd5e1',
                background: isLiked ? '#fff1f2' : '#ffffff',
                color: isLiked ? '#e11d48' : '#334155',
                transition: 'all 0.15s ease',
              }}
            >
              <Heart
                size={18}
                color={isLiked ? '#e11d48' : '#64748b'}
                fill={isLiked ? '#e11d48' : 'none'}
              />
              {togglingWish ? 'Đang lưu...' : isLiked ? 'Đã yêu thích' : 'Yêu thích'}
            </button>
          </div>
        </div>
      </div>

      {/* KHỐI ĐÁNH GIÁ & BÌNH LUẬN (RÀNG BUỘC ĐÃ MUA HÀNG) */}
      <div className="card" style={{ marginTop: 22 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <h3 className="section-title" style={{ margin: 0 }}>
            <MessageSquare size={20} color="#4f46e5" /> Đánh giá & Bình luận ({reviews.length})
          </h3>
          {avgRating && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#fef3c7',
                color: '#b45309',
                padding: '5px 12px',
                borderRadius: 20,
                fontWeight: 700,
                fontSize: 13.5,
              }}
            >
              <Star size={15} fill="#f59e0b" color="#f59e0b" /> {avgRating} / 5.0
            </span>
          )}
        </div>

        {!user ? (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: 14,
              color: '#475569',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Lock size={16} color="#64748b" /> Vui lòng đăng nhập bằng tài khoản đã mua sách để
              viết đánh giá.
            </span>
            <Link to="/login" className="btn-secondary" style={{ padding: '6px 14px', fontSize: 13 }}>
              Đăng nhập ngay
            </Link>
          </div>
        ) : checkingPurchase ? (
          <p className="muted">Đang kiểm tra lịch sử mua hàng của bạn...</p>
        ) : !hasPurchased ? (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 10,
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: 14,
              color: '#92400e',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Lock size={16} color="#d97706" /> Chỉ khách hàng đã đặt mua cuốn sách này mới có thể
              gửi đánh giá.
            </span>
            {!isUnavailable && (
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 'none', padding: '7px 14px', fontSize: 13 }}
                onClick={() => onAddToCart(book)}
              >
                <ShoppingCart size={14} /> Đặt mua để đánh giá
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleReviewSubmit}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#dcfce7',
                color: '#15803d',
                padding: '5px 12px',
                borderRadius: 20,
                fontSize: 12.5,
                fontWeight: 600,
                marginBottom: 10,
              }}
            >
              <BadgeCheck size={15} /> Bạn đã mua sản phẩm này — Chia sẻ cảm nhận của bạn
            </div>

            <select value={rating} onChange={(e) => setRating(e.target.value)}>
              <option value="5">⭐⭐⭐⭐⭐ 5 Sao - Xuất sắc</option>
              <option value="4">⭐⭐⭐⭐ 4 Sao - Rất hay</option>
              <option value="3">⭐⭐⭐ 3 Sao - Bình thường</option>
              <option value="2">⭐⭐ 2 Sao - Tạm được</option>
              <option value="1">⭐ 1 Sao - Không hài lòng</option>
            </select>
            <textarea
              rows="3"
              placeholder="Nhập nhận xét của bạn về nội dung cuốn sách..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary" disabled={submittingReview}>
              {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 18 }}>
          {reviews.length === 0 ? (
            <p className="muted">Chưa có đánh giá nào.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="review-item">
                <div className="review-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{r.user?.fullName || r.user?.username || 'Độc giả'}</strong>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: '#059669',
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        padding: '2px 8px',
                        borderRadius: 12,
                      }}
                    >
                      <BadgeCheck size={12} /> Đã mua hàng
                    </span>
                  </div>
                  <span className="stars">
                    {Array.from({ length: Number(r.rating || 0) }).map((_, idx) => (
                      <Star key={idx} size={15} fill="#f59e0b" color="#f59e0b" />
                    ))}
                  </span>
                </div>
                <p style={{ margin: '4px 0' }}>{r.comment}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}