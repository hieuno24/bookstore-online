import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Store,
  Wallet,
  ShieldCheck,
  PlusCircle,
  Trash2,
  BookOpen,
  ShoppingBag,
  BellRing,
  Edit3,
  Save,
  X,
  BarChart3,
  TrendingUp,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  Printer,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/api\/?$/, '');
const BOOKS_PER_PAGE = 20;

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
  if (!url) return 'https://via.placeholder.com/60x80?text=Book';
  if (url.startsWith('http')) return url;
  return url.startsWith('/uploads/') ? `${API_BASE}${url}` : `${API_BASE}/uploads/${url}`;
}

const ORDER_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Chờ xác nhận (COD)', bg: '#fef3c7', color: '#b45309' },
  { value: 'PAID', label: 'Đã thanh toán', bg: '#dcfce7', color: '#15803d' },
  { value: 'CONFIRMED', label: 'Đã xác nhận gói hàng', bg: '#e0e7ff', color: '#4338ca' },
  { value: 'SHIPPING', label: 'Đang giao hàng', bg: '#dbeafe', color: '#1d4ed8' },
  { value: 'COMPLETED', label: 'Giao thành công', bg: '#d1fae5', color: '#047857' },
  { value: 'CANCELLED', label: 'Đã hủy (Hoàn kho)', bg: '#fee2e2', color: '#b91c1c' },
];

export default function SellerDashboardPage() {
  const { isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState({
    isAdmin: false,
    shopName: '',
    depositAmount: 0,
    walletBalance: 0,
    commissionRate: '10% phí sàn / 90% người bán nhận',
    books: [],
    orders: [],
  });
  const [categories, setCategories] = useState([]);
  const [withdraws, setWithdraws] = useState([]);

  // Modal rút tiền
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBankInfo, setWithdrawBankInfo] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  // Modal hủy đăng ký bán (đóng gian hàng)
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelBankName, setCancelBankName] = useState('');
  const [cancelAccountNumber, setCancelAccountNumber] = useState('');
  const [cancelAccountName, setCancelAccountName] = useState('');
  const [cancelConfirmText, setCancelConfirmText] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Form thêm sách mới & thêm thể loại mới
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [saving, setSaving] = useState(false);

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  // Tìm kiếm & phân trang danh sách sách của gian hàng (20 cuốn/trang)
  const [bookSearch, setBookSearch] = useState('');
  const [booksPage, setBooksPage] = useState(1);

  // State sửa sách trực tiếp trên bảng
  const [editingBookId, setEditingBookId] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    author: '',
    price: '',
    stock: '',
    categoryId: '',
    description: '',
  });

  const loadData = async () => {
    try {
      const [dashRes, catRes, wdRes] = await Promise.all([
        fetch(`${API_BASE}/api/seller/dashboard`, { headers: getAuthHeaders(false) }),
        fetch(`${API_BASE}/api/categories`),
        fetch(`${API_BASE}/api/seller/withdraws`, { headers: getAuthHeaders(false) }),
      ]);
      if (dashRes.ok) {
        const dashData = await dashRes.json();
        setDashboard(dashData);
      }
      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(catData);
        if (catData.length > 0 && !categoryId) {
          setCategoryId(String(catData[0].id));
        }
      }
      if (wdRes.ok) {
        const wdData = await wdRes.json();
        setWithdraws(wdData);
        if (wdData.length > 0 && !withdrawBankInfo) {
          setWithdrawBankInfo(wdData[0].bankInfo || '');
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, []);

  // Kiểm tra nhanh điều kiện đóng gian hàng phía giao diện (Backend vẫn kiểm tra lại lần cuối)
  const cancelCheck = useMemo(() => {
    const unfinishedOrdersCount = (dashboard.orders || []).filter((o) => {
      const st = String(o.orderStatus || '').toUpperCase();
      return st !== 'COMPLETED' && st !== 'CANCELLED';
    }).length;
    const pendingWithdrawsCount = (withdraws || []).filter((w) => w.status === 'PENDING').length;
    const walletBalanceNum = Number(dashboard.walletBalance || 0);
    const depositAmountNum = Number(dashboard.depositAmount || 0);

    return {
      unfinishedOrdersCount,
      pendingWithdrawsCount,
      walletBalanceNum,
      depositAmountNum,
      hasSmallLeftoverWallet: walletBalanceNum > 0 && walletBalanceNum < 50000,
    };
  }, [dashboard.orders, dashboard.walletBalance, dashboard.depositAmount, withdraws]);

  // Lọc & phân trang danh sách sách của gian hàng (20 cuốn/trang)
  const { filteredBooks, totalBookPages, safeBooksPage, paginatedBooks } = useMemo(() => {
    const allBooks = dashboard.books || [];
    const kw = bookSearch.trim().toLowerCase();
    const filtered = kw
      ? allBooks.filter(
          (b) =>
            String(b.title || '').toLowerCase().includes(kw) ||
            String(b.author || '').toLowerCase().includes(kw) ||
            String(b.category || '').toLowerCase().includes(kw)
        )
      : allBooks;

    const totalPages = Math.max(1, Math.ceil(filtered.length / BOOKS_PER_PAGE));
    const currentPage = Math.min(booksPage, totalPages);
    const startIdx = (currentPage - 1) * BOOKS_PER_PAGE;
    const paged = filtered.slice(startIdx, startIdx + BOOKS_PER_PAGE);

    return {
      filteredBooks: filtered,
      totalBookPages: totalPages,
      safeBooksPage: currentPage,
      paginatedBooks: paged,
    };
  }, [dashboard.books, bookSearch, booksPage]);

  // Tính toán biểu đồ doanh thu 7 ngày gần nhất & Top sách bán chạy từ danh sách đơn hàng
  const { last7DaysRevenue, maxDailyRevenue, topSellingBooks } = useMemo(() => {
    const validOrders = (dashboard.orders || []).filter(
      (o) => String(o.orderStatus || '').toUpperCase() !== 'CANCELLED'
    );

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      days.push({
        isoDate: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm}`,
        revenue: 0,
        ordersCount: 0,
      });
    }

    const bookMap = new Map();
    for (const b of dashboard.books || []) {
      bookMap.set(b.id, {
        id: b.id,
        title: b.title,
        imageUrl: b.imageUrl,
        stock: b.stock ?? 0,
        soldQty: 0,
        netRevenue: 0,
      });
    }

    for (const o of validOrders) {
      const income = Number(o.sellerIncome || 0);
      const qty = Number(o.quantity || 0);

      if (o.createdAt) {
        const datePart = String(o.createdAt).substring(0, 10);
        const dayObj = days.find((d) => d.isoDate === datePart);
        if (dayObj) {
          dayObj.revenue += income;
          dayObj.ordersCount += 1;
        }
      }

      const key = o.bookId || o.bookTitle;
      const existing = bookMap.get(key) || {
        id: key,
        title: o.bookTitle || 'Sách',
        imageUrl: '',
        stock: 0,
        soldQty: 0,
        netRevenue: 0,
      };
      existing.soldQty += qty;
      existing.netRevenue += income;
      bookMap.set(key, existing);
    }

    const maxRev = Math.max(...days.map((d) => d.revenue), 1);
    const topBooks = Array.from(bookMap.values())
      .filter((b) => b.soldQty > 0)
      .sort((a, b) => b.soldQty - a.soldQty || b.netRevenue - a.netRevenue)
      .slice(0, 5);

    return {
      last7DaysRevenue: days,
      maxDailyRevenue: maxRev,
      topSellingBooks: topBooks,
    };
  }, [dashboard.orders, dashboard.books]);

  // Thêm thể loại sách mới qua API /api/seller/categories
  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      alert('Vui lòng nhập tên thể loại mới!');
      return;
    }
    setAddingCategory(true);
    try {
      const res = await fetch(`${API_BASE}/api/seller/categories`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ name: trimmed }),
      });
      const rawText = await res.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (!res.ok) {
        throw new Error(data.message || `Không thể thêm thể loại mới (Mã lỗi ${res.status})`);
      }
      await loadData();
      if (data?.id) {
        setCategoryId(String(data.id));
      }
      setNewCategoryName('');
      setShowAddCategory(false);
      alert(`Đã thêm thể loại "${trimmed}" thành công!`);
    } catch (err) {
      alert(err.message);
    } finally {
      setAddingCategory(false);
    }
  };

  const handleRequestWithdraw = async (e) => {
    e.preventDefault();
    setWithdrawing(true);
    try {
      const res = await fetch(`${API_BASE}/api/seller/withdraw`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          amount: Number(withdrawAmount),
          bankInfo: withdrawBankInfo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể tạo lệnh rút tiền');

      alert(data.message);
      setShowWithdrawModal(false);
      setWithdrawAmount('');
      loadData();
    } catch (err) {
      alert(err.message);
    } finally {
      setWithdrawing(false);
    }
  };

  const handleCancelRegistration = async (e) => {
    e.preventDefault();
    setCancelError('');

    const bankName = cancelBankName.trim();
    const accountNumber = cancelAccountNumber.trim();
    const accountName = cancelAccountName.trim();
    const confirmText = cancelConfirmText.trim();

    if (!bankName || !accountNumber || !accountName) {
      setCancelError('Vui lòng nhập đầy đủ tên ngân hàng, số tài khoản và tên chủ tài khoản nhận tiền cọc!');
      return;
    }
    if (confirmText.toUpperCase() !== 'HUY BAN') {
      setCancelError('Vui lòng gõ chính xác "HUY BAN" để xác nhận đóng gian hàng!');
      return;
    }

    setCancelling(true);
    try {
      const res = await fetch(`${API_BASE}/api/seller/cancel-registration`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          bankName,
          accountNumber,
          accountName,
          confirmText,
        }),
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(data.message || `Không thể hủy đăng ký bán (Mã lỗi ${res.status})`);
      }

      alert(
        (data.message || 'Đã hủy đăng ký bán thành công.') +
          '\n\nHệ thống sẽ đăng xuất để cập nhật lại quyền tài khoản. Vui lòng đăng nhập lại để theo dõi trạng thái hoàn tiền cọc.'
      );
      setShowCancelModal(false);
      logout();
      navigate('/login');
    } catch (err) {
      setCancelError(err.message || 'Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setCancelling(false);
    }
  };

  const handleCreateBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const bookPayload = {
        title,
        author,
        price: Number(price),
        stock: Number(stock),
        categoryId: categoryId ? Number(categoryId) : null,
        description,
      };

      const formData = new FormData();
      formData.append(
        'book',
        new Blob([JSON.stringify(bookPayload)], { type: 'application/json' })
      );
      for (const file of imageFiles) {
        formData.append('images', file);
      }

      const res = await fetch(`${API_BASE}/api/books`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: formData,
      });

      if (!res.ok) throw new Error('Không thể đăng sách mới');

      alert('Đăng bán sách thành công!');
      setTitle('');
      setAuthor('');
      setPrice('');
      setStock('10');
      setDescription('');
      setImageFiles([]);
      setBooksPage(1);
      loadData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditBook = (book) => {
    setEditingBookId(book.id);
    setEditForm({
      title: book.title || '',
      author: book.author || '',
      price: book.price || 0,
      stock: book.stock ?? 0,
      categoryId: book.categoryId ? String(book.categoryId) : '',
      description: book.description || '',
    });
  };

  const handleSaveEditBook = async (bookId) => {
    try {
      const res = await fetch(`${API_BASE}/api/seller/books/${bookId}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          title: editForm.title,
          author: editForm.author,
          price: Number(editForm.price),
          stock: Number(editForm.stock),
          categoryId: editForm.categoryId ? Number(editForm.categoryId) : null,
          description: editForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Cập nhật thất bại');

      setEditingBookId(null);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteBook = async (bookId) => {
    if (!window.confirm('Bạn có chắc muốn xóa cuốn sách này khỏi gian hàng?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/books/${bookId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(false),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Xóa sách thất bại');
      }
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleChangeOrderStatus = async (orderId, newStatus) => {
    if (
      newStatus === 'CANCELLED' &&
      !window.confirm('Hủy đơn sẽ tự động hoàn lại tồn kho và trừ 90% tiền hàng khỏi ví. Tiếp tục?')
    ) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/seller/orders/${orderId}/status`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể đổi trạng thái đơn hàng');
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  // In phiếu giao hàng & hóa đơn xuất kho cho chủ shop dán gói hàng
  const handlePrintPackingSlip = (order) => {
    const printWindow = window.open('', '_blank', 'width=820,height=880');
    if (!printWindow) {
      alert('Trình duyệt đang chặn cửa sổ bật lên (Pop-up). Vui lòng cho phép mở cửa sổ để in phiếu giao hàng!');
      return;
    }

    const shopTitle = dashboard.shopName || 'BookStore Official';
    const createdStr = order.createdAt
      ? String(order.createdAt).replace('T', ' ').substring(0, 16)
      : new Date().toLocaleString('vi-VN');
    const isPaid =
      String(order.orderStatus || '').toUpperCase() === 'PAID' ||
      String(order.orderStatus || '').toUpperCase() === 'COMPLETED' ||
      (order.note && order.note.includes('Đã chuyển khoản VietQR'));

    const codCollect = isPaid ? 0 : Number(order.lineTotal || 0);

    const html = `
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <title>Phiếu giao hàng - ${order.orderCode}</title>
        <style>
          @page { size: A5 landscape; margin: 10mm; }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 20px;
            background: #ffffff;
          }
          .slip-box {
            max-width: 760px;
            margin: auto;
            border: 2px solid #1e1b4b;
            border-radius: 10px;
            padding: 20px 24px;
          }
          .top-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px dashed #94a3b8;
            padding-bottom: 12px;
            margin-bottom: 14px;
          }
          .brand h2 { margin: 0; color: #4f46e5; font-size: 20px; }
          .brand p { margin: 3px 0 0; font-size: 12.5px; color: #475569; }
          .order-code-box {
            text-align: right;
            background: #eef2ff;
            border: 1px solid #c7d2fe;
            padding: 8px 14px;
            border-radius: 8px;
          }
          .order-code-box strong { font-size: 17px; color: #1e1b4b; display: block; }
          .order-code-box span { font-size: 12px; color: #475569; }
          .parties {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
            margin-bottom: 14px;
            font-size: 13px;
          }
          .party-card {
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 10px 12px;
            background: #f8fafc;
          }
          .party-card h4 {
            margin: 0 0 6px;
            font-size: 12px;
            text-transform: uppercase;
            color: #4f46e5;
            letter-spacing: 0.4px;
          }
          .party-card p { margin: 3px 0; }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
            margin-bottom: 14px;
          }
          th {
            background: #1e1b4b;
            color: #ffffff;
            padding: 8px 10px;
            text-align: left;
            border: 1px solid #1e1b4b;
          }
          td {
            padding: 9px 10px;
            border: 1px solid #cbd5e1;
          }
          .bottom-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 16px;
            background: #fefce8;
            border: 1.5px solid #fde047;
            border-radius: 8px;
            padding: 12px 16px;
            margin-bottom: 16px;
          }
          .cod-amount {
            font-size: 18px;
            font-weight: 800;
            color: ${codCollect > 0 ? '#dc2626' : '#059669'};
          }
          .sign-row {
            display: flex;
            justify-content: space-between;
            text-align: center;
            font-size: 12.5px;
            margin-top: 18px;
          }
          .sign-col { width: 32%; }
          .sign-col p { margin: 3px 0; color: #64748b; }
          @media print {
            body { padding: 0; }
            .slip-box { border: 2px solid #000; }
          }
        </style>
      </head>
      <body>
        <div class="slip-box">
          <div class="top-bar">
            <div class="brand">
              <h2>BOOKSTORE ONLINE — PHIẾU GIAO HÀNG</h2>
              <p>Gian hàng xuất kho: <strong>${shopTitle}</strong></p>
            </div>
            <div class="order-code-box">
              <strong>MÃ ĐƠN: ${order.orderCode}</strong>
              <span>Ngày đặt: ${createdStr}</span>
            </div>
          </div>

          <div class="parties">
            <div class="party-card">
              <h4>Từ (Người gửi / Gian hàng)</h4>
              <p><strong>${shopTitle}</strong></p>
              <p>Hệ thống Sàn sách BookStore Online</p>
              <p>Hotline hỗ trợ: 1900 6868</p>
            </div>
            <div class="party-card">
              <h4>Đến (Người nhận hàng)</h4>
              <p><strong>${order.receiverName || ''}</strong> — SĐT: <strong>${order.receiverPhone || ''}</strong></p>
              <p>Địa chỉ: ${order.shippingAddress || ''}</p>
              <p>Tài khoản khách: ${order.buyerUsername || ''}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:45px;text-align:center;">STT</th>
                <th>Tên sách xuất kho</th>
                <th style="width:120px;text-align:right;">Đơn giá</th>
                <th style="width:65px;text-align:center;">SL</th>
                <th style="width:130px;text-align:right;">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="text-align:center;">1</td>
                <td><strong>${order.bookTitle || 'Sách'}</strong></td>
                <td style="text-align:right;">${Number(order.unitPrice || 0).toLocaleString('vi-VN')} ₫</td>
                <td style="text-align:center;"><strong>${order.quantity || 1}</strong></td>
                <td style="text-align:right;font-weight:700;">${Number(order.lineTotal || 0).toLocaleString('vi-VN')} ₫</td>
              </tr>
            </tbody>
          </table>

          <div class="bottom-row">
            <div style="font-size:12.5px;max-width:430px;">
              <strong>Lưu ý giao hàng:</strong> Cho phép đồng kiểm ngoại quan sách. Nếu có vấn đề vui lòng liên hệ gian hàng <strong>${shopTitle}</strong> trước khi hoàn đơn.<br/>
              ${order.note ? `<span style="color:#b91c1c;font-weight:600;">Ghi chú: ${order.note}</span>` : ''}
            </div>
            <div style="text-align:right;">
              <div style="font-size:12px;font-weight:600;color:#475569;">TIỀN THU HỘ NGƯỜI NHẬN (COD):</div>
              <div class="cod-amount">
                ${codCollect > 0 ? `${codCollect.toLocaleString('vi-VN')} ₫` : '0 ₫ (ĐÃ THANH TOÁN)'}
              </div>
            </div>
          </div>

          <div class="sign-row">
            <div class="sign-col">
              <strong>CHỦ GIAN HÀNG</strong>
              <p>(Ký xác nhận xuất kho)</p>
              <div style="height:36px;"></div>
              <strong>${shopTitle}</strong>
            </div>
            <div class="sign-col">
              <strong>ĐƠN VỊ VẬN CHUYỂN</strong>
              <p>(Ký nhận bưu gửi)</p>
              <div style="height:36px;"></div>
              <span>........................................</span>
            </div>
            <div class="sign-col">
              <strong>NGƯỜI NHẬN HÀNG</strong>
              <p>(Ký xác nhận nguyên vẹn)</p>
              <div style="height:36px;"></div>
              <strong>${order.receiverName || ''}</strong>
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

  const formatVnd = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
  const isAdminShop = Boolean(dashboard.isAdmin || isAdmin);

  return (
    <div style={{ maxWidth: 1180, margin: '24px auto', padding: '0 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <Store size={28} color="#4f46e5" />
        <h2 style={{ margin: 0 }}>
          Kênh Người Bán — {dashboard.shopName || 'Gian hàng của tôi'}
        </h2>
      </div>

      {/* 3 thẻ thống kê tài chính */}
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
            background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
            color: '#fff',
            borderRadius: 14,
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.9 }}>
              <Wallet size={20} />{' '}
              {isAdminShop ? 'Doanh thu sách Admin (100%)' : 'Ví doanh thu khả dụng (90%)'}
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>
              {formatVnd(dashboard.walletBalance)}
            </div>
            <div style={{ fontSize: 12, marginTop: 6, opacity: 0.85 }}>
              {isAdminShop
                ? 'Tổng doanh thu từ các đầu sách do Admin trực tiếp đăng bán'
                : 'Tự động cộng 90% khi khách đặt mua sách của shop'}
            </div>
          </div>

          {!isAdminShop && (
            <button
              type="button"
              onClick={() => {
                setWithdrawAmount(String(Math.floor(Number(dashboard.walletBalance || 0))));
                setShowWithdrawModal(true);
              }}
              style={{
                marginTop: 14,
                background: '#ffffff',
                color: '#4338ca',
                border: 'none',
                borderRadius: 8,
                padding: '8px 14px',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <ArrowUpRight size={16} /> Rút tiền về ngân hàng
            </button>
          )}
        </div>

        <div
          style={{
            background: 'var(--card-bg, #fff)',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#059669', fontWeight: 600 }}>
            <ShieldCheck size={20} />{' '}
            {isAdminShop ? 'Quyền sở hữu gian hàng' : 'Tiền ký quỹ (Cọc bảo đảm)'}
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: '#0f172a' }}>
            {isAdminShop ? 'Chủ sàn (Miễn cọc)' : formatVnd(dashboard.depositAmount)}
          </div>
          <div style={{ fontSize: 12, marginTop: 6, color: '#64748b' }}>
            {isAdminShop
              ? 'Tài khoản quản trị cao nhất của hệ thống BookStore'
              : 'Đang được Admin bảo lưu bảo chứng uy tín'}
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
            <BookOpen size={20} /> Sách & Đơn hàng của shop
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: '#0f172a' }}>
            {dashboard.books?.length || 0} sách • {dashboard.orders?.length || 0} lượt mua
          </div>
          <div style={{ fontSize: 12, marginTop: 6, color: '#64748b' }}>
            Tỷ lệ chia: <b>{dashboard.commissionRate}</b>
          </div>
        </div>
      </div>

      {/* BIỂU ĐỒ DOANH THU 7 NGÀY & TOP SÁCH BÁN CHẠY */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 20,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            background: 'var(--card-bg, #fff)',
            borderRadius: 16,
            padding: 22,
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <BarChart3 size={20} color="#4f46e5" />
            <h3 style={{ margin: 0, fontSize: 16 }}>
              Biểu đồ doanh thu ròng 7 ngày gần nhất
            </h3>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 10,
              alignItems: 'flex-end',
              height: 190,
              paddingTop: 24,
              borderBottom: '1px solid #e2e8f0',
            }}
          >
            {last7DaysRevenue.map((day) => {
              const heightPct =
                day.revenue > 0 ? Math.max(12, Math.round((day.revenue / maxDailyRevenue) * 100)) : 4;
              return (
                <div
                  key={day.isoDate}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    height: '100%',
                    justifyContent: 'flex-end',
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>
                    {day.revenue > 0 ? `${Math.round(day.revenue / 1000)}k` : '0'}
                  </span>
                  <div
                    title={`${day.label}: ${formatVnd(day.revenue)} (${day.ordersCount} đơn)`}
                    style={{
                      width: '72%',
                      height: `${heightPct}%`,
                      borderRadius: '6px 6px 0 0',
                      background:
                        day.revenue > 0
                          ? 'linear-gradient(180deg, #4f46e5, #818cf8)'
                          : '#e2e8f0',
                      transition: 'height 0.4s ease',
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 10,
              marginTop: 8,
              textAlign: 'center',
              fontSize: 12,
              color: '#64748b',
              fontWeight: 600,
            }}
          >
            {last7DaysRevenue.map((day) => (
              <span key={day.isoDate}>{day.label}</span>
            ))}
          </div>
        </div>

        <div
          style={{
            background: 'var(--card-bg, #fff)',
            borderRadius: 16,
            padding: 22,
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <TrendingUp size={20} color="#059669" />
            <h3 style={{ margin: 0, fontSize: 16 }}>Top sách bán chạy nhất của shop</h3>
          </div>

          {topSellingBooks.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>
              Chưa có dữ liệu sách bán ra để xếp hạng.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {topSellingBooks.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: idx === 0 ? '#f59e0b' : idx === 1 ? '#94a3b8' : '#cbd5e1',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: 12,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        Đã bán: <b>{item.soldQty} cuốn</b> • Tồn kho: {item.stock}
                      </div>
                    </div>
                  </div>
                  <strong style={{ color: '#059669', fontSize: 13.5, whiteSpace: 'nowrap' }}>
                    +{formatVnd(item.netRevenue)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LỊCH SỬ YÊU CẦU RÚT TIỀN & HOÀN CỌC */}
      {!isAdminShop && withdraws.length > 0 && (
        <div
          style={{
            background: 'var(--card-bg, #fff)',
            borderRadius: 16,
            padding: 22,
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            border: '1px solid #e2e8f0',
            marginBottom: 24,
          }}
        >
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={20} color="#4f46e5" /> Lịch sử rút tiền & hoàn cọc ({withdraws.length})
          </h3>
          <div style={{ overflowX: 'auto', maxHeight: 300, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13.5 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', background: '#f8fafc', position: 'sticky', top: 0 }}>
                  <th style={{ padding: 10 }}>Ngày yêu cầu</th>
                  <th style={{ padding: 10 }}>Loại</th>
                  <th style={{ padding: 10 }}>Số tiền</th>
                  <th style={{ padding: 10 }}>Tài khoản nhận</th>
                  <th style={{ padding: 10 }}>Trạng thái</th>
                  <th style={{ padding: 10 }}>Ghi chú từ Admin</th>
                </tr>
              </thead>
              <tbody>
                {withdraws.map((w) => {
                  const isDepositRefund = String(w.requestType || '').toUpperCase() === 'DEPOSIT_REFUND';
                  return (
                    <tr key={w.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 10 }}>
                        {w.createdAt ? String(w.createdAt).replace('T', ' ').substring(0, 16) : ''}
                      </td>
                      <td style={{ padding: 10 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 8px',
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
                      <td style={{ padding: 10, fontWeight: 700, color: isDepositRefund ? '#b45309' : '#4f46e5' }}>
                        {formatVnd(w.amount)}
                      </td>
                      <td style={{ padding: 10 }}>{w.bankInfo}</td>
                      <td style={{ padding: 10 }}>
                        {w.status === 'PENDING' && (
                          <span style={{ color: '#b45309', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={14} /> Chờ Admin chuyển khoản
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

      {/* Bảng thông báo đơn hàng (Đóng khung cuộn + ghim tiêu đề cột) */}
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
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#1e1b4b' }}>
              <BellRing size={20} color="#4f46e5" /> Quản lý đơn hàng khách đặt từ gian hàng (
              {dashboard.orders?.length || 0})
            </h3>
            {(dashboard.orders?.length || 0) > 3 && (
              <span style={{ fontSize: 12, color: '#64748b' }}>
                Cuộn lên/xuống trong khung bảng để xem toàn bộ đơn hàng
              </span>
            )}
          </div>
          <span
            style={{
              background: '#dcfce7',
              color: '#166534',
              padding: '5px 12px',
              borderRadius: 20,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Tự động cập nhật mỗi 10 giây
          </span>
        </div>

        {!dashboard.orders || dashboard.orders.length === 0 ? (
          <p style={{ color: '#64748b', margin: 0 }}>
            Chưa có khách hàng nào đặt mua sách của gian hàng.
          </p>
        ) : (
          <div
            style={{
              maxHeight: 460,
              overflowY: 'auto',
              overflowX: 'auto',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '2px solid #e2e8f0',
                    background: '#f8fafc',
                    position: 'sticky',
                    top: 0,
                    zIndex: 2,
                  }}
                >
                  <th style={{ padding: 10 }}>Mã đơn</th>
                  <th style={{ padding: 10 }}>Khách hàng & Địa chỉ giao</th>
                  <th style={{ padding: 10 }}>Sách đã mua</th>
                  <th style={{ padding: 10 }}>Tổng tiền</th>
                  <th style={{ padding: 10 }}>Phí sàn (10%)</th>
                  <th style={{ padding: 10 }}>
                    {isAdminShop ? 'Admin nhận (100%)' : 'Shop nhận (90%)'}
                  </th>
                  <th style={{ padding: 10 }}>Trạng thái & In phiếu</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.orders.map((o, idx) => {
                  const stInfo =
                    ORDER_STATUS_OPTIONS.find((s) => s.value === o.orderStatus) ||
                    ORDER_STATUS_OPTIONS[0];
                  const isCancelled = String(o.orderStatus || '').toUpperCase() === 'CANCELLED';

                  return (
                    <tr key={o.orderItemId || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 10 }}>
                        <strong style={{ color: '#4f46e5' }}>{o.orderCode}</strong>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          {o.createdAt ? o.createdAt.replace('T', ' ').substring(0, 16) : ''}
                        </div>
                      </td>
                      <td style={{ padding: 10, fontSize: 13 }}>
                        <div>
                          <strong>{o.receiverName}</strong> ({o.receiverPhone})
                        </div>
                        <div style={{ color: '#475569' }}>Đ/c: {o.shippingAddress}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          Tài khoản đặt: <b>{o.buyerUsername}</b>
                        </div>
                        {o.note && (
                          <div style={{ fontSize: 12, color: '#dc2626', marginTop: 2, fontWeight: 500 }}>
                            {o.note}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <ShoppingBag size={15} color="#4f46e5" />
                          <strong>{o.bookTitle}</strong>
                        </div>
                        <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>
                          SL: <b>{o.quantity}</b> × {formatVnd(o.unitPrice)}
                        </div>
                      </td>
                      <td style={{ padding: 10 }}>{formatVnd(o.lineTotal)}</td>
                      <td style={{ padding: 10, color: '#dc2626' }}>
                        -{formatVnd(o.adminCommission)}
                      </td>
                      <td style={{ padding: 10, color: '#059669', fontWeight: 700 }}>
                        +{formatVnd(o.sellerIncome)}
                      </td>
                      <td style={{ padding: 10 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <select
                            value={o.orderStatus || 'PENDING'}
                            disabled={isCancelled}
                            onChange={(e) => handleChangeOrderStatus(o.orderId, e.target.value)}
                            style={{
                              background: stInfo.bg,
                              color: stInfo.color,
                              border: `1px solid ${stInfo.color}`,
                              borderRadius: 8,
                              padding: '6px 8px',
                              fontWeight: 600,
                              fontSize: 12,
                              cursor: isCancelled ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {ORDER_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => handlePrintPackingSlip(o)}
                              title="In phiếu giao hàng & hóa đơn xuất kho để dán gói hàng"
                              style={{
                                background: '#eef2ff',
                                color: '#4338ca',
                                border: '1px solid #c7d2fe',
                                borderRadius: 8,
                                padding: '5px 8px',
                                fontWeight: 600,
                                fontSize: 12,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                              }}
                            >
                              <Printer size={13} /> In phiếu giao hàng
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Form thêm sách mới & nút thêm thể loại */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 24,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          marginBottom: 24,
        }}
      >
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <PlusCircle size={20} color="#4f46e5" /> Đăng bán sách mới
        </h3>
        <form
          onSubmit={handleCreateBook}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}
        >
          <input
            type="text"
            required
            placeholder="Tên cuốn sách *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <input
            type="text"
            required
            placeholder="Tác giả *"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <input
            type="number"
            required
            min="1000"
            placeholder="Giá bán (VNĐ) *"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <input
            type="number"
            required
            min="1"
            placeholder="Số lượng kho *"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />

          <div style={{ display: 'flex', gap: 6 }}>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowAddCategory((prev) => !prev)}
              title="Thêm thể loại sách mới"
              style={{
                padding: '0 12px',
                borderRadius: 8,
                border: '1px solid #4f46e5',
                background: '#eef2ff',
                color: '#4f46e5',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              + Thể loại
            </button>
          </div>

          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
            style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />

          {showAddCategory && (
            <div
              style={{
                gridColumn: '1 / -1',
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                flexWrap: 'wrap',
                background: '#f8fafc',
                padding: 10,
                borderRadius: 10,
                border: '1px dashed #6366f1',
              }}
            >
              <input
                type="text"
                placeholder="Nhập tên thể loại sách mới (VD: Công nghệ thông tin, Kỹ năng sống)..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                style={{ flex: 1, minWidth: 220, padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              <button
                type="button"
                disabled={addingCategory}
                onClick={handleCreateCategory}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#10b981',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {addingCategory ? 'Đang lưu...' : 'Lưu thể loại'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddCategory(false);
                  setNewCategoryName('');
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#fff',
                  cursor: 'pointer',
                }}
              >
                Hủy
              </button>
            </div>
          )}

          <input
            type="text"
            placeholder="Mô tả ngắn về sách..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ gridColumn: '1 / -1', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <button
            type="submit"
            disabled={saving}
            style={{
              gridColumn: '1 / -1',
              padding: '12px 20px',
              background: '#4f46e5',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {saving ? 'Đang đăng sách...' : '+ Đăng lên gian hàng'}
          </button>
        </form>
      </div>

      {/* Danh sách sách của gian hàng (Phân trang 20 cuốn/trang) */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: 24,
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <h3 style={{ margin: 0 }}>
            Danh sách sách của gian hàng ({dashboard.books?.length || 0})
          </h3>

          {(dashboard.books?.length || 0) > 0 && (
            <div style={{ position: 'relative', minWidth: 250 }}>
              <Search
                size={15}
                color="#64748b"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Tìm tên sách, tác giả, thể loại..."
                value={bookSearch}
                onChange={(e) => {
                  setBookSearch(e.target.value);
                  setBooksPage(1);
                }}
                style={{
                  width: '100%',
                  padding: '8px 12px 8px 32px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 13.5,
                }}
              />
            </div>
          )}
        </div>

        {!dashboard.books || dashboard.books.length === 0 ? (
          <p style={{ color: '#64748b' }}>Gian hàng chưa có cuốn sách nào. Hãy đăng cuốn đầu tiên ở trên!</p>
        ) : filteredBooks.length === 0 ? (
          <p style={{ color: '#64748b' }}>Không tìm thấy cuốn sách nào khớp với từ khóa "{bookSearch}".</p>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', background: '#f8fafc' }}>
                    <th style={{ padding: 10 }}>Ảnh</th>
                    <th style={{ padding: 10 }}>Tên sách & Tác giả</th>
                    <th style={{ padding: 10 }}>Thể loại</th>
                    <th style={{ padding: 10 }}>Giá bán</th>
                    <th style={{ padding: 10 }}>
                      {isAdminShop ? 'Thu về (100%)' : 'Thu về (90%)'}
                    </th>
                    <th style={{ padding: 10 }}>Tồn kho</th>
                    <th style={{ padding: 10 }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedBooks.map((b) => {
                    const isEditing = editingBookId === b.id;

                    return (
                      <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: 10 }}>
                          <img
                            src={resolveImgUrl(b.imageUrl)}
                            alt={b.title}
                            style={{ width: 45, height: 60, objectFit: 'cover', borderRadius: 6 }}
                          />
                        </td>

                        <td style={{ padding: 10 }}>
                          {isEditing ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <input
                                type="text"
                                value={editForm.title}
                                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                style={{ padding: 6, borderRadius: 6, border: '1px solid #94a3b8' }}
                              />
                              <input
                                type="text"
                                value={editForm.author}
                                onChange={(e) => setEditForm({ ...editForm, author: e.target.value })}
                                style={{ padding: 6, borderRadius: 6, border: '1px solid #94a3b8' }}
                              />
                            </div>
                          ) : (
                            <>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <strong>{b.title}</strong>
                                {b.active === false && (
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      background: '#fee2e2',
                                      color: '#b91c1c',
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                    }}
                                  >
                                    Đã ẩn
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 12, color: '#64748b' }}>{b.author}</div>
                            </>
                          )}
                        </td>

                        <td style={{ padding: 10 }}>
                          {isEditing ? (
                            <select
                              value={editForm.categoryId}
                              onChange={(e) =>
                                setEditForm({ ...editForm, categoryId: e.target.value })
                              }
                              style={{ padding: 6, borderRadius: 6, border: '1px solid #94a3b8' }}
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            b.category
                          )}
                        </td>

                        <td style={{ padding: 10 }}>
                          {isEditing ? (
                            <input
                              type="number"
                              min="1000"
                              value={editForm.price}
                              onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                              style={{ width: 100, padding: 6, borderRadius: 6, border: '1px solid #94a3b8' }}
                            />
                          ) : (
                            formatVnd(b.price)
                          )}
                        </td>

                        <td style={{ padding: 10, color: '#059669', fontWeight: 600 }}>
                          {formatVnd(
                            Math.round(
                              Number(isEditing ? editForm.price : b.price) * (isAdminShop ? 1 : 0.9)
                            )
                          )}
                        </td>

                        <td style={{ padding: 10 }}>
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              value={editForm.stock}
                              onChange={(e) => setEditForm({ ...editForm, stock: e.target.value })}
                              style={{ width: 70, padding: 6, borderRadius: 6, border: '1px solid #94a3b8' }}
                            />
                          ) : (
                            <span
                              style={{
                                fontWeight: 600,
                                color: b.stock === 0 ? '#dc2626' : '#0f172a',
                              }}
                            >
                              {b.stock === 0 ? 'Hết hàng (0)' : b.stock}
                            </span>
                          )}
                        </td>

                        <td style={{ padding: 10 }}>
                          {isEditing ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => handleSaveEditBook(b.id)}
                                style={{
                                  background: '#10b981',
                                  color: '#fff',
                                  border: 'none',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Save size={14} /> Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingBookId(null)}
                                style={{
                                  background: '#e2e8f0',
                                  color: '#334155',
                                  border: 'none',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <X size={14} /> Hủy
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => startEditBook(b)}
                                style={{
                                  background: '#e0e7ff',
                                  color: '#4338ca',
                                  border: 'none',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Edit3 size={14} /> Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBook(b.id)}
                                style={{
                                  background: '#fee2e2',
                                  color: '#dc2626',
                                  border: 'none',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Trash2 size={14} /> Xóa
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Thanh điều hướng phân trang (20 cuốn/trang) */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginTop: 16,
                paddingTop: 12,
                borderTop: '1px solid #e2e8f0',
                fontSize: 13,
                color: '#475569',
              }}
            >
              <span>
                Hiển thị{' '}
                <strong>
                  {(safeBooksPage - 1) * BOOKS_PER_PAGE + 1}–
                  {Math.min(safeBooksPage * BOOKS_PER_PAGE, filteredBooks.length)}
                </strong>{' '}
                trên tổng <strong>{filteredBooks.length}</strong> cuốn sách (20 cuốn/trang)
              </span>

              {totalBookPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={safeBooksPage <= 1}
                    onClick={() => setBooksPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: safeBooksPage <= 1 ? '#f1f5f9' : '#ffffff',
                      color: safeBooksPage <= 1 ? '#94a3b8' : '#1e293b',
                      cursor: safeBooksPage <= 1 ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontWeight: 600,
                    }}
                  >
                    <ChevronLeft size={15} /> Trước
                  </button>

                  {Array.from({ length: totalBookPages }, (_, i) => i + 1).map((pageNum) => {
                    const active = pageNum === safeBooksPage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setBooksPage(pageNum)}
                        style={{
                          minWidth: 32,
                          height: 32,
                          borderRadius: 8,
                          border: active ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                          background: active ? '#4f46e5' : '#ffffff',
                          color: active ? '#ffffff' : '#1e293b',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={safeBooksPage >= totalBookPages}
                    onClick={() => setBooksPage((p) => Math.min(totalBookPages, p + 1))}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: safeBooksPage >= totalBookPages ? '#f1f5f9' : '#ffffff',
                      color: safeBooksPage >= totalBookPages ? '#94a3b8' : '#1e293b',
                      cursor: safeBooksPage >= totalBookPages ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontWeight: 600,
                    }}
                  >
                    Sau <ChevronRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* VÙNG NGUY HIỂM: HỦY ĐĂNG KÝ BÁN / ĐÓNG GIAN HÀNG */}
      {!isAdminShop && (
        <div
          style={{
            marginTop: 24,
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            borderRadius: 16,
            padding: 22,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c', marginBottom: 8 }}>
            <AlertTriangle size={22} />
            <h3 style={{ margin: 0, fontSize: 17 }}>Hủy đăng ký bán (Đóng gian hàng)</h3>
          </div>

          <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#7f1d1d', lineHeight: 1.55 }}>
            Khi xác nhận đóng gian hàng, toàn bộ sách của bạn sẽ được <strong>ẩn khỏi cửa hàng</strong>{' '}
            (lịch sử đơn hàng cũ vẫn được giữ nguyên), quyền <strong>Người bán</strong> sẽ chuyển về{' '}
            <strong>Khách hàng</strong>, và hệ thống tự tạo lệnh hoàn tiền cọc{' '}
            <strong>{formatVnd(cancelCheck.depositAmountNum)}</strong> chờ Admin duyệt chuyển khoản.
          </p>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              background: '#ffffff',
              border: '1px solid #fecaca',
              borderRadius: 10,
              padding: '12px 14px',
              marginBottom: 14,
              fontSize: 13,
            }}
          >
            <div style={{ color: cancelCheck.unfinishedOrdersCount === 0 ? '#059669' : '#b91c1c', fontWeight: 600 }}>
              {cancelCheck.unfinishedOrdersCount === 0
                ? '✓ Không còn đơn hàng chưa hoàn tất'
                : `✗ Còn ${cancelCheck.unfinishedOrdersCount} đơn hàng chưa hoàn tất hoặc chưa hủy`}
            </div>
            <div style={{ color: cancelCheck.pendingWithdrawsCount === 0 ? '#059669' : '#b91c1c', fontWeight: 600 }}>
              {cancelCheck.pendingWithdrawsCount === 0
                ? '✓ Không còn yêu cầu rút tiền / hoàn cọc chờ duyệt'
                : `✗ Còn ${cancelCheck.pendingWithdrawsCount} yêu cầu đang chờ Admin duyệt`}
            </div>
            <div style={{ color: cancelCheck.walletBalanceNum <= 0 ? '#059669' : '#b91c1c', fontWeight: 600 }}>
              {cancelCheck.walletBalanceNum <= 0
                ? '✓ Ví doanh thu đã rút hết (0 đ)'
                : `✗ Ví doanh thu còn ${formatVnd(cancelCheck.walletBalanceNum)} chưa rút`}
            </div>
            {cancelCheck.hasSmallLeftoverWallet && (
              <div style={{ fontSize: 12, color: '#92400e', marginTop: 2 }}>
                Lưu ý: mức rút tối thiểu hiện là 50.000 đ nên số dư lẻ dưới 50.000 đ cần liên hệ Admin đối soát trước khi đóng gian hàng.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setCancelError('');
              setCancelConfirmText('');
              setShowCancelModal(true);
            }}
            style={{
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: 10,
              padding: '10px 18px',
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <AlertTriangle size={16} /> Hủy đăng ký bán
          </button>
        </div>
      )}

      {/* HỘP THOẠI TẠO LỆNH RÚT TIỀN */}
      {showWithdrawModal && (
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
              maxWidth: 460,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#4f46e5' }}>
                <Wallet size={22} /> Rút tiền từ Ví doanh thu
              </h3>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                background: '#eef2ff',
                padding: '10px 14px',
                borderRadius: 10,
                marginBottom: 16,
                fontSize: 14,
                color: '#1e1b4b',
              }}
            >
              Số dư khả dụng hiện tại: <strong>{formatVnd(dashboard.walletBalance)}</strong>
            </div>

            <form onSubmit={handleRequestWithdraw} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 6, fontSize: 13.5 }}>
                  Số tiền muốn rút (VNĐ — tối thiểu 50.000đ) *
                </label>
                <input
                  type="number"
                  required
                  min="50000"
                  max={Math.floor(Number(dashboard.walletBalance || 0))}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 6, fontSize: 13.5 }}>
                  Ngân hàng & Số tài khoản nhận tiền *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: MB Bank - 0912345678 - NGUYEN TRUNG HIEU"
                  value={withdrawBankInfo}
                  onChange={(e) => setWithdrawBankInfo(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={withdrawing}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4f46e5',
                    color: '#fff',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {withdrawing ? 'Đang gửi lệnh...' : 'Xác nhận rút tiền'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HỘP THOẠI XÁC NHẬN HỦY ĐĂNG KÝ BÁN */}
      {showCancelModal && (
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c' }}>
                <AlertTriangle size={22} /> Xác nhận đóng gian hàng
              </h3>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                padding: '10px 14px',
                borderRadius: 10,
                marginBottom: 14,
                fontSize: 13.5,
                color: '#7f1d1d',
              }}
            >
              {cancelCheck.depositAmountNum > 0 ? (
                <>
                  Nhập tài khoản ngân hàng để Admin chuyển khoản hoàn tiền cọc{' '}
                  <strong>{formatVnd(cancelCheck.depositAmountNum)}</strong>:
                </>
              ) : (
                <>Tài khoản hiện ghi nhận tiền cọc 0 đ. Vẫn nhập thông tin liên hệ ngân hàng để lưu hồ sơ đóng gian hàng:</>
              )}
            </div>

            <form onSubmit={handleCancelRegistration} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 5, fontSize: 13 }}>
                  Tên ngân hàng *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: MB Bank, Vietcombank, BIDV..."
                  value={cancelBankName}
                  onChange={(e) => setCancelBankName(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 5, fontSize: 13 }}>
                  Số tài khoản nhận tiền cọc *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nhập số tài khoản ngân hàng"
                  value={cancelAccountNumber}
                  onChange={(e) => setCancelAccountNumber(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 5, fontSize: 13 }}>
                  Tên chủ tài khoản *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: NGUYEN TRUNG HIEU"
                  value={cancelAccountName}
                  onChange={(e) => setCancelAccountName(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: 5, fontSize: 13 }}>
                  Gõ chính xác <strong>HUY BAN</strong> để xác nhận *
                </label>
                <input
                  type="text"
                  required
                  placeholder="HUY BAN"
                  value={cancelConfirmText}
                  onChange={(e) => setCancelConfirmText(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>

              {cancelError && (
                <div
                  style={{
                    background: '#fee2e2',
                    color: '#b91c1c',
                    padding: '9px 12px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  {cancelError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setShowCancelModal(false)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Quay lại
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#dc2626',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: cancelling ? 'not-allowed' : 'pointer',
                    opacity: cancelling ? 0.7 : 1,
                  }}
                >
                  {cancelling ? 'Đang xử lý...' : 'Xác nhận hủy bán'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}