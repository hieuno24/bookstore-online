import { useEffect, useState } from 'react';
import { UserCheck, Check, X, ExternalLink, Coins, ShieldCheck, Store, Wallet } from 'lucide-react';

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

export default function AdminSellerRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [withdraws, setWithdraws] = useState([]);
  const [withdrawFilter, setWithdrawFilter] = useState('ALL'); // ALL | REVENUE_WITHDRAW | DEPOSIT_REFUND
  const [stats, setStats] = useState({
    totalMarketplaceSales: 0,
    totalAdminCommission10: 0,
    totalSellerIncome90: 0,
    marketplaceOrderItemsCount: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [reqRes, statRes, wdRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/seller-requests`, { headers: getAuthHeaders(false) }),
        fetch(`${API_BASE}/api/admin/commission-stats`, { headers: getAuthHeaders(false) }),
        fetch(`${API_BASE}/api/admin/withdraws`, { headers: getAuthHeaders(false) }),
      ]);
      if (reqRes.ok) setRequests(await reqRes.json());
      if (statRes.ok) setStats(await statRes.json());
      if (wdRes.ok) setWithdraws(await wdRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatVnd = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';

  const handleApprove = async (id) => {
    if (!window.confirm('Xác nhận đã nhận đủ 2.000.000đ tiền cọc và cấp quyền Người bán?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/seller-requests/${id}/approve`, {
        method: 'PUT',
        headers: getAuthHeaders(false),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Lỗi duyệt yêu cầu');
      alert(data.message);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt(
      'Nhập lý do từ chối:',
      'Ảnh biên lai chuyển khoản 2.000.000đ chưa hợp lệ'
    );
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/seller-requests/${id}/reject`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ adminNote: reason }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Lỗi từ chối');
      alert(data.message);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleApproveWithdraw = async (w) => {
    const isDepositRefund = isDepositRefundReq(w);
    const note = window.prompt(
      isDepositRefund
        ? `Nhập ghi chú / mã giao dịch hoàn tiền cọc (${formatVnd(w.amount)}) cho gian hàng đã đóng:`
        : `Nhập ghi chú / mã giao dịch chuyển khoản (${formatVnd(w.amount)}) cho Shop:`,
      isDepositRefund
        ? `Đã chuyển khoản hoàn tiền cọc đóng gian hàng (${formatVnd(w.amount)})`
        : 'Đã chuyển khoản thanh toán doanh thu (90%)'
    );
    if (note === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/withdraws/${w.id}/approve`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ adminNote: note }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Lỗi duyệt yêu cầu');
      alert(data.message);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRejectWithdraw = async (w) => {
    const isDepositRefund = isDepositRefundReq(w);
    const reason = window.prompt(
      isDepositRefund
        ? 'Nhập lý do từ chối hoàn cọc (số tiền sẽ trả về mục tiền cọc của tài khoản, KHÔNG cộng vào ví doanh thu):'
        : 'Nhập lý do từ chối (tiền sẽ tự động hoàn lại vào ví Shop):',
      isDepositRefund
        ? 'Sai số tài khoản ngân hàng nhận tiền cọc'
        : 'Sai số tài khoản ngân hàng nhận tiền'
    );
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/withdraws/${w.id}/reject`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ adminNote: reason }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.message || 'Lỗi từ chối yêu cầu');
      alert(data.message);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  const cancelledCount = requests.filter((r) => r.status === 'CANCELLED').length;

  const pendingRefunds = withdraws.filter((w) => isDepositRefundReq(w) && w.status === 'PENDING');
  const pendingRefundAmount = pendingRefunds.reduce((sum, w) => sum + Number(w.amount || 0), 0);
  const totalDepositHeld = approvedCount * 2000000 + pendingRefundAmount;

  const revenueWithdrawCount = withdraws.filter((w) => !isDepositRefundReq(w)).length;
  const depositRefundCount = withdraws.filter((w) => isDepositRefundReq(w)).length;

  const filteredWithdraws = withdraws.filter((w) => {
    if (withdrawFilter === 'DEPOSIT_REFUND') return isDepositRefundReq(w);
    if (withdrawFilter === 'REVENUE_WITHDRAW') return !isDepositRefundReq(w);
    return true;
  });

  return (
    <div style={{ maxWidth: 1180, margin: '24px auto', padding: '0 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <UserCheck size={28} color="#4f46e5" />
        <h2 style={{ margin: 0 }}>Quản trị Sàn & Xét duyệt Người bán (Cọc 2tr — Hoa hồng 10%)</h2>
      </div>

      {/* 3 thẻ tổng hợp tài chính sàn cho Admin */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #059669, #10b981)',
            color: '#fff',
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.9 }}>
            <Coins size={20} /> Hoa hồng sàn Admin nhận (10%)
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>
            {formatVnd(stats.totalAdminCommission10)}
          </div>
          <div style={{ fontSize: 12, marginTop: 6, opacity: 0.9 }}>
            Trích 10% từ tổng {formatVnd(stats.totalMarketplaceSales)} doanh số các shop
          </div>
        </div>

        <div
          style={{
            background: 'var(--card-bg, #fff)',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#4f46e5', fontWeight: 600 }}>
            <ShieldCheck size={20} /> Tổng quỹ ký quỹ đang giữ
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: '#0f172a' }}>
            {formatVnd(totalDepositHeld)}
          </div>
          <div style={{ fontSize: 12, marginTop: 6, color: '#64748b' }}>
            Từ {approvedCount} shop đang hoạt động
            {pendingRefunds.length > 0 && (
              <>
                {' '}• <b style={{ color: '#b45309' }}>{formatVnd(pendingRefundAmount)} chờ hoàn cọc</b> ({pendingRefunds.length} lệnh)
              </>
            )}
          </div>
        </div>

        <div
          style={{
            background: 'var(--card-bg, #fff)',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#d97706', fontWeight: 600 }}>
            <Store size={20} /> Doanh thu đã chia cho Shop (90%)
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: '#0f172a' }}>
            {formatVnd(stats.totalSellerIncome90)}
          </div>
          <div style={{ fontSize: 12, marginTop: 6, color: '#64748b' }}>
            Trên tổng {stats.marketplaceOrderItemsCount} lượt sách bán qua các shop
          </div>
        </div>
      </div>

      {/* BẢNG DUYỆT RÚT TIỀN & HOÀN CỌC ĐÓNG GIAN HÀNG */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 20,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          overflowX: 'auto',
          marginBottom: 24,
          border: '1px solid #e0e7ff',
        }}
      >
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#1e1b4b' }}>
              <Wallet size={20} color="#4f46e5" /> Yêu cầu rút doanh thu & hoàn cọc ({withdraws.length})
            </h3>
            {pendingRefunds.length > 0 && (
              <span
                style={{
                  background: '#fef3c7',
                  color: '#b45309',
                  padding: '3px 10px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {pendingRefunds.length} hoàn cọc chờ duyệt
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { key: 'ALL', label: `Tất cả (${withdraws.length})` },
              { key: 'REVENUE_WITHDRAW', label: `Rút doanh thu (${revenueWithdrawCount})` },
              { key: 'DEPOSIT_REFUND', label: `Hoàn cọc (${depositRefundCount})` },
            ].map((tab) => {
              const active = withdrawFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setWithdrawFilter(tab.key)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: active ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                    background: active ? '#4f46e5' : '#ffffff',
                    color: active ? '#ffffff' : '#475569',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredWithdraws.length === 0 ? (
          <p style={{ color: '#64748b', margin: 0 }}>
            {withdraws.length === 0
              ? 'Chưa có yêu cầu rút tiền hoặc hoàn cọc nào từ các gian hàng.'
              : 'Không có yêu cầu nào thuộc bộ lọc này.'}
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', background: '#f8fafc' }}>
                <th style={{ padding: 12 }}>Người bán / Gian hàng</th>
                <th style={{ padding: 12 }}>Loại yêu cầu</th>
                <th style={{ padding: 12 }}>Số tiền</th>
                <th style={{ padding: 12 }}>Tài khoản ngân hàng nhận</th>
                <th style={{ padding: 12 }}>Thời gian gửi</th>
                <th style={{ padding: 12 }}>Trạng thái</th>
                <th style={{ padding: 12 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredWithdraws.map((w) => {
                const isDepositRefund = isDepositRefundReq(w);
                return (
                  <tr
                    key={w.id}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      background: isDepositRefund && w.status === 'PENDING' ? '#fffbeb' : 'transparent',
                    }}
                  >
                    <td style={{ padding: 12 }}>
                      <strong>{w.seller?.username}</strong>
                      {w.seller?.shopName && (
                        <div style={{ fontSize: 12, color: '#475569', fontWeight: 500 }}>
                          Shop: {w.seller.shopName}
                        </div>
                      )}
                      <div style={{ fontSize: 12, color: '#64748b' }}>{w.seller?.email}</div>
                    </td>
                    <td style={{ padding: 12 }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          background: isDepositRefund ? '#fef3c7' : '#eef2ff',
                          color: isDepositRefund ? '#b45309' : '#4338ca',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isDepositRefund ? 'Hoàn cọc đóng shop' : 'Rút doanh thu'}
                      </span>
                      {w.note && (
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4, maxWidth: 190 }}>
                          {w.note}
                        </div>
                      )}
                    </td>
                    <td
                      style={{
                        padding: 12,
                        fontWeight: 700,
                        color: isDepositRefund ? '#b45309' : '#4f46e5',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatVnd(w.amount)}
                    </td>
                    <td style={{ padding: 12, fontSize: 13 }}>{w.bankInfo}</td>
                    <td style={{ padding: 12, fontSize: 13, color: '#64748b', whiteSpace: 'nowrap' }}>
                      {w.createdAt ? String(w.createdAt).replace('T', ' ').substring(0, 16) : ''}
                    </td>
                    <td style={{ padding: 12, fontSize: 13 }}>
                      {w.status === 'PENDING' && (
                        <span style={{ color: '#d97706', fontWeight: 600 }}>
                          {isDepositRefund ? 'Chờ hoàn cọc' : 'Chờ chuyển khoản'}
                        </span>
                      )}
                      {w.status === 'APPROVED' && (
                        <span style={{ color: '#059669', fontWeight: 600 }}>
                          {isDepositRefund ? 'Đã hoàn tiền cọc' : 'Đã thanh toán'}
                        </span>
                      )}
                      {w.status === 'REJECTED' && (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>
                          {isDepositRefund ? 'Từ chối (Đã trả mục cọc)' : 'Từ chối (Đã hoàn ví)'}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: 12 }}>
                      {w.status === 'PENDING' ? (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => handleApproveWithdraw(w)}
                            style={{
                              background: '#10b981',
                              color: '#fff',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <Check size={15} /> {isDepositRefund ? 'Đã hoàn cọc' : 'Đã chuyển tiền'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectWithdraw(w)}
                            style={{
                              background: '#ef4444',
                              color: '#fff',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <X size={15} /> Từ chối
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>{w.adminNote || 'Đã xử lý'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Bảng duyệt hồ sơ mở gian hàng */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 20,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          overflowX: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>Danh sách hồ sơ đăng ký mở gian hàng</h3>
          {cancelledCount > 0 && (
            <span style={{ fontSize: 12.5, color: '#64748b', fontWeight: 600 }}>
              {cancelledCount} gian hàng đã chủ động đóng
            </span>
          )}
        </div>

        {loading ? (
          <p>Đang tải danh sách yêu cầu...</p>
        ) : requests.length === 0 ? (
          <p style={{ color: '#64748b' }}>Chưa có yêu cầu đăng ký bán sách nào.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: 12 }}>Tài khoản</th>
                <th style={{ padding: 12 }}>Tên gian hàng</th>
                <th style={{ padding: 12 }}>SĐT & Ngân hàng nhận 90%</th>
                <th style={{ padding: 12 }}>Biên lai cọc 2.000.000đ</th>
                <th style={{ padding: 12 }}>Trạng thái</th>
                <th style={{ padding: 12 }}>Xét duyệt</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: 12 }}>
                    <strong>{r.user?.username}</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{r.user?.email}</div>
                  </td>
                  <td style={{ padding: 12, fontWeight: 600 }}>{r.shopName}</td>
                  <td style={{ padding: 12, fontSize: 13 }}>
                    <div>SĐT: {r.phone}</div>
                    <div style={{ color: '#475569' }}>NH: {r.bankInfo}</div>
                  </td>
                  <td style={{ padding: 12 }}>
                    {r.depositProofUrl ? (
                      <a
                        href={resolveImgUrl(r.depositProofUrl)}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <img
                          src={resolveImgUrl(r.depositProofUrl)}
                          alt="Biên lai"
                          style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }}
                        />
                        <ExternalLink size={14} />
                      </a>
                    ) : (
                      'Không có'
                    )}
                  </td>
                  <td style={{ padding: 12 }}>
                    {r.status === 'PENDING' && (
                      <span style={{ color: '#d97706', fontWeight: 600 }}>Chờ duyệt</span>
                    )}
                    {r.status === 'APPROVED' && (
                      <span style={{ color: '#059669', fontWeight: 600 }}>Đã duyệt</span>
                    )}
                    {r.status === 'REJECTED' && (
                      <span style={{ color: '#dc2626', fontWeight: 600 }}>Từ chối</span>
                    )}
                    {r.status === 'CANCELLED' && (
                      <span
                        style={{
                          display: 'inline-block',
                          background: '#f1f5f9',
                          color: '#475569',
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontWeight: 600,
                          fontSize: 12.5,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Đã hủy gian hàng
                      </span>
                    )}
                  </td>
                  <td style={{ padding: 12 }}>
                    {r.status === 'PENDING' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => handleApprove(r.id)}
                          style={{
                            background: '#10b981',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: 6,
                            cursor: 'pointer',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Check size={15} /> Duyệt
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(r.id)}
                          style={{
                            background: '#ef4444',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: 6,
                            cursor: 'pointer',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <X size={15} /> Từ chối
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        {r.adminNote || 'Đã xử lý'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}