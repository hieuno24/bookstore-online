import { useEffect, useState } from 'react';
import {
  Ticket,
  PlusCircle,
  Trash2,
  Power,
  Calendar,
  Tag,
  Users,
  ShoppingBag,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';

function isVoucherExpired(v) {
  if (!v?.expiresAt) return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return String(v.expiresAt) < todayStr;
}

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: '',
    type: 'percent',
    value: '10',
    title: '',
    minOrderAmount: '0',
    usageLimit: '',
    expiresAt: '',
    active: true,
  });
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const loadVouchers = async () => {
    try {
      setLoading(true);
      const res = await axiosClient.get('/admin/vouchers');
      setVouchers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Không thể tải danh sách voucher từ máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
  }, []);

  const handleAddVoucher = async (e) => {
    e.preventDefault();
    setMsg('');
    setErrMsg('');

    const cleanCode = form.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;

    const numVal = form.type === 'freeship' ? 100 : Number(form.value);
    if (form.type !== 'freeship' && (!numVal || numVal <= 0)) {
      setErrMsg('Vui lòng nhập mức giảm hợp lệ!');
      return;
    }

    const autoTitle =
      form.title.trim() ||
      (form.type === 'percent'
        ? `Giảm ${numVal}% giá trị tiền sách`
        : form.type === 'fixed'
          ? `Giảm trực tiếp ${numVal.toLocaleString('vi-VN')} ₫ tiền sách`
          : 'Miễn phí vận chuyển (0 ₫)');

    const payload = {
      code: cleanCode,
      type: form.type,
      value: numVal,
      title: autoTitle,
      minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : 0,
      usageLimit: form.usageLimit !== '' ? Number(form.usageLimit) : null,
      expiresAt: form.expiresAt || null,
      active: Boolean(form.active),
    };

    try {
      setSaving(true);
      await axiosClient.post('/admin/vouchers', payload);
      setMsg(`Đã lưu mã giảm giá "${cleanCode}" vào MySQL!`);
      setForm({
        code: '',
        type: 'percent',
        value: '10',
        title: '',
        minOrderAmount: '0',
        usageLimit: '',
        expiresAt: '',
        active: true,
      });
      await loadVouchers();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Không thể lưu mã giảm giá.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (voucher) => {
    setMsg('');
    setErrMsg('');
    try {
      await axiosClient.put(`/admin/vouchers/${voucher.id}/toggle`);
      setMsg(`Đã cập nhật trạng thái mã "${voucher.code}".`);
      await loadVouchers();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Không thể đổi trạng thái mã.');
    }
  };

  const handleDelete = async (voucher) => {
    if (!window.confirm(`Xóa mã giảm giá "${voucher.code}" khỏi hệ thống?`)) return;
    setMsg('');
    setErrMsg('');
    try {
      await axiosClient.delete(`/admin/vouchers/${voucher.id}`);
      setMsg(`Đã xóa mã "${voucher.code}".`);
      await loadVouchers();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Không thể xóa mã giảm giá.');
    }
  };

  return (
    <div style={{ maxWidth: 1120, margin: '24px auto', padding: '0 16px' }}>
      <div className="detail-layout">
        {/* CỘT TRÁI: FORM TẠO MÃ GIẢM GIÁ */}
        <form className="card" onSubmit={handleAddVoucher}>
          <h3 className="section-title">
            <PlusCircle size={20} color="#4f46e5" /> Tạo / Cập nhật mã giảm giá
          </h3>

          {msg && <p className="success">{msg}</p>}
          {errMsg && (
            <p style={{ color: '#b91c1c', background: '#fef2f2', padding: '8px 12px', borderRadius: 8, fontSize: 13.5 }}>
              {errMsg}
            </p>
          )}

          <label>Mã Voucher (viết liền, tự động viết hoa) *</label>
          <input
            type="text"
            placeholder="VD: TET2027, GIAM50K..."
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            required
          />

          <label>Loại ưu đãi *</label>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="percent">Giảm theo phần trăm (%)</option>
            <option value="fixed">Giảm số tiền cố định (VNĐ)</option>
            <option value="freeship">Miễn phí vận chuyển (Freeship)</option>
          </select>

          {form.type !== 'freeship' && (
            <>
              <label>
                {form.type === 'percent'
                  ? 'Phần trăm giảm (% — VD: 25) *'
                  : 'Số tiền giảm (VNĐ) *'}
              </label>
              <input
                type="number"
                min="1"
                max={form.type === 'percent' ? 90 : 10000000}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                required
              />
            </>
          )}

          <label>Mô tả hiển thị</label>
          <input
            type="text"
            placeholder="VD: Ưu đãi mừng năm mới giảm 25%"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />

          <label>
            <ShoppingBag size={14} color="#4f46e5" /> Giá trị đơn hàng tối thiểu (VNĐ — 0 là không giới hạn)
          </label>
          <input
            type="number"
            min="0"
            step="1000"
            value={form.minOrderAmount}
            onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
          />

          <label>
            <Users size={14} color="#4f46e5" /> Giới hạn số lượt sử dụng (bỏ trống nếu không giới hạn)
          </label>
          <input
            type="number"
            min="1"
            placeholder="VD: 50"
            value={form.usageLimit}
            onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
          />

          <label>
            <Calendar size={14} color="#4f46e5" /> Ngày hết hạn (bỏ trống nếu không giới hạn)
          </label>
          <input
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
          />

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            <span>Kích hoạt mã ngay sau khi lưu</span>
          </label>

          <button
            type="submit"
            className="btn-primary full-width"
            style={{ marginTop: 14 }}
            disabled={saving}
          >
            <Ticket size={18} /> {saving ? 'Đang lưu...' : 'Lưu mã giảm giá'}
          </button>
        </form>

        {/* CỘT PHẢI: DANH SÁCH MÃ GIẢM GIÁ */}
        <div className="card">
          <h3 className="section-title">
            <Tag size={20} color="#4f46e5" /> Danh sách mã giảm giá ({vouchers.length})
          </h3>

          {loading ? (
            <p className="muted">Đang tải danh sách mã giảm giá...</p>
          ) : vouchers.length === 0 ? (
            <p className="muted">Chưa có mã giảm giá nào.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              {vouchers.map((v) => {
                const expired = isVoucherExpired(v);
                const outOfUses =
                  v.usageLimit !== null &&
                  v.usageLimit !== undefined &&
                  Number(v.usedCount || 0) >= Number(v.usageLimit);
                const isUsable = v.active !== false && !expired && !outOfUses;

                return (
                  <div
                    key={v.id || v.code}
                    className="cart-row"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-color, #e2e8f0)',
                      opacity: isUsable ? 1 : 0.72,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ color: '#4f46e5', fontSize: 15 }}>{v.code}</strong>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background:
                              expired || outOfUses
                                ? '#fee2e2'
                                : isUsable
                                  ? '#dcfce7'
                                  : '#f1f5f9',
                            color:
                              expired || outOfUses
                                ? '#b91c1c'
                                : isUsable
                                  ? '#15803d'
                                  : '#64748b',
                          }}
                        >
                          {expired
                            ? 'Hết hạn'
                            : outOfUses
                              ? 'Hết lượt'
                              : isUsable
                                ? 'Đang bật'
                                : 'Đang tắt'}
                        </span>
                      </div>

                      <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                        {v.title || v.label}
                        {Number(v.minOrderAmount || 0) > 0
                          ? ` • Đơn tối thiểu: ${Number(v.minOrderAmount).toLocaleString('vi-VN')} ₫`
                          : ' • Mọi giá trị đơn'}
                      </p>

                      <p className="muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                        Đã dùng:{' '}
                        <strong>
                          {v.usedCount || 0}
                          {v.usageLimit ? ` / ${v.usageLimit} lượt` : ' lượt (không giới hạn)'}
                        </strong>
                        {v.expiresAt ? ` • HSD: ${v.expiresAt}` : ' • Không giới hạn ngày'}
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => handleToggleActive(v)}
                        title={v.active !== false ? 'Tắt mã' : 'Bật mã'}
                      >
                        <Power size={14} /> {v.active !== false ? 'Tắt' : 'Bật'}
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Xóa mã"
                        onClick={() => handleDelete(v)}
                      >
                        <Trash2 size={16} color="#e11d48" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}