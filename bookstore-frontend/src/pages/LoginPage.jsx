import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  LogIn,
  UserPlus,
  Sparkles,
  ShieldCheck,
  Gift,
  Lightbulb,
  ArrowRight,
  Quote,
  Heart,
  Bookmark,
  Award,
  RefreshCw,
  KeyRound,
  Mail,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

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

export default function LoginPage() {
  // Chế độ hiển thị form: 'login' | 'register' | 'forgot'
  const [authMode, setAuthMode] = useState('login');

  // State đăng nhập & đăng ký
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  // State quên mật khẩu qua Gmail OTP
  const [forgotStep, setForgotStep] = useState(1); // 1: Nhập Gmail, 2: Nhập OTP & MK mới
  const [resetEmail, setResetEmail] = useState('');
  const [foundUsername, setFoundUsername] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [loadingReset, setLoadingReset] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Trạng thái bật/tắt đèn học, hiệu ứng giật dây và đổi câu trích dẫn
  const [lampOn, setLampOn] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleToggleLamp = () => {
    setIsPulling(true);
    setTimeout(() => setIsPulling(false), 320);
    setLampOn((prev) => !prev);
  };

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    setError('');
    setSuccess('');
    if (nextMode === 'forgot') {
      setForgotStep(1);
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  // Bấm nút ở panel bên phải -> tự động bật đèn và mở form Đăng ký
  const handleQuickRegister = () => {
    if (!lampOn) {
      setIsPulling(true);
      setTimeout(() => setIsPulling(false), 320);
      setLampOn(true);
    }
    switchMode('register');
  };

  // Xử lý Đăng nhập / Đăng ký
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (authMode === 'register') {
        await axiosClient.post('/auth/register', {
          username,
          password,
          fullName,
          email,
        });
        setSuccess('Đăng ký tài khoản thành công! Vui lòng đăng nhập.');
        setAuthMode('login');
      } else {
        const res = await axiosClient.post('/auth/login', { username, password });
        login(res.data);
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Sai tài khoản hoặc mật khẩu!');
    }
  };

  // Bước 1 Quên mật khẩu: Gửi mã OTP 6 số về Gmail
  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoadingReset(true);

    try {
      const res = await axiosClient.post('/auth/forgot-password', {
        email: resetEmail.trim(),
      });
      setFoundUsername(res.data?.username || '');
      setSuccess(
        res.data?.message ||
          `Đã gửi mã xác minh 6 số tới Gmail ${resetEmail}. Vui lòng kiểm tra hộp thư!`
      );
      setForgotStep(2);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Không thể gửi mã xác minh. Vui lòng kiểm tra lại địa chỉ Gmail!'
      );
    } finally {
      setLoadingReset(false);
    }
  };

  // Bước 2 Quên mật khẩu: Xác minh OTP và lưu mật khẩu mới
  const handleConfirmResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự!');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Mật khẩu xác nhận không khớp với mật khẩu mới!');
      return;
    }

    setLoadingReset(true);
    try {
      const res = await axiosClient.post('/auth/reset-password', {
        email: resetEmail.trim(),
        otp: otpCode.trim(),
        newPassword,
      });

      const recoveredUser = res.data?.username || foundUsername;
      if (recoveredUser) {
        setUsername(recoveredUser);
      }
      setPassword('');
      setAuthMode('login');
      setForgotStep(1);
      setSuccess(
        res.data?.message ||
          'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.'
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Mã xác minh không đúng hoặc đã hết hạn. Vui lòng thử lại!'
      );
    } finally {
      setLoadingReset(false);
    }
  };

  const currentQuote = BOOK_QUOTES[quoteIdx];

  return (
    <div className="login-page-wrapper">
      {/* --- PANEL TRÁI: GÓC TRÍCH DẪN HAY & CẢM HỨNG ĐỌC SÁCH --- */}
      <aside className={`login-side-panel left ${lampOn ? 'is-on' : 'is-off'}`}>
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

      {/* --- PANEL PHẢI: ĐẶC QUYỀN THÀNH VIÊN --- */}
      <aside className={`login-side-panel right ${lampOn ? 'is-on' : 'is-off'}`}>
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
              <ShieldCheck size={13} /> Theo dõi đơn & VietQR
            </li>
          </ul>

          <button
            type="button"
            className="side-register-btn"
            onClick={handleQuickRegister}
          >
            <UserPlus size={14} /> Đăng ký ngay
          </button>
        </div>
      </aside>

      {/* --- KHUNG TRUNG TÂM: ĐÈN HỌC & FORM ĐĂNG NHẬP --- */}
      <div className={`lamp-login-stage ${lampOn ? 'is-on' : 'is-off'}`}>
        <div className="stage-orb orb-1" />
        <div className="stage-orb orb-2" />

        <div className="lamp-stage-grid">
          {/* CỘT TRÁI: CHIẾC ĐÈN HỌC & DÂY GIẬT CÔNG TẮC */}
          <div className="desk-lamp-zone">
            <div className={`lamp-light-cone ${lampOn ? 'active' : ''}`} />

            <svg
              className="desk-lamp-svg"
              viewBox="0 0 320 390"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <ellipse cx="135" cy="364" rx="74" ry="12" fill="rgba(15, 23, 42, 0.25)" />
              <path
                d="M72 354C72 341.85 81.85 332 94 332H176C188.15 332 198 341.85 198 354V360H72V354Z"
                fill={lampOn ? '#4f46e5' : '#334155'}
              />
              <rect
                x="116"
                y="322"
                width="38"
                height="12"
                rx="6"
                fill={lampOn ? '#6366f1' : '#475569'}
              />

              <path
                d="M135 324L84 218L158 112"
                stroke={lampOn ? '#6366f1' : '#475569'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx="84"
                cy="218"
                r="11"
                fill={lampOn ? '#fbbf24' : '#64748b'}
                stroke="#1e293b"
                strokeWidth="3"
              />
              <circle
                cx="158"
                cy="112"
                r="10"
                fill={lampOn ? '#fbbf24' : '#64748b'}
                stroke="#1e293b"
                strokeWidth="3"
              />

              <circle
                cx="206"
                cy="158"
                r="22"
                fill={lampOn ? '#fef08a' : '#64748b'}
                style={{
                  filter: lampOn ? 'drop-shadow(0 0 22px #fde047)' : 'none',
                  transition: 'all 0.4s ease',
                }}
              />

              <path
                d="M148 96C156 80 176 74 194 82L254 128C262 135 260 148 250 153L168 184C157 188 146 180 146 168L148 96Z"
                fill={lampOn ? 'url(#lampShadeOn)' : 'url(#lampShadeOff)'}
              />

              <g
                className={`lamp-cord-group ${isPulling ? 'pulling' : ''}`}
                onClick={handleToggleLamp}
              >
                <rect x="212" y="156" width="44" height="125" fill="transparent" />
                <line
                  x1="234"
                  y1="158"
                  x2="234"
                  y2="246"
                  stroke={lampOn ? '#f59e0b' : '#cbd5e1'}
                  strokeWidth="3"
                  strokeDasharray="4 3"
                />
                <circle
                  cx="234"
                  cy="254"
                  r="10"
                  fill={lampOn ? '#fbbf24' : '#f8fafc'}
                  stroke={lampOn ? '#d97706' : '#64748b'}
                  strokeWidth="3"
                />
                <circle cx="234" cy="254" r="4" fill={lampOn ? '#ffffff' : '#94a3b8'} />
              </g>

              <defs>
                <linearGradient id="lampShadeOn" x1="148" y1="80" x2="255" y2="175" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#4f46e5" />
                  <stop offset="1" stopColor="#7c3aed" />
                </linearGradient>
                <linearGradient id="lampShadeOff" x1="148" y1="80" x2="255" y2="175" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#334155" />
                  <stop offset="1" stopColor="#1e293b" />
                </linearGradient>
              </defs>
            </svg>

            <button
              type="button"
              className={`lamp-hint-pill ${lampOn ? 'on' : 'off'}`}
              onClick={handleToggleLamp}
            >
              <Lightbulb size={16} />
              <span>
                {lampOn
                  ? 'Đèn đang bật • Kéo dây để tắt đèn'
                  : 'Kéo dây đèn học để thắp sáng & đăng nhập'}
              </span>
            </button>
          </div>

          {/* CỘT PHẢI: GIỚI THIỆU TRANG WEB / KHUNG ĐĂNG NHẬP / QUÊN MẬT KHẨU */}
          <div className="login-right-slot">
            <div className={`store-intro-panel ${!lampOn ? 'visible' : 'hidden'}`}>
              <div className="intro-badge">
                <Sparkles size={15} /> Không gian tri thức BookStore
              </div>

              <h2>Mỗi trang sách mở ra một chân trời mới</h2>

              <p className="intro-lead">
                Chào mừng bạn đến với <strong>BookStore Online</strong> — ngôi nhà chung của những
                tâm hồn yêu đọc sách. Nơi đây tuyển chọn hàng trăm đầu sách đặc sắc từ Toán học tư
                duy, Văn học kinh điển đến Ngoại ngữ và Truyện tranh bản quyền.
              </p>

              <p className="intro-sub">
                Chỉ cần một ánh đèn bàn ấm áp cùng một cuốn sách hay, bạn đã có thể du hành qua
                khắp thế giới tri thức. Hãy kéo dây chiếc đèn học bên cạnh để thắp sáng không gian
                và bắt đầu hành trình khám phá của riêng bạn!
              </p>

              <div className="intro-highlights">
                <div className="intro-highlight-item">
                  <ShieldCheck size={18} color="#fde047" />
                  <span>Sách bản quyền 100%</span>
                </div>
                <div className="intro-highlight-item">
                  <Gift size={18} color="#6ee7b7" />
                  <span>Quà tặng mã giảm giá 12h trưa</span>
                </div>
              </div>

              <button
                type="button"
                className="btn-turn-on-lamp"
                onClick={handleToggleLamp}
              >
                <Lightbulb size={18} /> Bật đèn để đăng nhập ngay <ArrowRight size={17} />
              </button>
            </div>

            <div className={`lamp-auth-card ${lampOn ? 'visible' : 'hidden'}`}>
              <div className="auth-header">
                <div className="auth-icon-circle">
                  {authMode === 'forgot' ? <KeyRound size={26} /> : <BookOpen size={26} />}
                </div>
                <h2 style={{ margin: '0 0 6px' }}>
                  {authMode === 'register'
                    ? 'Tạo tài khoản mới'
                    : authMode === 'forgot'
                      ? 'Khôi phục mật khẩu'
                      : 'Chào mừng trở lại'}
                </h2>
                <p className="muted" style={{ margin: 0 }}>
                  {authMode === 'register'
                    ? 'Đăng ký thành viên để nhận ưu đãi & lưu sách yêu thích'
                    : authMode === 'forgot'
                      ? forgotStep === 1
                        ? 'Nhập địa chỉ Gmail đã đăng ký để nhận mã xác minh 6 số'
                        : 'Nhập mã xác minh từ Gmail và thiết lập mật khẩu mới'
                      : 'Đăng nhập vào hệ thống nhà sách BookStore'}
                </p>
              </div>

              {error && <p className="error">{error}</p>}
              {success && <p className="success">{success}</p>}

              {/* FORM 1: ĐĂNG NHẬP HOẶC ĐĂNG KÝ */}
              {authMode !== 'forgot' && (
                <>
                  <form onSubmit={handleSubmit}>
                    {authMode === 'register' && (
                      <>
                        <input
                          placeholder="Họ và tên *"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                        />
                        <input
                          type="email"
                          placeholder="Địa chỉ Gmail (dùng để lấy lại mật khẩu) *"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </>
                    )}

                    <input
                      placeholder="Tên đăng nhập *"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                    <input
                      type="password"
                      placeholder="Mật khẩu *"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />

                    {authMode === 'login' && (
                      <div style={{ textAlign: 'right', margin: '-4px 0 12px' }}>
                        <button
                          type="button"
                          className="btn-link"
                          style={{ fontSize: 13 }}
                          onClick={() => switchMode('forgot')}
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                    )}

                    <button type="submit" className="btn-primary full-width">
                      {authMode === 'register' ? <UserPlus size={18} /> : <LogIn size={18} />}
                      {authMode === 'register' ? 'Đăng ký tài khoản' : 'Đăng nhập'}
                    </button>
                  </form>

                  <p className="auth-switch">
                    {authMode === 'register' ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() =>
                        switchMode(authMode === 'register' ? 'login' : 'register')
                      }
                    >
                      {authMode === 'register' ? 'Đăng nhập' : 'Đăng ký ngay'}
                    </button>
                  </p>
                </>
              )}

              {/* FORM 2: QUÊN MẬT KHẨU QUA GMAIL OTP */}
              {authMode === 'forgot' && forgotStep === 1 && (
                <form onSubmit={handleSendResetOtp}>
                  <input
                    type="email"
                    placeholder="Nhập địa chỉ Gmail đã đăng ký *"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                  />

                  <button
                    type="submit"
                    className="btn-primary full-width"
                    disabled={loadingReset}
                  >
                    <Mail size={18} />
                    {loadingReset ? 'Đang gửi mã qua Gmail...' : 'Gửi mã xác minh về Gmail'}
                  </button>

                  <p className="auth-switch" style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => switchMode('login')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <ArrowLeft size={14} /> Quay lại trang đăng nhập
                    </button>
                  </p>
                </form>
              )}

              {authMode === 'forgot' && forgotStep === 2 && (
                <form onSubmit={handleConfirmResetPassword}>
                  {foundUsername && (
                    <div
                      style={{
                        background: '#eef2ff',
                        color: '#3730a3',
                        padding: '8px 12px',
                        borderRadius: 8,
                        fontSize: 13,
                        marginBottom: 10,
                        border: '1px solid #c7d2fe',
                      }}
                    >
                      Tài khoản khôi phục: <strong>{foundUsername}</strong> ({resetEmail})
                    </div>
                  )}

                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Nhập mã xác minh 6 số từ Gmail *"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    style={{ letterSpacing: 4, fontWeight: 700, textAlign: 'center' }}
                    required
                  />

                  <input
                    type="password"
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự) *"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />

                  <input
                    type="password"
                    placeholder="Xác nhận lại mật khẩu mới *"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                  />

                  <button
                    type="submit"
                    className="btn-primary full-width"
                    disabled={loadingReset}
                  >
                    <CheckCircle2 size={18} />
                    {loadingReset ? 'Đang cập nhật mật khẩu...' : 'Xác minh & Đổi mật khẩu'}
                  </button>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 14,
                      fontSize: 13,
                    }}
                  >
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => switchMode('login')}
                    >
                      ← Quay lại đăng nhập
                    </button>
                    <button
                      type="button"
                      className="btn-link"
                      disabled={loadingReset}
                      onClick={handleSendResetOtp}
                    >
                      Gửi lại mã OTP
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}