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
  const [hasPurchased, setHasPurchased] = useState(false);
  const [checkingPurchase, setCheckingPurchase] = useState(false);

  const imgBase = import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads';

  const loadData = async () => {
    const [bookRes, revRes] = await Promise.all([
      axiosClient.get(`/books/${id}`),
      axiosClient.get(`/reviews/book/${id}`),
    ]);
    setBook(bookRes.data);
    setReviews(revRes.data);
    if (bookRes.data.images?.length > 0) {
      setActiveImg(bookRes.data.images[0].imageUrl);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  // Kiểm tra tài khoản hiện tại đã từng đặt mua cuốn sách này (và đơn không bị hủy) hay chưa
  useEffect(() => {
    if (!user) {
      setHasPurchased(false);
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
  }, [user, id]);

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

    try {
      await axiosClient.post('/reviews', {
        bookId: Number(id),
        rating: Number(rating),
        comment,
      });
      setComment('');
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể gửi đánh giá lúc này.');
    }
  };

  if (!book) return <p>Đang tải thông tin sách...</p>;

  const shopName = normalizeShopName(book.shopDisplayName);
  const isOfficial = shopName === 'BookStore Official';
  const stockCount = Number(book.stock ?? 0);
  const isOutOfStock = stockCount <= 0;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div>
      <Link to="/" className="btn-secondary" style={{ marginBottom: 16 }}>
        <ArrowLeft size={16} /> Quay lại cửa hàng
      </Link>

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
            <ShoppingCart size={18} />
            {!isOutOfStock ? 'Thêm vào giỏ hàng' : 'Hết hàng'}
          </button>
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
            {!isOutOfStock && (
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
            <button type="submit" className="btn-primary">
              Gửi đánh giá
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
                    {Array.from({ length: r.rating }).map((_, idx) => (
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