import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Upload, CheckCircle2, Clock, XCircle, ShieldAlert, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/api\/?$/, '');

function getAuthHeaders(isJson = true) {
  let token = localStorage.getItem('token') || localStorage.getItem('accessToken') || '';
  if (!token || token === 'undefined' || token === 'null') {
    try {
      const savedUser = JSON.parse(localStorage.getItem('user') || 'null');
      token = savedUser?.token || savedUser?.accessToken || savedUser?.jwt || '';
    } catch {
      token = '';
    }
  }
  const headers =
    token && token !== 'undefined' && token !== 'null'
      ? { Authorization: `Bearer ${token}` }
      : {};
  if (isJson) headers['Content-Type'] = 'application/json';
  return headers;
}

function resolveImgUrl(url) {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return url.startsWith('/uploads/') ? `${API_BASE}${url}` : `${API_BASE}/uploads/${url}`;
}

async function parseJsonSafe(res) {
  const rawText = await res.text();
  try {
    return rawText ? JSON.parse(rawText) : {};
  } catch {
    return {};
  }
}

function isDepositRefundReq(w) {
  return String(w?.requestType || '').toUpperCase() === 'DEPOSIT_REFUND';
}

export default function BecomeSellerPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [depositProofUrl, setDepositProofUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [myRequests, setMyRequests] = useState([]);
  const [myWithdraws, setMyWithdraws] = useState([]);
  const [message, setMessage] = useState({ type: '', text: '' });

  const formatVnd = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';

  const fetchData = async () => {
    try {
      const [reqRes, wdRes] = await Promise.all([
        fetch(`${API_BASE}/api/seller-requests/my`, { headers: getAuthHeaders(false) }),
        fetch(`${API_BASE}/api/seller/withdraws`, { headers: getAuthHeaders(false) }),
      ]);
      if (reqRes.ok) {
        const data = await reqRes.json();
        setMyRequests(Array.isArray(data) ? data : []);
      }
      if (wdRes.ok) {
        const wdData = await wdRes.json();
        setMyWithdraws(Array.isArray(wdData) ? wdData : []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchData();
  }, [user, navigate]);

  const handleUploadProof = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage({ type: '', text: '' });
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_BASE}/api/seller-requests/upload-proof`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: formData,
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Lỗi tải ảnh biên lai');
      setDepositProofUrl(data.url);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/api/seller-requests`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ shopName, phone, bankInfo, depositProofUrl }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Gửi yêu cầu thất bại');

      setMessage({
        type: 'success',
        text: 'Đã gửi hồ sơ đăng ký và biên lai cọc 2.000.000đ! Vui lòng chờ Admin xét duyệt.',
      });
      setShopName('');
      setPhone('');
      setBankInfo('');
      setDepositProofUrl('');
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const qrUrl = `https://img.vietqr.io/image/MB-001298745690-compact2.png?amount=2000000&addInfo=${encodeURIComponent(
    `COC BAN SACH ${user?.username || ''}`
  )}`;

  const hasApproved = myRequests.some((r) => r.status === 'APPROVED');
  const pendingDepositRefunds = myWithdraws.filter(
    (w) => isDepositRefundReq(w) && w.status === 'PENDING'
  );

  return (
    <div style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px' }}>
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 24,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          marginBottom: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Store size={28} color="#4f46e5" />
          <h2 style={{ margin: 0 }}>Đăng ký trở thành Người bán trên BookStore</h2>
        </div>

        <div
          style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: 12,
            padding: 16,
            color: '#1e3a8a',
            marginBottom: 20,
            lineHeight: 1.6,
          }}
        >
          <strong>Chính sách hợp tác gian hàng:</strong>
          <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
            <li>
              <strong>Khoản ký quỹ (Cọc bảo đảm):</strong> <b>2.000.000đ</b> nhằm chống gian lận,
              hàng giả và bảo vệ quyền lợi người mua (được hoàn trả khi ngừng kinh doanh hợp lệ).
            </li>
            <li>
              <strong>Tỷ lệ chia sẻ doanh thu:</strong> Người bán nhận <b>90%</b> giá trị mỗi đơn
              hàng bán ra, phí duy trì sàn (Admin) là <b>10%</b>.
            </li>
            <li>Tài khoản người bán vẫn giữ đầy đủ chức năng mua sách bình thường trên hệ thống.</li>
          </ul>
        </div>

        {pendingDepositRefunds.length > 0 && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              padding: 14,
              borderRadius: 12,
              marginBottom: 20,
              color: '#92400e',
              lineHeight: 1.55,
              fontSize: 14,
            }}
          >
            <strong>⏳ Bạn đang có yêu cầu hoàn tiền cọc đóng gian hàng chờ Admin xử lý:</strong>
            <div style={{ marginTop: 4 }}>
              Số tiền: <b>{formatVnd(pendingDepositRefunds[0].amount)}</b> — Tài khoản nhận:{' '}
              <b>{pendingDepositRefunds[0].bankInfo}</b>. Xem chi tiết ở bảng theo dõi bên dưới.
            </div>
          </div>
        )}

        {hasApproved && user?.role !== 'ROLE_SELLER' && (
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #6ee7b7',
              padding: 16,
              borderRadius: 12,
              marginBottom: 20,
              color: '#065f46',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <span>
              🎉 Hồ sơ của bạn đã được <b>Admin phê duyệt</b>! Vui lòng đăng nhập lại để kích hoạt
              giao diện <b>Kênh người bán</b>.
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              style={{
                background: '#059669',
                color: '#fff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 8,
                cursor: 'pointer',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              Đăng nhập lại ngay
            </button>
          </div>
        )}

        {message.text && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              marginBottom: 16,
              background: message.type === 'error' ? '#fef2f2' : '#ecfdf5',
              color: message.type === 'error' ? '#b91c1c' : '#047857',
              border: `1px solid ${message.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
            }}
          >
            {message.text}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 24 }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Tên gian hàng / Hiệu sách *
              </label>
              <input
                type="text"
                required
                placeholder="VD: Hiệu Sách Minh Tâm"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Số điện thoại liên hệ *
              </label>
              <input
                type="text"
                required
                placeholder="VD: 0912345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Tài khoản ngân hàng nhận doanh thu (90%) *
              </label>
              <input
                type="text"
                required
                placeholder="VD: MB Bank - 0912345678 - NGUYEN VAN A"
                value={bankInfo}
                onChange={(e) => setBankInfo(e.target.value)}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Ảnh biên lai chuyển khoản cọc 2.000.000đ *
              </label>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 16px',
                  background: '#f1f5f9',
                  border: '1px dashed #64748b',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                <Upload size={18} />
                {uploading ? 'Đang tải ảnh lên...' : 'Chọn ảnh biên lai chuyển khoản'}
                <input type="file" accept="image/*" hidden onChange={handleUploadProof} />
              </label>

              {depositProofUrl && (
                <div style={{ marginTop: 10 }}>
                  <img
                    src={resolveImgUrl(depositProofUrl)}
                    alt="Biên lai cọc"
                    style={{ maxHeight: 150, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || uploading}
              style={{
                marginTop: 8,
                padding: '12px 20px',
                background: '#4f46e5',
                color: '#fff',
                border: 'none',
                borderRadius: 10,
                fontWeight: 600,
                fontSize: 15,
                cursor: 'pointer',
              }}
            >
              {submitting ? 'Đang gửi hồ sơ...' : 'Gửi yêu cầu mở gian hàng (Cọc 2.000.000đ)'}
            </button>
          </form>

          <div
            style={{
              background: '#f8fafc',
              borderRadius: 12,
              padding: 16,
              border: '1px solid #e2e8f0',
              textAlign: 'center',
            }}
          >
            <strong style={{ display: 'block', marginBottom: 8, color: '#0f172a' }}>
              Quét mã VietQR nộp cọc 2.000.000đ
            </strong>
            <img
              src={qrUrl}
              alt="QR Cọc 2 triệu"
              style={{ width: '100%', maxWidth: 230, borderRadius: 10, margin: '0 auto' }}
            />
            <p style={{ fontSize: 13, color: '#475569', marginTop: 10, lineHeight: 1.5 }}>
              Ngân hàng: <b>MB Bank</b>
              <br />
              Số TK: <b>001298745690</b> (NGUYEN TRUNG HIEU)
              <br />
              Số tiền: <b>2.000.000 đ</b>
              <br />
              Nội dung: <b>COC BAN SACH {user?.username}</b>
            </p>
          </div>
        </div>
      </div>

      {/* Lịch sử hoàn tiền cọc & rút tiền */}
      {myWithdraws.length > 0 && (
        <div
          style={{
            background: 'var(--card-bg, #fff)',
            borderRadius: 16,
            padding: 24,
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            marginBottom: 24,
            border: '1px solid #e0e7ff',
          }}
        >
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#1e1b4b' }}>
            <Wallet size={20} color="#4f46e5" /> Trạng thái hoàn tiền cọc & rút tiền ({myWithdraws.length})
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13.5 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', background: '#f8fafc' }}>
                  <th style={{ padding: 10 }}>Ngày tạo</th>
                  <th style={{ padding: 10 }}>Loại yêu cầu</th>
                  <th style={{ padding: 10 }}>Số tiền</th>
                  <th style={{ padding: 10 }}>Tài khoản nhận</th>
                  <th style={{ padding: 10 }}>Trạng thái</th>
                  <th style={{ padding: 10 }}>Ghi chú từ Admin</th>
                </tr>
              </thead>
              <tbody>
                {myWithdraws.map((w) => {
                  const isDepositRefund = isDepositRefundReq(w);
                  return (
                    <tr
                      key={w.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: isDepositRefund && w.status === 'PENDING' ? '#fffbeb' : 'transparent',
                      }}
                    >
                      <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                        {w.createdAt ? String(w.createdAt).replace('T', ' ').substring(0, 16) : ''}
                      </td>
                      <td style={{ padding: 10 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 9px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 600,
                            background: isDepositRefund ? '#fef3c7' : '#eef2ff',
                            color: isDepositRefund ? '#b45309' : '#4338ca',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isDepositRefund ? 'Hoàn cọc đóng shop' : 'Rút doanh thu'}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: 10,
                          fontWeight: 700,
                          color: isDepositRefund ? '#b45309' : '#4f46e5',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatVnd(w.amount)}
                      </td>
                      <td style={{ padding: 10 }}>{w.bankInfo}</td>
                      <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                        {w.status === 'PENDING' && (
                          <span style={{ color: '#b45309', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={14} />{' '}
                            {isDepositRefund ? 'Chờ Admin hoàn tiền cọc' : 'Chờ Admin chuyển khoản'}
                          </span>
                        )}
                        {w.status === 'APPROVED' && (
                          <span style={{ color: '#059669', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={14} />{' '}
                            {isDepositRefund ? 'Đã hoàn tiền cọc' : 'Đã chuyển khoản'}
                          </span>
                        )}
                        {w.status === 'REJECTED' && (
                          <span style={{ color: '#dc2626', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <XCircle size={14} />{' '}
                            {isDepositRefund ? 'Từ chối (Đã trả về mục tiền cọc)' : 'Từ chối (Đã hoàn ví)'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: 10, color: '#64748b' }}>
                        <div>{w.adminNote || w.note || '—'}</div>
                        {w.adminNote && w.note && (
                          <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{w.note}</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lịch sử yêu cầu của tôi */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 24,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
        }}
      >
        <h3 style={{ marginTop: 0 }}>Trạng thái hồ sơ đăng ký của bạn</h3>
        {myRequests.length === 0 ? (
          <p style={{ color: '#64748b' }}>Bạn chưa gửi yêu cầu mở gian hàng nào.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {myRequests.map((req) => (
              <div
                key={req.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 14,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <strong>{req.shopName}</strong> — SĐT: {req.phone}
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    Tiền cọc: <b>{formatVnd(req.depositAmount ?? 2000000)}</b> | TK nhận tiền:{' '}
                    {req.bankInfo}
                  </div>
                  {req.status === 'REJECTED' && req.adminNote && (
                    <div style={{ color: '#dc2626', fontSize: 13, marginTop: 4 }}>
                      <ShieldAlert size={14} style={{ verticalAlign: 'middle' }} /> Lý do từ chối:{' '}
                      {req.adminNote}
                    </div>
                  )}
                  {req.status === 'CANCELLED' && req.adminNote && (
                    <div style={{ color: '#475569', fontSize: 13, marginTop: 4 }}>
                      Ghi chú: {req.adminNote}
                    </div>
                  )}
                </div>

                <div>
                  {req.status === 'PENDING' && (
                    <span
                      style={{
                        background: '#fef3c7',
                        color: '#b45309',
                        padding: '6px 12px',
                        borderRadius: 20,
                        fontWeight: 600,
                        fontSize: 13,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Clock size={15} /> Chờ Admin duyệt
                    </span>
                  )}
                  {req.status === 'APPROVED' && (
                    <span
                      style={{
                        background: '#d1fae5',
                        color: '#047857',
                        padding: '6px 12px',
                        borderRadius: 20,
                        fontWeight: 600,
                        fontSize: 13,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <CheckCircle2 size={15} /> Đã duyệt mở bán
                    </span>
                  )}
                  {req.status === 'REJECTED' && (
                    <span
                      style={{
                        background: '#fee2e2',
                        color: '#b91c1c',
                        padding: '6px 12px',
                        borderRadius: 20,
                        fontWeight: 600,
                        fontSize: 13,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <XCircle size={15} /> Bị từ chối
                    </span>
                  )}
                  {req.status === 'CANCELLED' && (
                    <span
                      style={{
                        background: '#f1f5f9',
                        color: '#475569',
                        padding: '6px 12px',
                        borderRadius: 20,
                        fontWeight: 600,
                        fontSize: 13,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <XCircle size={15} /> Đã hủy gian hàng
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}