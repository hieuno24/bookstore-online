import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Trash2,
  ShoppingBag,
  Truck,
  CreditCard,
  Package,
  CheckCircle,
  Ticket,
  Sparkles,
  X,
  QrCode,
  Copy,
  Check,
  ShieldCheck,
  Gift,
  Building2,
  Info,
  BadgeCheck,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
  FileText,
  Printer,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const SHOP_BANK = {
  bankId: 'MB',
  bankName: 'MB Bank (Ngân hàng Quân Đội)',
  accountNo: '001298745690',
  accountName: 'NGUYEN TRUNG HIEU',
};

const CANCEL_REASONS = [
  'Đặt nhầm sách hoặc muốn đổi sang cuốn khác',
  'Muốn thay đổi số lượng hoặc áp dụng thêm mã giảm giá',
  'Nhập sai địa chỉ / số điện thoại nhận hàng',
  'Thời gian giao hàng dự kiến quá lâu',
  'Không còn nhu cầu mua nữa',
  'Lý do khác',
];

const ORDER_STEPS = [
  { key: 'PLACED', label: 'Đã đặt hàng' },
  { key: 'CONFIRMED', label: 'Shop đã xác nhận' },
  { key: 'SHIPPING', label: 'Đang giao hàng' },
  { key: 'COMPLETED', label: 'Giao thành công' },
];

function getOrderStatusInfo(statusRaw) {
  const st = String(statusRaw || 'PENDING').toUpperCase();
  switch (st) {
    case 'PAID':
      return {
        label: 'Đã thanh toán — Chờ shop xác nhận',
        bg: '#dcfce7',
        color: '#15803d',
        border: '#86efac',
        stepIndex: 0,
        canCancel: true,
      };
    case 'CONFIRMED':
      return {
        label: 'Người bán đã xác nhận & đang gói hàng',
        bg: '#e0e7ff',
        color: '#3730a3',
        border: '#a5b4fc',
        stepIndex: 1,
        canCancel: true,
      };
    case 'SHIPPING':
      return {
        label: 'Đang giao hàng tới bạn',
        bg: '#dbeafe',
        color: '#1d4ed8',
        border: '#93c5fd',
        stepIndex: 2,
        canCancel: false,
      };
    case 'COMPLETED':
      return {
        label: 'Giao hàng thành công',
        bg: '#d1fae5',
        color: '#047857',
        border: '#6ee7b7',
        stepIndex: 3,
        canCancel: false,
      };
    case 'CANCELLED':
      return {
        label: 'Đơn hàng đã hủy',
        bg: '#fee2e2',
        color: '#b91c1c',
        border: '#fca5a5',
        stepIndex: -1,
        canCancel: false,
      };
    case 'PENDING':
    default:
      return {
        label: 'Chờ người bán xác nhận',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fcd34d',
        stepIndex: 0,
        canCancel: true,
      };
  }
}

export default function CheckoutPage({ cart, setCart }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [shippingMethods, setShippingMethods] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [myOrders, setMyOrders] = useState([]);

  // Danh sách voucher đang hoạt động lấy từ TiDB/MySQL
  const [activeVouchers, setActiveVouchers] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);

  const [hasTransferred, setHasTransferred] = useState(true);
  const [copiedField, setCopiedField] = useState('');

  // State cho hộp thoại hủy đơn hàng
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState(CANCEL_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState('');
  const [cancellingSubmit, setCancellingSubmit] = useState(false);

  // State cho hộp thoại Hóa đơn điện tử
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const [form, setForm] = useState({
    receiverName: user?.fullName || '',
    receiverPhone: '',
    shippingAddress: '',
    shippingMethodId: '',
    paymentMethodId: '',
    note: '',
  });

  const accountKey = user?.username || 'guest';
  const todayNoonCode = localStorage.getItem(`bookstore_today_noon_code_${accountKey}`);

  const selectedShipping = shippingMethods.find((s) => s.id === Number(form.shippingMethodId));
  const rawShippingFee = selectedShipping ? Number(selectedShipping.fee) : 0;
  const booksTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  // Chỉ tính tiền sách thuộc đúng gian hàng của voucher đã áp dụng
  const eligibleIds = Array.isArray(appliedVoucher?.eligibleBookIds)
    ? appliedVoucher.eligibleBookIds.map(Number)
    : null;

  const eligibleSubtotal = appliedVoucher
    ? eligibleIds
      ? cart
          .filter((item) => eligibleIds.includes(Number(item.id)))
          .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      : booksTotal
    : 0;

  // Tự động điền thông tin hồ sơ mặc định đã lưu ở trang /profile
  useEffect(() => {
    if (!user) return;
    let savedProfile = {};
    try {
      savedProfile = JSON.parse(localStorage.getItem(`bookstore_profile_${accountKey}`) || '{}');
    } catch {
      savedProfile = {};
    }

    setForm((f) => ({
      ...f,
      receiverName: f.receiverName || savedProfile.fullName || user.fullName || '',
      receiverPhone: f.receiverPhone || savedProfile.phone || '',
      shippingAddress: f.shippingAddress || savedProfile.address || '',
    }));
  }, [user, accountKey]);

  const loadMyOrders = () => {
    if (user) {
      axiosClient.get('/orders/my').then((res) => setMyOrders(res.data));
    }
  };

  const loadActiveVouchers = () => {
    axiosClient
      .get('/vouchers/active')
      .then((res) => {
        setActiveVouchers(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        setActiveVouchers([]);
      });
  };

  useEffect(() => {
    axiosClient.get('/shipping-methods').then((res) => {
      setShippingMethods(res.data);
      if (res.data[0]) setForm((f) => ({ ...f, shippingMethodId: res.data[0].id }));
    });
    axiosClient.get('/payment-methods').then((res) => {
      setPaymentMethods(res.data);
      if (res.data[0]) setForm((f) => ({ ...f, paymentMethodId: res.data[0].id }));
    });
    loadActiveVouchers();
    loadMyOrders();
  }, [user]);

  // Tự động làm mới trạng thái đơn hàng mỗi 10 giây
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      loadMyOrders();
    }, 10000);
    return () => clearInterval(timer);
  }, [user]);

  // Tự động áp dụng mã nếu người dùng bấm từ thông báo
  useEffect(() => {
    const pending = localStorage.getItem('pendingPromo');
    if (pending) {
      localStorage.removeItem('pendingPromo');
      setPromoInput(pending);
      if (booksTotal > 0) {
        handleApplyPromo(pending);
      }
    }
  }, []);

  // Kiểm tra lại điều kiện đơn tối thiểu theo từng gian hàng khi thay đổi giỏ hàng
  useEffect(() => {
    if (!appliedVoucher) return;
    if (booksTotal <= 0) {
      setAppliedVoucher(null);
      return;
    }
    if (Array.isArray(appliedVoucher.eligibleBookIds) && eligibleSubtotal <= 0) {
      setPromoError(
        `Mã ${appliedVoucher.code} đã được gỡ vì giỏ hàng không còn sách của gian hàng ${appliedVoucher.shopName || 'áp dụng'}.`
      );
      setAppliedVoucher(null);
      return;
    }
    const minOrder = Number(appliedVoucher.minOrderAmount || 0);
    if (minOrder > 0 && eligibleSubtotal < minOrder) {
      setPromoError(
        `Mã ${appliedVoucher.code} đã được gỡ vì giá trị sách hợp lệ (${appliedVoucher.shopName || 'shop áp dụng'}) dưới mức tối thiểu ${minOrder.toLocaleString('vi-VN')} ₫.`
      );
      setAppliedVoucher(null);
    }
  }, [booksTotal, eligibleSubtotal, appliedVoucher]);

  const handleApplyPromo = async (codeOverride) => {
    const code = (typeof codeOverride === 'string' ? codeOverride : promoInput)
      .trim()
      .toUpperCase();
    setPromoError('');

    if (!code) {
      setPromoError('Vui lòng nhập mã giảm giá.');
      return;
    }

    if (cart.length === 0 || booksTotal <= 0) {
      setPromoError('Giỏ hàng đang trống, vui lòng thêm sách trước khi áp dụng mã.');
      return;
    }

    setApplyingPromo(true);
    try {
      const res = await axiosClient.post('/vouchers/validate', {
        code,
        subtotal: booksTotal,
        items: cart.map((item) => ({ bookId: item.id, quantity: item.quantity })),
      });
      setPromoInput(res.data.code);
      setAppliedVoucher(res.data);
    } catch (err) {
      setAppliedVoucher(null);
      setPromoError(
        err.response?.data?.message || 'Mã giảm giá không hợp lệ, đã hết hạn hoặc hết lượt dùng.'
      );
    } finally {
      setApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedVoucher(null);
    setPromoInput('');
    setPromoError('');
  };

  const handleCopyText = (text, fieldKey) => {
    navigator.clipboard?.writeText(String(text));
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const updateQty = (bookId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== bookId) return item;
          const nextQty = item.quantity + delta;
          if (
            delta > 0 &&
            item.stock !== undefined &&
            item.stock !== null &&
            nextQty > Number(item.stock)
          ) {
            alert(`Kho chỉ còn tối đa ${item.stock} cuốn "${item.title}"!`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (bookId) => {
    setCart((prev) => prev.filter((item) => item.id !== bookId));
  };

  let discountAmount = 0;
  if (appliedVoucher && eligibleSubtotal > 0) {
    const val = Number(appliedVoucher.value || 0);
    if (appliedVoucher.type === 'percent') {
      discountAmount = Math.min(eligibleSubtotal, Math.round((eligibleSubtotal * val) / 100));
    } else if (appliedVoucher.type === 'fixed') {
      discountAmount = Math.min(eligibleSubtotal, val);
    }
  }

  const appliedPromoCode = appliedVoucher?.code || '';

  const isFreeShip =
    cart.length > 0 &&
    (booksTotal >= 150000 ||
      appliedPromoCode === 'FREESHIP' ||
      appliedVoucher?.type === 'freeship');

  const finalShippingFee =
    cart.length === 0 ? 0 : isFreeShip ? 0 : rawShippingFee;

  const finalTotal = Math.max(0, booksTotal - discountAmount + finalShippingFee);

  const selectedPayment = paymentMethods.find((p) => p.id === Number(form.paymentMethodId));
  const isBankTransfer =
    selectedPayment?.name?.toLowerCase().includes('chuyển khoản') ||
    selectedPayment?.name?.toLowerCase().includes('vietqr');

  const transferContent = `BOOKSTORE ${form.receiverPhone || 'THANHTOAN'}`.trim();

  const handleOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      alert('Vui lòng đăng nhập trước khi đặt hàng!');
      return navigate('/login');
    }
    if (cart.length === 0) {
      alert('Giỏ hàng đang trống!');
      return;
    }

    try {
      const isPaidNow = isBankTransfer && hasTransferred;
      const promoTags = [];
      if (appliedPromoCode) {
        const shopTag = appliedVoucher?.shopName || 'BookStore Official';
        promoTags.push(
          `Mã ${appliedPromoCode} (${shopTag})${discountAmount > 0 ? ` (-${discountAmount.toLocaleString('vi-VN')}₫)` : ' (Freeship)'}`
        );
      } else if (isFreeShip && rawShippingFee > 0) {
        promoTags.push('Freeship đơn từ 150K');
      }
      if (isPaidNow) {
        promoTags.push('Đã chuyển khoản VietQR');
      }

      const prefixNote = promoTags.length > 0 ? `[${promoTags.join(' | ')}] ` : '';

      const payload = {
        ...form,
        note: (prefixNote + (form.note || '')).trim(),
        shippingMethodId: Number(form.shippingMethodId),
        paymentMethodId: Number(form.paymentMethodId),
        promoCode: appliedPromoCode || (isFreeShip ? 'FREESHIP_AUTO' : ''),
        discountAmount,
        shippingFee: finalShippingFee,
        totalAmount: finalTotal,
        isPaid: isPaidNow,
        items: cart.map((item) => ({ bookId: item.id, quantity: item.quantity })),
      };

      const res = await axiosClient.post('/orders', payload);
      const serverTotal = Number(res.data?.totalAmount ?? finalTotal);
      alert(
        `Đặt hàng thành công! Mã đơn hàng: ${res.data.orderCode}\nTổng thanh toán: ${serverTotal.toLocaleString('vi-VN')} ₫${
          isPaidNow ? '\nTrạng thái: ĐÃ THANH TOÁN' : ''
        }`
      );
      setCart([]);
      handleRemovePromo();
      loadActiveVouchers();
      loadMyOrders();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể tạo đơn hàng.');
    }
  };

  const handleConfirmOrderPaid = async (orderId) => {
    try {
      await axiosClient.put(`/orders/${orderId}/pay`);
      loadMyOrders();
    } catch {
      alert('Không thể cập nhật trạng thái đơn hàng.');
    }
  };

  const openCancelModal = (order) => {
    setCancellingOrder(order);
    setSelectedCancelReason(CANCEL_REASONS[0]);
    setCustomCancelReason('');
  };

  const handleConfirmCancelOrder = async (e) => {
    e.preventDefault();
    if (!cancellingOrder) return;

    const finalReason =
      selectedCancelReason === 'Lý do khác'
        ? customCancelReason.trim() || 'Lý do khác'
        : customCancelReason.trim()
          ? `${selectedCancelReason} (${customCancelReason.trim()})`
          : selectedCancelReason;

    setCancellingSubmit(true);
    try {
      const res = await axiosClient.put(`/orders/${cancellingOrder.id}/cancel`, {
        reason: finalReason,
      });
      alert(res.data?.message || 'Đã hủy đơn hàng thành công!');
      setCancellingOrder(null);
      loadMyOrders();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể hủy đơn hàng này.');
    } finally {
      setCancellingSubmit(false);
    }
  };

  const isOrderPaid = (order) => {
    const status = String(order.orderStatus || '').toUpperCase();
    return (
      status === 'PAID' ||
      status === 'COMPLETED' ||
      status === 'ĐÃ THANH TOÁN' ||
      (order.note && order.note.includes('Đã chuyển khoản VietQR'))
    );
  };

  // Xuất / In hóa đơn điện tử khổ A4 (Lưu PDF hoặc in trực tiếp)
  const handlePrintInvoice = (order) => {
    const printWindow = window.open('', '_blank', 'width=860,height=920');
    if (!printWindow) {
      alert('Trình duyệt đang chặn cửa sổ bật lên (Pop-up). Vui lòng cho phép mở cửa sổ để in hóa đơn!');
      return;
    }

    const paid = isOrderPaid(order);
    const items = Array.isArray(order.items) ? order.items : [];
    const itemsSubtotal = items.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 0),
      0
    );
    const createdStr = order.createdAt
      ? String(order.createdAt).replace('T', ' ').substring(0, 16)
      : new Date().toLocaleString('vi-VN');

    const rowsHtml =
      items.length > 0
        ? items
            .map((it, idx) => {
              const title = it.book?.title || 'Sách';
              const shop = it.book?.shopDisplayName || 'BookStore Official';
              const unit = Number(it.unitPrice || 0);
              const qty = Number(it.quantity || 0);
              const line = unit * qty;
              return `
                <tr>
                  <td style="text-align:center;">${idx + 1}</td>
                  <td>
                    <strong>${title}</strong><br/>
                    <span style="font-size:11.5px;color:#64748b;">Gian hàng: ${shop}</span>
                  </td>
                  <td style="text-align:right;">${unit.toLocaleString('vi-VN')} ₫</td>
                  <td style="text-align:center;">${qty}</td>
                  <td style="text-align:right;font-weight:600;">${line.toLocaleString('vi-VN')} ₫</td>
                </tr>
              `;
            })
            .join('')
        : `
          <tr>
            <td style="text-align:center;">1</td>
            <td>Đơn hàng sách tại BookStore Online (${order.orderCode})</td>
            <td style="text-align:right;">${Number(order.totalAmount || 0).toLocaleString('vi-VN')} ₫</td>
            <td style="text-align:center;">1</td>
            <td style="text-align:right;font-weight:600;">${Number(order.totalAmount || 0).toLocaleString('vi-VN')} ₫</td>
          </tr>
        `;

    const html = `
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <title>Hóa đơn điện tử - ${order.orderCode}</title>
        <style>
          @page { size: A4; margin: 14mm; }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 24px;
            background: #ffffff;
          }
          .invoice-box {
            max-width: 780px;
            margin: auto;
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            padding: 28px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #4f46e5;
            padding-bottom: 16px;
            margin-bottom: 18px;
          }
          .brand h1 {
            margin: 0 0 4px;
            color: #4f46e5;
            font-size: 22px;
          }
          .brand p {
            margin: 2px 0;
            font-size: 12.5px;
            color: #475569;
          }
          .doc-title {
            text-align: right;
          }
          .doc-title h2 {
            margin: 0 0 6px;
            font-size: 19px;
            color: #1e1b4b;
          }
          .doc-title p {
            margin: 2px 0;
            font-size: 12.5px;
          }
          .badge-status {
            display: inline-block;
            margin-top: 6px;
            padding: 4px 10px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 700;
            background: ${paid ? '#dcfce7' : '#fef3c7'};
            color: ${paid ? '#15803d' : '#b45309'};
            border: 1px solid ${paid ? '#86efac' : '#fcd34d'};
          }
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 14px;
            margin-bottom: 18px;
            font-size: 13px;
          }
          .info-grid p { margin: 4px 0; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
            font-size: 13px;
          }
          th {
            background: #eef2ff;
            color: #1e1b4b;
            padding: 10px 8px;
            border: 1px solid #cbd5e1;
            text-align: left;
          }
          td {
            padding: 9px 8px;
            border: 1px solid #cbd5e1;
          }
          .totals {
            width: 320px;
            margin-left: auto;
            font-size: 13.5px;
          }
          .totals div {
            display: flex;
            justify-content: space-between;
            padding: 5px 0;
          }
          .totals .grand {
            border-top: 2px solid #4f46e5;
            margin-top: 6px;
            padding-top: 8px;
            font-size: 16px;
            font-weight: 700;
            color: #4f46e5;
          }
          .footer-sign {
            display: flex;
            justify-content: space-between;
            margin-top: 30px;
            padding-top: 16px;
            border-top: 1px dashed #cbd5e1;
            font-size: 12.5px;
          }
          .digital-stamp {
            border: 2px solid #059669;
            background: #ecfdf5;
            color: #047857;
            padding: 10px 14px;
            border-radius: 8px;
            max-width: 310px;
          }
          @media print {
            body { padding: 0; }
            .invoice-box { border: none; padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="invoice-box">
          <div class="header">
            <div class="brand">
              <h1>BOOKSTORE ONLINE</h1>
              <p>Hệ thống Sàn Thương Mại Điện Tử Sách Bản Quyền</p>
              <p>MST: 0109876543 • Địa chỉ: Hà Nội, Việt Nam</p>
              <p>Hotline hỗ trợ: 1900 6868 • Email: support@bookstore.vn</p>
            </div>
            <div class="doc-title">
              <h2>HÓA ĐƠN ĐIỆN TỬ</h2>
              <p>Mã đơn hàng: <strong>${order.orderCode}</strong></p>
              <p>Ngày lập: ${createdStr}</p>
              <span class="badge-status">${paid ? 'ĐÃ THANH TOÁN' : 'THANH TOÁN KHI NHẬN HÀNG (COD)'}</span>
            </div>
          </div>

          <div class="info-grid">
            <div>
              <p><strong>KHÁCH HÀNG / NGƯỜI NHẬN:</strong></p>
              <p>Họ và tên: <strong>${order.receiverName || ''}</strong></p>
              <p>Điện thoại: ${order.receiverPhone || ''}</p>
              <p>Địa chỉ giao: ${order.shippingAddress || ''}</p>
            </div>
            <div>
              <p><strong>THÔNG TIN GIAO DỊCH:</strong></p>
              <p>Tài khoản mua: <strong>${user?.username || ''}</strong></p>
              <p>Vận chuyển: ${order.shippingMethod?.name || 'Tiêu chuẩn'}</p>
              <p>Thanh toán: ${order.paymentMethod?.name || 'COD'}</p>
              ${order.note ? `<p>Ghi chú: ${order.note}</p>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:42px;text-align:center;">STT</th>
                <th>Tên sách / Gian hàng cung cấp</th>
                <th style="width:115px;text-align:right;">Đơn giá</th>
                <th style="width:55px;text-align:center;">SL</th>
                <th style="width:125px;text-align:right;">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="totals">
            ${
              itemsSubtotal > 0
                ? `<div><span>Tạm tính tiền hàng:</span><strong>${itemsSubtotal.toLocaleString('vi-VN')} ₫</strong></div>`
                : ''
            }
            <div class="grand">
              <span>TỔNG THANH TOÁN:</span>
              <span>${Number(order.totalAmount || 0).toLocaleString('vi-VN')} ₫</span>
            </div>
          </div>

          <div class="footer-sign">
            <div style="text-align:center;min-width:180px;">
              <strong>NGƯỜI MUA HÀNG</strong>
              <p style="color:#64748b;margin-top:4px;">(Ký, ghi rõ họ tên)</p>
              <p style="margin-top:34px;font-weight:600;">${order.receiverName || ''}</p>
            </div>

            <div class="digital-stamp">
              <strong>✓ XÁC THỰC CHỮ KÝ ĐIỆN TỬ</strong><br/>
              Đơn vị phát hành: <strong>BOOKSTORE ONLINE</strong><br/>
              Ngày ký: ${createdStr}<br/>
              <span style="font-size:11px;">Chứng từ có giá trị xác nhận giao dịch & bảo hành đổi trả trong 7 ngày.</span>
            </div>
          </div>
        </div>
        <script>
          window.onload = function() {
            window.focus();
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const noonVoucherObj = todayNoonCode
    ? activeVouchers.find((v) => v.code === todayNoonCode)
    : null;

  return (
    <div>
      {/* BANNER TRANG THANH TOÁN */}
      <div className="checkout-banner">
        <div className="checkout-shape-1" />
        <div className="checkout-shape-2" />

        <div className="checkout-banner-left">
          <div className="checkout-steps">
            <span className="step done">1. Chọn sách</span>
            <span className="step-arrow">→</span>
            <span className="step active">2. Thanh toán & VietQR</span>
            <span className="step-arrow">→</span>
            <span className="step">3. Giao tận tay</span>
          </div>
          <h2>Hoàn tất đơn hàng của bạn</h2>
          <p>
            Hỗ trợ quét mã VietQR nhanh chóng, miễn phí giao hàng đơn từ 150.000 ₫ và tặng quà
            mã giảm giá ngẫu nhiên lúc 12h trưa mỗi ngày.
          </p>
        </div>

        <div className="checkout-banner-badges">
          <div className="checkout-perk-card">
            <QrCode size={24} color="#fde047" />
            <div>
              <strong>VietQR 24/7</strong>
              <span>Xác nhận tức thì</span>
            </div>
          </div>
          <div className="checkout-perk-card">
            <Gift size={24} color="#6ee7b7" />
            <div>
              <strong>Quà 12h trưa</strong>
              <span>Giảm tới 50%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-layout">
        {/* CỘT TRÁI: GIỎ HÀNG & MÃ GIẢM GIÁ */}
        <div className="card">
          <h3 className="section-title">
            <ShoppingBag size={20} color="#4f46e5" /> Giỏ hàng của bạn ({cart.length} sản phẩm)
          </h3>

          {cart.length === 0 ? (
            <p className="muted" style={{ marginTop: 12 }}>
              Chưa có sản phẩm nào trong giỏ.
            </p>
          ) : (
            cart.map((item) => {
              const isItemEligible =
                appliedVoucher && eligibleIds ? eligibleIds.includes(Number(item.id)) : null;

              return (
                <div key={item.id} className="cart-row">
                  <div>
                    <strong>{item.title}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <p className="muted" style={{ margin: 0 }}>
                        {item.unitPrice.toLocaleString('vi-VN')} ₫
                      </p>
                      {isItemEligible === true && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 10,
                            background: '#dcfce7',
                            color: '#15803d',
                          }}
                        >
                          Áp dụng {appliedVoucher.code}
                        </span>
                      )}
                      {isItemEligible === false && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '1px 7px',
                            borderRadius: 10,
                            background: '#f1f5f9',
                            color: '#64748b',
                          }}
                        >
                          Khác shop — không giảm
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="qty-controls">
                    <button type="button" onClick={() => updateQty(item.id, -1)}>
                      -
                    </button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => updateQty(item.id, 1)}>
                      +
                    </button>
                    <button type="button" className="btn-icon" onClick={() => removeItem(item.id)}>
                      <Trash2 size={16} color="#e11d48" />
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {/* Khung áp dụng mã giảm giá theo từng gian hàng */}
          <div className="promo-code-box">
            <label style={{ marginBottom: 6 }}>
              <Ticket size={16} color="#4f46e5" /> Mã giảm giá / Ưu đãi theo gian hàng
            </label>

            <div className="promo-input-row">
              <input
                type="text"
                placeholder="Nhập mã giảm giá..."
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 'none' }}
                disabled={applyingPromo}
                onClick={() => handleApplyPromo()}
              >
                {applyingPromo ? 'Đang kiểm tra...' : 'Áp dụng'}
              </button>
            </div>

            {!appliedVoucher && activeVouchers.length > 0 && (
              <div className="promo-quick-chips">
                <span>Chọn nhanh:</span>
                {noonVoucherObj && (
                  <button
                    type="button"
                    className="chip-noon"
                    title={`${noonVoucherObj.title || noonVoucherObj.code} • ${noonVoucherObj.shopName || 'BookStore Official'}`}
                    onClick={() => handleApplyPromo(noonVoucherObj.code)}
                  >
                    <Gift size={12} /> {noonVoucherObj.code} (-{Number(noonVoucherObj.value)}%)
                  </button>
                )}
                {activeVouchers.slice(0, 6).map((v) => {
                  const valNum = Number(v.value || 0);
                  const minOrder = Number(v.minOrderAmount || 0);
                  const shopTag = v.shopName || 'BookStore Official';
                  return (
                    <button
                      key={v.id || v.code}
                      type="button"
                      title={`${v.title || v.code} • Áp dụng cho ${shopTag}${
                        minOrder > 0 ? ` (từ ${minOrder.toLocaleString('vi-VN')} ₫)` : ''
                      }`}
                      onClick={() => handleApplyPromo(v.code)}
                    >
                      {v.code === 'SACHMOI30' && <Sparkles size={12} />}
                      {v.type === 'freeship' && <Truck size={12} />}
                      {v.code}{' '}
                      {v.type === 'percent'
                        ? `(-${valNum}%)`
                        : v.type === 'fixed'
                          ? `(-${Math.round(valNum / 1000)}K)`
                          : ''}
                      {` • ${shopTag}`}
                      {minOrder > 0 ? ` • từ ${Math.round(minOrder / 1000)}K` : ''}
                    </button>
                  );
                })}
              </div>
            )}

            {promoError && (
              <p className="error" style={{ marginTop: 8, marginBottom: 0 }}>
                {promoError}
              </p>
            )}

            {appliedVoucher && (
              <div className="promo-applied-tag">
                <div>
                  <strong>
                    Đã áp dụng mã: {appliedVoucher.code} ({appliedVoucher.shopName || 'BookStore Official'})
                  </strong>
                  <span>
                    {appliedVoucher.title || 'Ưu đãi hợp lệ'}
                    {eligibleSubtotal > 0 && eligibleSubtotal < booksTotal
                      ? ` • Tính giảm trên ${eligibleSubtotal.toLocaleString('vi-VN')} ₫ sách hợp lệ`
                      : ''}
                  </span>
                </div>
                <button type="button" onClick={handleRemovePromo} title="Gỡ mã giảm giá">
                  <X size={15} />
                </button>
              </div>
            )}
          </div>

          {cart.length > 0 && booksTotal < 150000 && !isFreeShip && (
            <div className="freeship-hint">
              <Truck size={15} /> Mua thêm{' '}
              <strong>{(150000 - booksTotal).toLocaleString('vi-VN')} ₫</strong> để được{' '}
              <strong>Miễn phí vận chuyển</strong>!
            </div>
          )}

          <div className="summary-box">
            <p style={{ display: 'flex', justifyContent: 'space-between', margin: '6px 0' }}>
              <span>Tạm tính tiền sách:</span>
              <strong>{booksTotal.toLocaleString('vi-VN')} ₫</strong>
            </p>

            {appliedVoucher && eligibleSubtotal > 0 && eligibleSubtotal < booksTotal && (
              <p
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  margin: '6px 0',
                  fontSize: '0.9rem',
                  color: '#475569',
                }}
              >
                <span>Áp dụng cho ({appliedVoucher.shopName || 'BookStore Official'}):</span>
                <strong>{eligibleSubtotal.toLocaleString('vi-VN')} ₫</strong>
              </p>
            )}

            {discountAmount > 0 && (
              <p
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  margin: '6px 0',
                  color: '#059669',
                }}
              >
                <span>Giảm giá ({appliedPromoCode}):</span>
                <strong>-{discountAmount.toLocaleString('vi-VN')} ₫</strong>
              </p>
            )}

            <p style={{ display: 'flex', justifyContent: 'space-between', margin: '6px 0' }}>
              <span>Phí giao hàng:</span>
              {isFreeShip ? (
                <strong style={{ color: '#059669' }}>
                  Miễn phí (0 ₫){' '}
                  {rawShippingFee > 0 && (
                    <del style={{ color: '#94a3b8', fontWeight: 500, marginLeft: 4 }}>
                      {rawShippingFee.toLocaleString('vi-VN')} ₫
                    </del>
                  )}
                </strong>
              ) : (
                <strong>{finalShippingFee.toLocaleString('vi-VN')} ₫</strong>
              )}
            </p>

            <hr style={{ border: 'none', borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />

            <p
              className="price big-price"
              style={{
                marginBottom: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>Tổng thanh toán:</span>
              <span>{finalTotal.toLocaleString('vi-VN')} ₫</span>
            </p>
          </div>

          <div className="checkout-guarantee">
            <ShieldCheck size={18} color="#059669" />
            <span>Cam kết sách bản quyền 100% — Đổi trả miễn phí trong 7 ngày nếu lỗi in ấn.</span>
          </div>
        </div>

        {/* CỘT PHẢI: THÔNG TIN GIAO HÀNG & MÃ QR THANH TOÁN */}
        <form className="card" onSubmit={handleOrder}>
          <h3 className="section-title">
            <Truck size={20} color="#4f46e5" /> Thông tin giao hàng & Thanh toán
          </h3>
          <input
            placeholder="Họ tên người nhận *"
            value={form.receiverName}
            onChange={(e) => setForm({ ...form, receiverName: e.target.value })}
            required
          />
          <input
            placeholder="Số điện thoại nhận hàng *"
            value={form.receiverPhone}
            onChange={(e) => setForm({ ...form, receiverPhone: e.target.value })}
            required
          />
          <textarea
            rows="2"
            placeholder="Địa chỉ giao hàng chi tiết *"
            value={form.shippingAddress}
            onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
            required
          />

          <label>
            <Truck size={15} color="#4f46e5" /> Hình thức giao hàng
          </label>
          <select
            value={form.shippingMethodId}
            onChange={(e) => setForm({ ...form, shippingMethodId: e.target.value })}
          >
            {shippingMethods.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} - {Number(s.fee).toLocaleString('vi-VN')} ₫ ({s.estimatedDays})
              </option>
            ))}
          </select>

          <label>
            <CreditCard size={15} color="#4f46e5" /> Phương thức thanh toán
          </label>
          <select
            value={form.paymentMethodId}
            onChange={(e) => setForm({ ...form, paymentMethodId: e.target.value })}
          >
            {paymentMethods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {isBankTransfer && (
            <div className="vietqr-panel">
              <div className="vietqr-header">
                <QrCode size={18} />
                <span>Quét mã VietQR để thanh toán nhanh</span>
              </div>

              <div className="vietqr-body">
                <div className="vietqr-img-box">
                  <img
                    src={`https://img.vietqr.io/image/${SHOP_BANK.bankId}-${SHOP_BANK.accountNo}-compact2.png?amount=${Math.max(
                      0,
                      Math.round(Number(finalTotal) || 0)
                    )}&addInfo=${encodeURIComponent(
                      transferContent
                    )}&accountName=${encodeURIComponent(SHOP_BANK.accountName)}`}
                    alt="Mã QR thanh toán"
                    style={{
                      width: '100%',
                      maxWidth: 230,
                      height: 'auto',
                      borderRadius: 10,
                      margin: '0 auto',
                      display: 'block',
                    }}
                  />
                  <small>Mở App Ngân hàng bất kỳ để quét</small>
                </div>

                <div className="vietqr-details">
                  <div className="bank-row">
                    <span className="bank-label">
                      <Building2 size={13} /> Ngân hàng:
                    </span>
                    <strong>{SHOP_BANK.bankName}</strong>
                  </div>

                  <div className="bank-row">
                    <span className="bank-label">Chủ tài khoản:</span>
                    <strong>{SHOP_BANK.accountName}</strong>
                  </div>

                  <div className="bank-row copyable">
                    <div>
                      <span className="bank-label">Số tài khoản:</span>
                      <strong className="mono-text">{SHOP_BANK.accountNo}</strong>
                    </div>
                    <button
                      type="button"
                      className="copy-mini-btn"
                      onClick={() => handleCopyText(SHOP_BANK.accountNo, 'acc')}
                    >
                      {copiedField === 'acc' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedField === 'acc' ? 'Đã chép' : 'Sao chép'}
                    </button>
                  </div>

                  <div className="bank-row copyable">
                    <div>
                      <span className="bank-label">Số tiền chuyển:</span>
                      <strong className="price" style={{ fontSize: '0.98rem', margin: 0 }}>
                        {finalTotal.toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                    <button
                      type="button"
                      className="copy-mini-btn"
                      onClick={() => handleCopyText(finalTotal, 'amount')}
                    >
                      {copiedField === 'amount' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedField === 'amount' ? 'Đã chép' : 'Sao chép'}
                    </button>
                  </div>

                  <div className="bank-row copyable">
                    <div>
                      <span className="bank-label">Nội dung CK:</span>
                      <strong className="mono-text">{transferContent}</strong>
                    </div>
                    <button
                      type="button"
                      className="copy-mini-btn"
                      onClick={() => handleCopyText(transferContent, 'content')}
                    >
                      {copiedField === 'content' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedField === 'content' ? 'Đã chép' : 'Sao chép'}
                    </button>
                  </div>
                </div>
              </div>

              <label className="transfer-confirm-box">
                <input
                  type="checkbox"
                  checked={hasTransferred}
                  onChange={(e) => setHasTransferred(e.target.checked)}
                />
                <span>
                  Tôi đã quét mã và hoàn tất chuyển khoản{' '}
                  <strong>{finalTotal.toLocaleString('vi-VN')} ₫</strong> (Đánh dấu đơn hàng:{' '}
                  <b style={{ color: '#059669' }}>Đã thanh toán</b>)
                </span>
              </label>

              <div className="vietqr-note">
                <Info size={14} style={{ flexShrink: 0 }} />
                <span>
                  Sau khi chuyển khoản thành công, bấm nút <strong>Xác nhận đặt hàng</strong> bên
                  dưới để hệ thống ghi nhận đơn hàng đã thanh toán.
                </span>
              </div>
            </div>
          )}

          <input
            placeholder="Ghi chú đơn hàng (tùy chọn)"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />

          <button type="submit" className="btn-primary full-width">
            <CheckCircle size={18} />{' '}
            {isBankTransfer && hasTransferred
              ? `Tôi đã chuyển khoản & Đặt hàng (${finalTotal.toLocaleString('vi-VN')} ₫)`
              : `Xác nhận đặt hàng (${finalTotal.toLocaleString('vi-VN')} ₫)`}
          </button>
        </form>
      </div>

      {/* LỊCH SỬ ĐƠN HÀNG & THEO DÕI TRẠNG THÁI (ĐÓNG TRONG KHUNG CUỘN) */}
      {user && (
        <div className="card" style={{ marginTop: 24 }}>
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
            <div>
              <h3 className="section-title" style={{ margin: 0 }}>
                <Package size={20} color="#4f46e5" /> Lịch sử & Theo dõi đơn hàng của tôi (
                {myOrders.length})
              </h3>
              {myOrders.length > 2 && (
                <span className="muted" style={{ fontSize: 12 }}>
                  Cuộn lên/xuống trong khung bên dưới để xem tất cả đơn hàng
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: 13 }}
              onClick={loadMyOrders}
              title="Làm mới trạng thái đơn hàng"
            >
              <RefreshCw size={14} /> Cập nhật trạng thái
            </button>
          </div>

          {myOrders.length === 0 ? (
            <p className="muted">Bạn chưa có đơn hàng nào.</p>
          ) : (
            <div
              style={{
                maxHeight: 560,
                overflowY: 'auto',
                paddingRight: 8,
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 12,
                background: 'rgba(248, 250, 252, 0.45)',
              }}
            >
              {myOrders.map((o) => {
                const paid = isOrderPaid(o);
                const statusMeta = getOrderStatusInfo(o.orderStatus);
                const isCancelled = String(o.orderStatus || '').toUpperCase() === 'CANCELLED';
                const isBankOrder =
                  o.paymentMethod?.name?.toLowerCase().includes('chuyển khoản') ||
                  o.paymentMethod?.name?.toLowerCase().includes('vietqr');

                return (
                  <div
                    key={o.id}
                    className="review-item"
                    style={{
                      borderRadius: 12,
                      padding: 16,
                      marginBottom: 12,
                      border: `1px solid ${isCancelled ? '#fecaca' : '#e2e8f0'}`,
                      background: isCancelled ? '#fffafa' : 'var(--card-bg, #ffffff)',
                    }}
                  >
                    <div
                      className="review-header"
                      style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}
                    >
                      <div>
                        <strong style={{ fontSize: '1.02rem', color: '#4f46e5' }}>
                          Mã đơn: {o.orderCode}
                        </strong>
                        {o.createdAt && (
                          <span className="muted" style={{ fontSize: 12, marginLeft: 10 }}>
                            {String(o.createdAt).replace('T', ' ').substring(0, 16)}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '5px 11px',
                            borderRadius: 20,
                            fontSize: 12.5,
                            fontWeight: 700,
                            background: statusMeta.bg,
                            color: statusMeta.color,
                            border: `1px solid ${statusMeta.border}`,
                          }}
                        >
                          {isCancelled ? (
                            <XCircle size={14} />
                          ) : statusMeta.stepIndex === 3 ? (
                            <CheckCircle size={14} />
                          ) : statusMeta.stepIndex === 2 ? (
                            <Truck size={14} />
                          ) : (
                            <Clock size={14} />
                          )}
                          {statusMeta.label}
                        </span>

                        {!isCancelled && (
                          <>
                            {paid ? (
                              <span className="badge badge-paid">
                                <BadgeCheck size={14} /> Đã thanh toán
                              </span>
                            ) : (
                              isBankOrder && (
                                <button
                                  type="button"
                                  className="btn-confirm-paid"
                                  onClick={() => handleConfirmOrderPaid(o.id)}
                                >
                                  Xác nhận đã chuyển khoản
                                </button>
                              )
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Thanh tiến trình 4 bước xử lý đơn hàng */}
                    {!isCancelled && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: 8,
                          margin: '12px 0 14px',
                          padding: '10px 12px',
                          background: '#f8fafc',
                          borderRadius: 10,
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        {ORDER_STEPS.map((st, idx) => {
                          const isDone = idx <= statusMeta.stepIndex;
                          const isCurrent = idx === statusMeta.stepIndex;
                          return (
                            <div
                              key={st.key}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                gap: 4,
                              }}
                            >
                              <div
                                style={{
                                  width: 24,
                                  height: 24,
                                  borderRadius: '50%',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: 12,
                                  fontWeight: 700,
                                  background: isDone ? '#4f46e5' : '#e2e8f0',
                                  color: isDone ? '#ffffff' : '#64748b',
                                  boxShadow: isCurrent ? '0 0 0 3px #c7d2fe' : 'none',
                                }}
                              >
                                {idx + 1}
                              </div>
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: isCurrent ? 700 : 500,
                                  color: isDone ? '#1e1b4b' : '#94a3b8',
                                }}
                              >
                                {st.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Danh sách sách trong đơn */}
                    {Array.isArray(o.items) && o.items.length > 0 && (
                      <div
                        style={{
                          background: '#f8fafc',
                          borderRadius: 8,
                          padding: '8px 12px',
                          marginBottom: 8,
                          fontSize: 13,
                        }}
                      >
                        {o.items.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '3px 0',
                            }}
                          >
                            <span>
                              • <strong>{item.book?.title || 'Sách'}</strong> × {item.quantity}
                            </span>
                            <span>
                              {(Number(item.unitPrice || 0) * Number(item.quantity || 0)).toLocaleString(
                                'vi-VN'
                              )}{' '}
                              ₫
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="muted" style={{ margin: '4px 0' }}>
                      Giao tới: {o.receiverName} ({o.receiverPhone}) — {o.shippingAddress}
                    </p>
                    <p className="muted" style={{ margin: '4px 0' }}>
                      Vận chuyển: {o.shippingMethod?.name} | Thanh toán: {o.paymentMethod?.name}
                    </p>

                    {o.note && (
                      <p
                        style={{
                          margin: '6px 0',
                          fontSize: '0.85rem',
                          color: isCancelled ? '#dc2626' : '#059669',
                          fontWeight: 600,
                        }}
                      >
                        {isCancelled ? o.note : `Ưu đãi & Ghi chú: ${o.note}`}
                      </p>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        marginTop: 10,
                        paddingTop: 10,
                        borderTop: '1px dashed #e2e8f0',
                      }}
                    >
                      <p className="price" style={{ margin: 0 }}>
                        Tổng tiền: {Number(o.totalAmount).toLocaleString('vi-VN')} ₫
                      </p>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            style={{
                              background: '#eef2ff',
                              color: '#4338ca',
                              border: '1px solid #c7d2fe',
                              padding: '7px 14px',
                              borderRadius: 8,
                              fontWeight: 600,
                              fontSize: 13,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <FileText size={15} /> Xem & In hóa đơn
                          </button>
                        )}

                        {statusMeta.canCancel && (
                          <button
                            type="button"
                            onClick={() => openCancelModal(o)}
                            style={{
                              background: '#fee2e2',
                              color: '#b91c1c',
                              border: '1px solid #fca5a5',
                              padding: '7px 14px',
                              borderRadius: 8,
                              fontWeight: 600,
                              fontSize: 13,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <XCircle size={15} /> Hủy đơn hàng
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* HỘP THOẠI XEM & IN HÓA ĐƠN ĐIỆN TỬ */}
      {invoiceOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: 16,
              maxWidth: 680,
              width: '100%',
              padding: 24,
              boxShadow: '0 24px 48px rgba(0,0,0,0.25)',
              maxHeight: '92vh',
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '2px solid #4f46e5',
                paddingBottom: 14,
                marginBottom: 16,
                gap: 10,
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#4f46e5',
                    letterSpacing: 0.6,
                  }}
                >
                  HÓA ĐƠN GIÁ TRỊ GIA TĂNG / CHỨNG TỪ ĐIỆN TỬ
                </span>
                <h3 style={{ margin: '2px 0 0', fontSize: 20, color: '#1e1b4b' }}>
                  BOOKSTORE ONLINE — #{invoiceOrder.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: 8,
                  padding: 6,
                  cursor: 'pointer',
                  color: '#475569',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: 14,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
                fontSize: 13.5,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  THÔNG TIN NGƯỜI NHẬN
                </div>
                <div>
                  Họ tên: <strong>{invoiceOrder.receiverName}</strong>
                </div>
                <div>Điện thoại: {invoiceOrder.receiverPhone}</div>
                <div>Địa chỉ: {invoiceOrder.shippingAddress}</div>
              </div>

              <div>
                <div style={{ fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  CHI TIẾT ĐƠN HÀNG
                </div>
                <div>
                  Ngày lập:{' '}
                  {invoiceOrder.createdAt
                    ? String(invoiceOrder.createdAt).replace('T', ' ').substring(0, 16)
                    : ''}
                </div>
                <div>Vận chuyển: {invoiceOrder.shippingMethod?.name}</div>
                <div>Thanh toán: {invoiceOrder.paymentMethod?.name}</div>
                <div style={{ marginTop: 4 }}>
                  Trạng thái:{' '}
                  <strong
                    style={{
                      color: isOrderPaid(invoiceOrder) ? '#059669' : '#d97706',
                    }}
                  >
                    {isOrderPaid(invoiceOrder) ? 'ĐÃ THANH TOÁN' : 'CHƯA THANH TOÁN (COD)'}
                  </strong>
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto', marginBottom: 16 }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 13.5,
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr style={{ background: '#eef2ff', color: '#1e1b4b' }}>
                    <th style={{ padding: 10, border: '1px solid #cbd5e1' }}>STT</th>
                    <th style={{ padding: 10, border: '1px solid #cbd5e1' }}>Tên sách</th>
                    <th style={{ padding: 10, border: '1px solid #cbd5e1', textAlign: 'right' }}>
                      Đơn giá
                    </th>
                    <th style={{ padding: 10, border: '1px solid #cbd5e1', textAlign: 'center' }}>
                      SL
                    </th>
                    <th style={{ padding: 10, border: '1px solid #cbd5e1', textAlign: 'right' }}>
                      Thành tiền
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Array.isArray(invoiceOrder.items) && invoiceOrder.items.length > 0 ? (
                    invoiceOrder.items.map((it, idx) => {
                      const unit = Number(it.unitPrice || 0);
                      const qty = Number(it.quantity || 0);
                      return (
                        <tr key={it.id || idx}>
                          <td
                            style={{
                              padding: 9,
                              border: '1px solid #cbd5e1',
                              textAlign: 'center',
                            }}
                          >
                            {idx + 1}
                          </td>
                          <td style={{ padding: 9, border: '1px solid #cbd5e1' }}>
                            <strong>{it.book?.title || 'Sách'}</strong>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>
                              Gian hàng: {it.book?.shopDisplayName || 'BookStore Official'}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: 9,
                              border: '1px solid #cbd5e1',
                              textAlign: 'right',
                            }}
                          >
                            {unit.toLocaleString('vi-VN')} ₫
                          </td>
                          <td
                            style={{
                              padding: 9,
                              border: '1px solid #cbd5e1',
                              textAlign: 'center',
                            }}
                          >
                            {qty}
                          </td>
                          <td
                            style={{
                              padding: 9,
                              border: '1px solid #cbd5e1',
                              textAlign: 'right',
                              fontWeight: 600,
                            }}
                          >
                            {(unit * qty).toLocaleString('vi-VN')} ₫
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        style={{ padding: 9, border: '1px solid #cbd5e1', textAlign: 'center' }}
                      >
                        1
                      </td>
                      <td style={{ padding: 9, border: '1px solid #cbd5e1' }}>
                        Đơn hàng sách tại BookStore Online ({invoiceOrder.orderCode})
                      </td>
                      <td
                        style={{ padding: 9, border: '1px solid #cbd5e1', textAlign: 'right' }}
                      >
                        {Number(invoiceOrder.totalAmount || 0).toLocaleString('vi-VN')} ₫
                      </td>
                      <td
                        style={{ padding: 9, border: '1px solid #cbd5e1', textAlign: 'center' }}
                      >
                        1
                      </td>
                      <td
                        style={{
                          padding: 9,
                          border: '1px solid #cbd5e1',
                          textAlign: 'right',
                          fontWeight: 600,
                        }}
                      >
                        {Number(invoiceOrder.totalAmount || 0).toLocaleString('vi-VN')} ₫
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {invoiceOrder.note && (
              <div
                style={{
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  color: '#047857',
                  padding: '8px 12px',
                  borderRadius: 8,
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                <strong>Ưu đãi & Ghi chú:</strong> {invoiceOrder.note}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 10,
                background: '#eef2ff',
                marginBottom: 18,
              }}
            >
              <div style={{ fontSize: 12.5, color: '#047857', fontWeight: 600 }}>
                ✓ Chữ ký số điện tử: BOOKSTORE ONLINE (MST: 0109876543)
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#4338ca' }}>
                TỔNG THANH TOÁN: {Number(invoiceOrder.totalAmount).toLocaleString('vi-VN')} ₫
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                style={{
                  padding: '10px 16px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => handlePrintInvoice(invoiceOrder)}
                style={{
                  padding: '10px 18px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#4f46e5',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Printer size={16} /> In hóa đơn / Lưu PDF (A4)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HỘP THOẠI CHỌN LÝ DO HỦY ĐƠN HÀNG */}
      {cancellingOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: 'var(--card-bg, #ffffff)',
              borderRadius: 16,
              maxWidth: 480,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c' }}>
                <AlertTriangle size={22} /> Hủy đơn hàng #{cancellingOrder.orderCode}
              </h3>
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: 14, color: '#475569', marginTop: 0 }}>
              Vui lòng cho chúng tôi biết lý do bạn muốn hủy đơn hàng này:
            </p>

            <form onSubmit={handleConfirmCancelOrder}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                {CANCEL_REASONS.map((reason) => (
                  <label
                    key={reason}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      border:
                        selectedCancelReason === reason
                          ? '1.5px solid #4f46e5'
                          : '1px solid #e2e8f0',
                      background: selectedCancelReason === reason ? '#eef2ff' : 'transparent',
                      cursor: 'pointer',
                      fontSize: 14,
                    }}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      value={reason}
                      checked={selectedCancelReason === reason}
                      onChange={() => setSelectedCancelReason(reason)}
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>

              <textarea
                rows="2"
                placeholder={
                  selectedCancelReason === 'Lý do khác'
                    ? 'Nhập lý do hủy đơn của bạn *'
                    : 'Ghi chú thêm cho người bán (không bắt buộc)...'
                }
                required={selectedCancelReason === 'Lý do khác'}
                value={customCancelReason}
                onChange={(e) => setCustomCancelReason(e.target.value)}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  marginBottom: 16,
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Đóng lại
                </button>
                <button
                  type="submit"
                  disabled={cancellingSubmit}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {cancellingSubmit ? 'Đang xử lý...' : 'Xác nhận hủy đơn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}