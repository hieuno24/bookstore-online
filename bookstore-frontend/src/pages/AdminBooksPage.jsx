import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PlusCircle,
  BookOpen,
  Tag,
  Trash2,
  Image as ImageIcon,
  Layers,
  User,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  Store,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';

const BOOKS_PER_PAGE = 20;

export default function AdminBooksPage() {
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Tìm kiếm & phân trang kho sách (20 cuốn/trang)
  const [searchKeyword, setSearchKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [form, setForm] = useState({
    title: '',
    author: '',
    categoryId: '',
    price: '',
    discountPrice: '',
    stock: 10,
    description: '',
  });
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);

  const imgBase = import.meta.env.VITE_IMAGE_BASE_URL || 'http://localhost:8080/uploads';

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [catRes, bookRes] = await Promise.all([
        axiosClient.get('/categories'),
        axiosClient.get('/books'),
      ]);

      const catList = Array.isArray(catRes.data) ? catRes.data : [];
      const bookList = Array.isArray(bookRes.data) ? bookRes.data : [];

      setCategories(catList);
      setBooks(bookList);

      if (catList.length > 0) {
        setForm((prev) => ({
          ...prev,
          categoryId: prev.categoryId || String(catList[0].id),
        }));
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          'Không tải được danh sách thể loại và sách. Hãy kiểm tra Backend đã chạy ở cổng 8080 chưa.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Lọc & chia trang 20 cuốn sách/trang
  const { filteredBooks, totalPages, safePage, paginatedBooks } = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    const filtered = kw
      ? books.filter(
          (b) =>
            String(b.title || '').toLowerCase().includes(kw) ||
            String(b.author || '').toLowerCase().includes(kw) ||
            String(b.category?.name || '').toLowerCase().includes(kw) ||
            String(b.shopDisplayName || 'BookStore Official').toLowerCase().includes(kw)
        )
      : books;

    const total = Math.max(1, Math.ceil(filtered.length / BOOKS_PER_PAGE));
    const page = Math.min(currentPage, total);
    const start = (page - 1) * BOOKS_PER_PAGE;

    return {
      filteredBooks: filtered,
      totalPages: total,
      safePage: page,
      paginatedBooks: filtered.slice(start, start + BOOKS_PER_PAGE),
    };
  }, [books, searchKeyword, currentPage]);

  const handleCreateBook = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!form.categoryId) {
      setErrorMsg('Vui lòng chọn thể loại sách trước khi lưu!');
      return;
    }

    setSubmitting(true);
    try {
      const bookPayload = {
        title: form.title.trim(),
        author: form.author.trim(),
        categoryId: Number(form.categoryId),
        price: Number(form.price),
        stock: Number(form.stock),
        description: form.description.trim(),
      };
      if (form.discountPrice) {
        bookPayload.discountPrice = Number(form.discountPrice);
      }

      const formData = new FormData();
      formData.append(
        'book',
        new Blob([JSON.stringify(bookPayload)], { type: 'application/json' })
      );

      for (let i = 0; i < files.length; i++) {
        formData.append('images', files[i]);
      }

      await axiosClient.post('/admin/books', formData);

      setSuccessMsg(`Đã thêm sách "${form.title}" thành công!`);
      setForm((prev) => ({
        title: '',
        author: '',
        categoryId: prev.categoryId,
        price: '',
        discountPrice: '',
        stock: 10,
        description: '',
      }));
      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setCurrentPage(1);
      await loadData();
    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;
      const serverMsg =
        (typeof data === 'object' && (data?.message || data?.error)) ||
        (typeof data === 'string' ? data : '');

      setErrorMsg(
        `Không thể lưu sách${status ? ` (Mã lỗi ${status})` : ''}: ${
          serverMsg || err.message
        }`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBook = async (book) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa cuốn "${book.title}" không?`)) {
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await axiosClient.delete(`/admin/books/${book.id}`);
      setSuccessMsg(`Đã xóa cuốn "${book.title}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Không thể xóa sách này.');
    }
  };

  return (
    <div className="detail-layout">
      {/* CỘT TRÁI: FORM THÊM SÁCH MỚI */}
      <form className="card" onSubmit={handleCreateBook}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <h3 className="section-title" style={{ margin: 0 }}>
            <PlusCircle size={20} color="#4f46e5" /> Thêm sách mới
          </h3>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            onClick={loadData}
            title="Tải lại dữ liệu"
          >
            <RefreshCw size={14} /> Làm mới
          </button>
        </div>

        {errorMsg && <p className="error">{errorMsg}</p>}
        {successMsg && <p className="success">{successMsg}</p>}

        <input
          placeholder="Tên sách *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />

        <input
          placeholder="Tác giả *"
          value={form.author}
          onChange={(e) => setForm({ ...form, author: e.target.value })}
          required
        />

        <label>
          <Tag size={15} color="#4f46e5" /> Thể loại sách *
        </label>
        <select
          value={form.categoryId}
          onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          required
        >
          {categories.length === 0 ? (
            <option value="">-- Đang tải danh sách thể loại... --</option>
          ) : (
            categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))
          )}
        </select>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label style={{ marginTop: 4 }}>Giá bán (VNĐ) *</label>
            <input
              type="number"
              min="1000"
              placeholder="VD: 120000"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              required
            />
          </div>
          <div>
            <label style={{ marginTop: 4 }}>Số lượng tồn kho *</label>
            <input
              type="number"
              min="0"
              placeholder="10"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              required
            />
          </div>
        </div>

        <textarea
          rows="3"
          placeholder="Mô tả nội dung sách"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        <label>
          <ImageIcon size={15} color="#4f46e5" /> Chọn hình ảnh sách (hỗ trợ nhiều ảnh):
        </label>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => setFiles(Array.from(e.target.files || []))}
        />

        <button type="submit" className="btn-primary full-width" disabled={submitting}>
          <PlusCircle size={18} /> {submitting ? 'Đang lưu sách...' : 'Lưu sách'}
        </button>
      </form>

      {/* CỘT PHẢI: KHO SÁCH HIỆN CÓ (PHÂN TRANG 20 CUỐN / TRANG) */}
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
            <BookOpen size={20} color="#4f46e5" /> Kho sách hiện có ({books.length})
          </h3>

          {books.length > 0 && (
            <div style={{ position: 'relative', minWidth: 230, flex: '1 1 230px', maxWidth: 300 }}>
              <Search
                size={15}
                color="#64748b"
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                type="text"
                placeholder="Tìm tên sách, tác giả, shop..."
                value={searchKeyword}
                onChange={(e) => {
                  setSearchKeyword(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  margin: 0,
                  padding: '8px 10px 8px 32px',
                  fontSize: '0.85rem',
                }}
              />
            </div>
          )}
        </div>

        {loading ? (
          <p className="muted">Đang tải dữ liệu kho sách...</p>
        ) : books.length === 0 ? (
          <p className="muted">Chưa có sách nào trong kho.</p>
        ) : filteredBooks.length === 0 ? (
          <p className="muted">Không tìm thấy cuốn sách nào khớp với "{searchKeyword}".</p>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              {paginatedBooks.map((book) => {
                const thumb = book.images?.[0]?.imageUrl;
                const displayPrice = Number(book.discountPrice || book.price || 0);
                const rawShop = String(book.shopDisplayName || '').trim();
                const shopName = !rawShop || rawShop.toLowerCase() === 'admin' ? 'BookStore Official' : rawShop;
                return (
                  <div
                    key={book.id}
                    className="cart-row"
                    style={{
                      alignItems: 'center',
                      gap: 14,
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <img
                      src={
                        thumb
                          ? `${imgBase}/${thumb}`
                          : 'https://placehold.co/64x84?text=Book'
                      }
                      alt={book.title}
                      style={{
                        width: 54,
                        height: 72,
                        objectFit: 'cover',
                        borderRadius: 8,
                        flexShrink: 0,
                        border: '1px solid var(--border-color)',
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                          marginBottom: 4,
                        }}
                      >
                        <strong style={{ fontSize: '0.96rem' }}>{book.title}</strong>
                        <span className="badge" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                          <Layers size={11} /> {book.category?.name || 'Chưa phân loại'}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background: shopName === 'BookStore Official' ? '#eef2ff' : '#ecfdf5',
                            color: shopName === 'BookStore Official' ? '#4338ca' : '#047857',
                          }}
                        >
                          <Store size={11} /> {shopName}
                        </span>
                      </div>

                      <p className="muted" style={{ margin: '2px 0', fontSize: '0.82rem' }}>
                        <User size={12} style={{ verticalAlign: 'middle' }} /> {book.author} • Tồn
                        kho: <strong>{book.stock}</strong> cuốn
                      </p>

                      <p className="price" style={{ margin: '4px 0 0', fontSize: '0.92rem' }}>
                        {displayPrice.toLocaleString('vi-VN')} ₫
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn-icon"
                      title="Xóa sách này"
                      onClick={() => handleDeleteBook(book)}
                    >
                      <Trash2 size={17} color="#e11d48" />
                    </button>
                  </div>
                );
              })}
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
                borderTop: '1px solid var(--border-color, #e2e8f0)',
                fontSize: 13,
              }}
            >
              <span className="muted">
                Hiển thị{' '}
                <strong>
                  {(safePage - 1) * BOOKS_PER_PAGE + 1}–
                  {Math.min(safePage * BOOKS_PER_PAGE, filteredBooks.length)}
                </strong>{' '}
                trên tổng <strong>{filteredBooks.length}</strong> cuốn sách (20 cuốn/trang)
              </span>

              {totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: safePage <= 1 ? '#f1f5f9' : '#ffffff',
                      color: safePage <= 1 ? '#94a3b8' : '#1e293b',
                      cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontWeight: 600,
                    }}
                  >
                    <ChevronLeft size={15} /> Trước
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                    const active = pageNum === safePage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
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
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: safePage >= totalPages ? '#f1f5f9' : '#ffffff',
                      color: safePage >= totalPages ? '#94a3b8' : '#1e293b',
                      cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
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
    </div>
  );
}