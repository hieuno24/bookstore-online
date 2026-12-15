const STORAGE_KEY = 'bookstore_dynamic_vouchers_v1';

// Danh sách toàn bộ mã giảm giá hợp lệ mặc định trong cửa hàng
export const BASE_PROMO_CATALOG = {
  SACHMOI30: {
    code: 'SACHMOI30',
    type: 'percent',
    value: 30,
    title: 'Giảm ngay 30% đơn sách mới',
    label: 'Giảm 30% giá trị tiền sách',
    active: true,
    expiresAt: '',
  },
  FREESHIP: {
    code: 'FREESHIP',
    type: 'freeship',
    value: 100,
    title: 'Miễn phí vận chuyển toàn quốc',
    label: 'Miễn phí vận chuyển (0 ₫)',
    active: true,
    expiresAt: '',
  },
  DOCGIA15: {
    code: 'DOCGIA15',
    type: 'percent',
    value: 15,
    title: 'Ưu đãi bạn đọc giảm 15%',
    label: 'Giảm 15% giá trị tiền sách',
    active: true,
    expiresAt: '',
  },
  SINHVIEN20: {
    code: 'SINHVIEN20',
    type: 'percent',
    value: 20,
    title: 'Ưu đãi Sinh viên giảm 20%',
    label: 'Giảm 20% giá trị tiền sách',
    active: true,
    expiresAt: '',
  },
  GIAM25K: {
    code: 'GIAM25K',
    type: 'fixed',
    value: 25000,
    title: 'Voucher giảm thẳng 25.000 ₫',
    label: 'Giảm trực tiếp 25.000 ₫ tiền sách',
    active: true,
    expiresAt: '',
  },
  // 3 mã quà tặng ngẫu nhiên khung giờ 12:00 trưa hàng ngày
  TRUA15: {
    code: 'TRUA15',
    type: 'percent',
    value: 15,
    title: 'Quà 12h trưa: Giảm 15%!',
    label: 'Mã may mắn 12h trưa — Giảm 15% tiền sách',
    active: true,
    expiresAt: '',
  },
  TRUA30: {
    code: 'TRUA30',
    type: 'percent',
    value: 30,
    title: 'Quà 12h trưa: Giảm 30%!',
    label: 'Mã may mắn 12h trưa — Giảm 30% tiền sách',
    active: true,
    expiresAt: '',
  },
  TRUA50: {
    code: 'TRUA50',
    type: 'percent',
    value: 50,
    title: 'Siêu quà 12h trưa: Giảm 50%!',
    label: 'Mã đặc biệt 12h trưa — Giảm 50% tiền sách',
    active: true,
    expiresAt: '',
  },
};

export const NOON_PROMO_POOL = ['TRUA15', 'TRUA30', 'TRUA50'];

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isVoucherExpired(voucher) {
  if (!voucher?.expiresAt) return false;
  const endOfDay = new Date(`${voucher.expiresAt}T23:59:59`);
  return !Number.isNaN(endOfDay.getTime()) && endOfDay.getTime() < Date.now();
}

export function getAllVouchers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initialList = Object.values(BASE_PROMO_CATALOG);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialList));
      return initialList;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : Object.values(BASE_PROMO_CATALOG);
  } catch {
    return Object.values(BASE_PROMO_CATALOG);
  }
}

export function saveAllVouchers(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function getActivePromoCatalog() {
  const list = getAllVouchers();
  const map = {};
  for (const v of list) {
    if (v && v.code && v.active !== false && !isVoucherExpired(v)) {
      const code = String(v.code).toUpperCase();
      const val = Number(v.value ?? 0);
      map[code] = {
        ...v,
        code,
        type: v.type || 'percent',
        value: v.type === 'freeship' ? 100 : val,
        title: v.title || v.label || `Mã giảm giá ${code}`,
        label: v.label || v.title || `Ưu đãi ${code}`,
      };
    }
  }
  return map;
}

export const PROMO_CATALOG = getActivePromoCatalog();

export function getDefaultNotifications() {
  return [
    {
      id: 'welcome-30',
      code: 'SACHMOI30',
      title: 'Giảm ngay 30% đơn sách mới',
      desc: 'Bấm để áp dụng tự động mã SACHMOI30 khi thanh toán.',
      tagText: 'Áp dụng mã SACHMOI30 →',
      tagColor: 'indigo',
      read: false,
    },
    {
      id: 'welcome-freeship',
      code: 'FREESHIP',
      title: 'Miễn phí vận chuyển toàn quốc',
      desc: 'Freeship đơn từ 150.000 ₫ hoặc dùng mã FREESHIP.',
      tagText: 'Dùng mã FREESHIP →',
      tagColor: 'green',
      read: false,
    },
    {
      id: 'welcome-sv20',
      code: 'SINHVIEN20',
      title: 'Ưu đãi Sinh viên giảm 20%',
      desc: 'Tặng riêng bạn đọc mã SINHVIEN20 giảm 20% mọi đầu sách.',
      tagText: 'Dùng mã SINHVIEN20 →',
      tagColor: 'amber',
      read: false,
    },
  ];
}