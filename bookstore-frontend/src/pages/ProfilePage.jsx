import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient';

export default function ProfilePage() {
  const { user } = useAuth();
  const accountKey = user?.username || 'guest';
  const profileStorageKey = `bookstore_profile_${accountKey}`;

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: '',
    address: '',
  });

  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [submittingPwd, setSubmittingPwd] = useState(false);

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

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });

    if (!profileForm.fullName.trim()) {
      setProfileMsg({ type: 'error', text: 'Vui lòng nhập họ và tên.' });
      return;
    }

    localStorage.setItem(profileStorageKey, JSON.stringify(profileForm));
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

  return (
    <div style={{ maxWidth: 960, margin: '0 auto' }}>
      {/* Thẻ thông tin tài khoản đầu trang */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          marginBottom: 22,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #4f46e5, #0ea5e9)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 26,
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {avatarLetter}
        </div>

        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: '1.35rem' }}>{displayName}</h2>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              fontSize: 13.5,
              color: '#64748b',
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
        </div>
      </div>

      {/* Hai cột: Thông tin cá nhân & Đổi mật khẩu */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* CỘT TRÁI: THÔNG TIN CÁ NHÂN */}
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

          {profileMsg.text && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 8,
                marginBottom: 12,
                fontSize: 13.5,
                background: profileMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                color: profileMsg.type === 'success' ? '#047857' : '#b91c1c',
                border: `1px solid ${profileMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
              }}
            >
              {profileMsg.type === 'success' ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <button type="submit" className="btn-primary full-width">
            <Save size={16} /> Lưu thông tin hồ sơ
          </button>
        </form>

        {/* CỘT PHẢI: ĐỔI MẬT KHẨU */}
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

          {passwordMsg.text && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 8,
                marginBottom: 12,
                fontSize: 13.5,
                background: passwordMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                color: passwordMsg.type === 'success' ? '#047857' : '#b91c1c',
                border: `1px solid ${passwordMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
              }}
            >
              {passwordMsg.type === 'success' ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
              )}
              <span>{passwordMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary full-width"
            disabled={submittingPwd}
          >
            <Lock size={16} /> {submittingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </div>
    </div>
  );
}