import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Lock,
  Save,
  KeyRound,
  Shield,
  CheckCircle2,
  AlertCircle,
  Camera,
  Heart,
  Star,
  Trash2,
  ExternalLink,
  BookOpen,
  RefreshCw,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient';

const IMAGE_BASE = (import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads').replace(/\/$/, '');
const VALID_TABS = ['profile', 'wishlist', 'reviews'];

function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  const cleaned = String(url).replace(/^\/?uploads\/?/, '').replace(/^\/+/, '');
  return `${IMAGE_BASE}/${cleaned}`;
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab = VALID_TABS.includes(rawTab) ? rawTab : 'profile';

  const accountKey = user?.username || 'guest';
  const profileStorageKey = `bookstore_profile_${accountKey}`;

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: '',
    address: '',
  });

  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [avatarMsg, setAvatarMsg] = useState({ type: '', text: '' });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [submittingPwd, setSubmittingPwd] = useState(false);

  // State dữ liệu thật từ DB cho 2 tab Yêu thích & Nhận xét
  const [wishlist, setWishlist] = useState([]);
  const [loadingWishlist, setLoadingWishlist] = useState(false);
  const [wishlistMsg, setWishlistMsg] = useState({ type: '', text: '' });
  const [removingWishId, setRemovingWishId] = useState(null);

  const [myReviews, setMyReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewMsg, setReviewMsg] = useState({ type: '', text: '' });
  const [deletingReviewId, setDeletingReviewId] = useState(null);

  const loadWishlist = useCallback(async () => {
    if (!user) {
      setWishlist([]);
      return;
    }
    setLoadingWishlist(true);
    setWishlistMsg({ type: '', text: '' });
    try {
      const res = await axiosClient.get('/wishlists');
      setWishlist(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setWishlistMsg({
        type: 'error',
        text: err.response?.data?.message || 'Không tải được danh sách yêu thích từ máy chủ.',
      });
    } finally {
      setLoadingWishlist(false);
    }
  }, [user]);

  const loadMyReviews = useCallback(async () => {
    if (!user) {
      setMyReviews([]);
      return;
    }
    setLoadingReviews(true);
    setReviewMsg({ type: '', text: '' });
    try {
      const res = await axiosClient.get('/reviews/my');
      setMyReviews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setReviewMsg({
        type: 'error',
        text:
          err.response?.data?.message ||
          'Không tải được nhận xét của bạn (hãy chắc chắn đã cập nhật và khởi động lại Backend).',
      });
    } finally {
      setLoadingReviews(false);
    }
  }, [user]);

  const switchTab = (tab) => {
    if (tab === 'profile') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
    if (tab === 'wishlist') loadWishlist();
    if (tab === 'reviews') loadMyReviews();
  };

  useEffect(() => {
    if (!user) return;
    try {
      const saved = JSON.parse(localStorage.getItem(profileStorageKey) || '{}');
      setProfileForm({
        fullName: saved.fullName || user.fullName || '',
        email: saved.email || user.email || '',
        phone: saved.phone || '',
        address: saved.address || '',
      });
    } catch {
      setProfileForm({
        fullName: user.fullName || '',
        email: user.email || '',
        phone: '',
        address: '',
      });
    }
  }, [user, profileStorageKey]);

  useEffect(() => {
    if (!user) {
      setWishlist([]);
      setMyReviews([]);
      return;
    }
    loadWishlist();
    loadMyReviews();
  }, [user, loadWishlist, loadMyReviews]);

  const handleRemoveWishlist = async (bookId) => {
    if (!bookId || removingWishId !== null) return;
    setWishlistMsg({ type: '', text: '' });
    setRemovingWishId(bookId);
    try {
      const res = await axiosClient.post(`/wishlists/${bookId}`);
      if (res.data?.liked === true) {
        await loadWishlist();
        return;
      }
      setWishlist((prev) =>
        prev.filter((item) => {
          const itemBookId = item.book?.id ?? item.bookId ?? item.id;
          return Number(itemBookId) !== Number(bookId);
        })
      );
      setWishlistMsg({
        type: 'success',
        text: 'Đã xóa sách khỏi danh sách yêu thích.',
      });
    } catch (err) {
      setWishlistMsg({
        type: 'error',
        text: err.response?.data?.message || 'Không thể cập nhật danh sách yêu thích.',
      });
    } finally {
      setRemovingWishId(null);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!reviewId || deletingReviewId !== null) return;
    if (!window.confirm('Bạn có chắc chắn muốn xóa nhận xét này không?')) {
      return;
    }
    setReviewMsg({ type: '', text: '' });
    setDeletingReviewId(reviewId);
    try {
      const res = await axiosClient.delete(`/reviews/${reviewId}`);
      setMyReviews((prev) => prev.filter((item) => Number(item.id) !== Number(reviewId)));
      setReviewMsg({
        type: 'success',
        text: res.data?.message || 'Đã xóa nhận xét thành công.',
      });
    } catch (err) {
      setReviewMsg({
        type: 'error',
        text: err.response?.data?.message || 'Không thể xóa nhận xét này.',
      });
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarMsg({ type: '', text: '' });

    if (!file.type.startsWith('image/')) {
      setAvatarMsg({ type: 'error', text: 'Vui lòng chọn file ảnh (JPG, PNG, WEBP).' });
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg({ type: 'error', text: 'Dung lượng ảnh tối đa 5MB.' });
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploadingAvatar(true);
    try {
      const res = await axiosClient.post('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const newAvatarUrl = res.data?.avatarUrl;
      if (newAvatarUrl) {
        updateUser({ avatarUrl: newAvatarUrl });
      }

      setAvatarMsg({
        type: 'success',
        text: res.data?.message || 'Cập nhật ảnh đại diện thành công!',
      });
    } catch (err) {
      setAvatarMsg({
        type: 'error',
        text: err.response?.data?.message || 'Không thể tải ảnh đại diện. Vui lòng thử lại.',
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });

    if (!profileForm.fullName.trim()) {
      setProfileMsg({ type: 'error', text: 'Vui lòng nhập họ và tên.' });
      return;
    }

    localStorage.setItem(profileStorageKey, JSON.stringify(profileForm));
    updateUser({ fullName: profileForm.fullName, email: profileForm.email });
    setProfileMsg({
      type: 'success',
      text: 'Đã lưu thông tin hồ sơ! SĐT và địa chỉ này sẽ tự điền khi bạn đặt hàng.',
    });
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });

    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.',
      });
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setPasswordMsg({
        type: 'error',
        text: 'Mật khẩu mới phải có tối thiểu 6 ký tự.',
      });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'Xác nhận mật khẩu mới không khớp.',
      });
      return;
    }

    setSubmittingPwd(true);
    try {
      const res = await axiosClient.put('/users/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      setPasswordMsg({
        type: 'success',
        text: res.data?.message || 'Đổi mật khẩu thành công!',
      });
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text: err.response?.data?.message || 'Không thể đổi mật khẩu. Vui lòng thử lại.',
      });
    } finally {
      setSubmittingPwd(false);
    }
  };

  const displayName = profileForm.fullName || user?.username || 'Người dùng';
  const avatarLetter = displayName.trim().charAt(0).toUpperCase();
  const avatarSrc = resolveMediaUrl(user?.avatarUrl);

  const tabBtnStyle = (tab) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    padding: '9px 16px',
    borderRadius: 10,
    border: activeTab === tab ? '1px solid #4f46e5' : '1px solid var(--border-color, #e2e8f0)',
    background: activeTab === tab ? '#4f46e5' : 'transparent',
    color: activeTab === tab ? '#ffffff' : 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  });

  const renderNotice = (msg) => {
    if (!msg?.text) return null;
    const isOk = msg.type === 'success';
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          borderRadius: 8,
          marginBottom: 12,
          fontSize: 13.5,
          background: isOk ? '#ecfdf5' : '#fef2f2',
          color: isOk ? '#047857' : '#b91c1c',
          border: `1px solid ${isOk ? '#a7f3d0' : '#fecaca'}`,
        }}
      >
        {isOk ? (
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
        ) : (
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
        )}
        <span>{msg.text}</span>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto' }}>
      {/* Thẻ thông tin tài khoản đầu trang */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          marginBottom: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flexShrink: 0 }}>
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={displayName}
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid #e2e8f0',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #4f46e5, #0ea5e9)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              {avatarLetter}
            </div>
          )}

          <label
            title="Đổi ảnh đại diện"
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: uploadingAvatar ? 'not-allowed' : 'pointer',
              color: '#334155',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.12)',
            }}
          >
            <Camera size={14} />
            <input
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        <div style={{ flex: 1, minWidth: 220 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: '1.35rem' }}>{displayName}</h2>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              fontSize: 13.5,
              color: '#64748b',
              marginBottom: 8,
            }}
          >
            <span>
              Tài khoản: <strong>@{user?.username}</strong>
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              Vai trò:
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 10px',
                  borderRadius: 999,
                  background: '#eef2ff',
                  color: '#4338ca',
                  fontWeight: 700,
                  fontSize: 12,
                }}
              >
                <Shield size={12} /> {user?.role || 'ROLE_USER'}
              </span>
            </span>
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#334155',
              fontSize: 13,
              fontWeight: 600,
              cursor: uploadingAvatar ? 'not-allowed' : 'pointer',
              margin: 0,
            }}
          >
            <Camera size={14} />
            {uploadingAvatar ? 'Đang tải ảnh lên...' : 'Đổi ảnh đại diện'}
            <input
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
              style={{ display: 'none' }}
            />
          </label>

          {avatarMsg.text && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 8,
                fontSize: 13,
                color: avatarMsg.type === 'success' ? '#047857' : '#b91c1c',
              }}
            >
              {avatarMsg.type === 'success' ? (
                <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
              )}
              <span>{avatarMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Thanh chuyển tab */}
      <div
        style={{
          display: 'flex',
          gap: 10,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <button type="button" style={tabBtnStyle('profile')} onClick={() => switchTab('profile')}>
          <User size={16} /> Hồ sơ &amp; Mật khẩu
        </button>
        <button type="button" style={tabBtnStyle('wishlist')} onClick={() => switchTab('wishlist')}>
          <Heart size={16} /> Sản phẩm yêu thích ({wishlist.length})
        </button>
        <button type="button" style={tabBtnStyle('reviews')} onClick={() => switchTab('reviews')}>
          <Star size={16} /> Nhận xét của tôi ({myReviews.length})
        </button>
      </div>

      {/* TAB 1: HỒ SƠ & ĐỔI MẬT KHẨU */}
      {activeTab === 'profile' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 22,
            alignItems: 'start',
          }}
        >
          <form className="card" onSubmit={handleSaveProfile}>
            <h3 className="section-title">
              <User size={19} color="#4f46e5" /> Thông tin cá nhân
            </h3>

            <label>
              <User size={14} /> Họ và tên *
            </label>
            <input
              type="text"
              placeholder="Nhập họ và tên của bạn"
              value={profileForm.fullName}
              onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
              required
            />

            <label>
              <Mail size={14} /> Email liên hệ
            </label>
            <input
              type="email"
              placeholder="example@gmail.com"
              value={profileForm.email}
              onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
            />

            <label>
              <Phone size={14} /> Số điện thoại mặc định
            </label>
            <input
              type="text"
              placeholder="VD: 0912345678"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            />

            <label>
              <MapPin size={14} /> Địa chỉ giao hàng mặc định
            </label>
            <textarea
              rows="3"
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
              value={profileForm.address}
              onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
            />

            {renderNotice(profileMsg)}

            <button type="submit" className="btn-primary full-width">
              <Save size={16} /> Lưu thông tin hồ sơ
            </button>
          </form>

          <form className="card" onSubmit={handleChangePassword}>
            <h3 className="section-title">
              <Lock size={19} color="#4f46e5" /> Đổi mật khẩu
            </h3>

            <label>
              <KeyRound size={14} /> Mật khẩu hiện tại *
            </label>
            <input
              type="password"
              placeholder="Nhập mật khẩu đang dùng"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
              }
              required
            />

            <label>
              <Lock size={14} /> Mật khẩu mới (tối thiểu 6 ký tự) *
            </label>
            <input
              type="password"
              placeholder="Nhập mật khẩu mới"
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, newPassword: e.target.value })
              }
              required
            />

            <label>
              <Lock size={14} /> Xác nhận mật khẩu mới *
            </label>
            <input
              type="password"
              placeholder="Nhập lại mật khẩu mới"
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
              }
              required
            />

            {renderNotice(passwordMsg)}

            <button
              type="submit"
              className="btn-primary full-width"
              disabled={submittingPwd}
            >
              <Lock size={16} /> {submittingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: SẢN PHẨM YÊU THÍCH (DỮ LIỆU THẬT TỪ DB) */}
      {activeTab === 'wishlist' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <h3 className="section-title" style={{ margin: 0 }}>
              <Heart size={19} color="#e11d48" /> Sản phẩm yêu thích ({wishlist.length})
            </h3>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: 13 }}
              onClick={loadWishlist}
              disabled={loadingWishlist}
            >
              <RefreshCw size={14} /> {loadingWishlist ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>

          {renderNotice(wishlistMsg)}

          {loadingWishlist && wishlist.length === 0 ? (
            <p className="muted" style={{ padding: '16px 0' }}>
              Đang tải danh sách yêu thích...
            </p>
          ) : wishlist.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <Heart size={36} color="#cbd5e1" style={{ marginBottom: 8 }} />
              <p className="muted" style={{ marginBottom: 14 }}>
                Bạn chưa lưu cuốn sách yêu thích nào.
              </p>
              <Link
                to="/"
                className="btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
              >
                <BookOpen size={16} /> Khám phá cửa hàng
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              {wishlist.map((entry, idx) => {
                const book = entry.book || entry;
                const bookId = book?.id ?? entry.bookId ?? entry.id;
                const title = book?.title || entry.bookTitle || `Sách #${bookId}`;
                const author = book?.author || entry.author || '';
                const rawShop = String(book?.shopDisplayName || '').trim();
                const shopName =
                  !rawShop || rawShop.toLowerCase() === 'admin' ? 'BookStore Official' : rawShop;
                const cover = resolveMediaUrl(
                  book?.images?.[0]?.imageUrl || book?.imageUrl || entry.imageUrl || entry.coverUrl || entry.thumbnail
                );
                const price = Number(book?.discountPrice || book?.price || entry.discountPrice || entry.price || 0);
                const isInactive = book?.active === false;

                return (
                  <div
                    key={entry.id ? `wish-${entry.id}` : `book-${bookId || idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: 12,
                      borderRadius: 12,
                      border: '1px solid var(--border-color, #e2e8f0)',
                      flexWrap: 'wrap',
                      opacity: isInactive ? 0.78 : 1,
                    }}
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={title}
                        style={{ width: 52, height: 70, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 52,
                          height: 70,
                          borderRadius: 6,
                          background: '#f1f5f9',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <BookOpen size={20} color="#94a3b8" />
                      </div>
                    )}

                    <div style={{ flex: 1, minWidth: 180 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {isInactive ? (
                          <strong style={{ fontSize: 15 }}>{title}</strong>
                        ) : (
                          <Link
                            to={`/books/${bookId}`}
                            style={{ fontWeight: 700, fontSize: 15, textDecoration: 'none', color: 'inherit' }}
                          >
                            {title}
                          </Link>
                        )}
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11.5,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background: shopName === 'BookStore Official' ? '#eef2ff' : '#ecfdf5',
                            color: shopName === 'BookStore Official' ? '#4338ca' : '#047857',
                          }}
                        >
                          <Store size={11} /> {shopName}
                        </span>
                        {isInactive && (
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 12,
                              background: '#fee2e2',
                              color: '#b91c1c',
                            }}
                          >
                            Ngừng kinh doanh
                          </span>
                        )}
                      </div>
                      {author && (
                        <p className="muted" style={{ margin: '2px 0', fontSize: 13 }}>
                          {author}
                        </p>
                      )}
                      {price > 0 && (
                        <strong style={{ color: '#dc2626', fontSize: 14 }}>
                          {price.toLocaleString('vi-VN')} ₫
                        </strong>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {!isInactive && (
                        <Link
                          to={`/books/${bookId}`}
                          className="btn-secondary"
                          style={{
                            padding: '6px 10px',
                            fontSize: 12.5,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <ExternalLink size={14} /> Xem sách
                        </Link>
                      )}
                      <button
                        type="button"
                        className="btn-icon"
                        title="Bỏ yêu thích"
                        disabled={removingWishId === bookId}
                        onClick={() => handleRemoveWishlist(bookId)}
                      >
                        <Trash2 size={16} color={removingWishId === bookId ? '#94a3b8' : '#e11d48'} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NHẬN XÉT CỦA TÔI (DỮ LIỆU THẬT TỪ DB) */}
      {activeTab === 'reviews' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <h3 className="section-title" style={{ margin: 0 }}>
              <Star size={19} color="#f59e0b" /> Nhận xét của tôi ({myReviews.length})
            </h3>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: 13 }}
              onClick={loadMyReviews}
              disabled={loadingReviews}
            >
              <RefreshCw size={14} /> {loadingReviews ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>

          {renderNotice(reviewMsg)}

          {loadingReviews && myReviews.length === 0 ? (
            <p className="muted" style={{ padding: '16px 0' }}>
              Đang tải nhận xét của bạn...
            </p>
          ) : myReviews.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <Star size={36} color="#cbd5e1" style={{ marginBottom: 8 }} />
              <p className="muted" style={{ marginBottom: 14 }}>
                Bạn chưa viết nhận xét nào cho sách đã mua.
              </p>
              <Link
                to="/"
                className="btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
              >
                <BookOpen size={16} /> Xem sách để đánh giá
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              {myReviews.map((review, idx) => {
                const book = review.book || null;
                const bookId = book?.id ?? review.bookId;
                const bookTitle = book?.title || review.bookTitle || (bookId ? `Sách #${bookId}` : 'Sách');
                const isInactive = book?.active === false;
                const rating = Math.max(0, Math.min(5, Number(review.rating || 0)));
                const createdStr = review.createdAt
                  ? String(review.createdAt).replace('T', ' ').substring(0, 16)
                  : '';

                return (
                  <div
                    key={review.id || idx}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      border: '1px solid var(--border-color, #e2e8f0)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {bookId && !isInactive ? (
                          <Link
                            to={`/books/${bookId}`}
                            style={{ fontWeight: 700, fontSize: 15, color: '#4f46e5', textDecoration: 'none' }}
                          >
                            {bookTitle}
                          </Link>
                        ) : (
                          <strong style={{ fontSize: 15 }}>{bookTitle}</strong>
                        )}
                        {isInactive && (
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 12,
                              background: '#fee2e2',
                              color: '#b91c1c',
                            }}
                          >
                            Ngừng kinh doanh
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {createdStr && (
                          <span className="muted" style={{ fontSize: 12.5 }}>
                            {createdStr}
                          </span>
                        )}
                        {review.id && (
                          <button
                            type="button"
                            className="btn-icon"
                            title="Xóa nhận xét"
                            disabled={deletingReviewId === review.id}
                            onClick={() => handleDeleteReview(review.id)}
                          >
                            <Trash2
                              size={15}
                              color={deletingReviewId === review.id ? '#94a3b8' : '#e11d48'}
                            />
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginBottom: 6 }}>
                      {[1, 2, 3, 4, 5].map((starIdx) => (
                        <Star
                          key={starIdx}
                          size={14}
                          color={starIdx <= rating ? '#f59e0b' : '#cbd5e1'}
                          fill={starIdx <= rating ? '#f59e0b' : 'none'}
                        />
                      ))}
                    </div>

                    <p style={{ margin: 0, fontSize: 14 }}>{review.comment || review.content}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}