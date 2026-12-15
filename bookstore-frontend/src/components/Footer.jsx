import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  MapPin,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  CreditCard,
  Smartphone,
  CheckCircle2,
  X,
  Globe,
} from 'lucide-react';

const POLICY_DETAILS = {
  terms: {
    title: 'Điều khoản sử dụng dịch vụ',
    content:
      'Khi truy cập và mua sắm tại BookStore Online, khách hàng đồng ý tuân thủ các quy định về đặt hàng, thanh toán và bảo vệ bản quyền xuất bản phẩm. Mọi thông tin đơn hàng được xác nhận tự động qua hệ thống.',
  },
  privacy: {
    title: 'Chính sách bảo mật thông tin cá nhân',
    content:
      'BookStore Online cam kết bảo mật tuyệt đối họ tên, số điện thoại, địa chỉ nhận hàng và lịch sử giao dịch của khách hàng. Dữ liệu chỉ được sử dụng cho mục đích giao hàng và chăm sóc khách hàng.',
  },
  paymentPrivacy: {
    title: 'Chính sách bảo mật thanh toán',
    content:
      'Hệ thống hỗ trợ thanh toán tiền mặt khi nhận hàng (COD) và chuyển khoản ngân hàng qua mã VietQR bảo mật. Mọi giao dịch đều được đối soát trực tiếp và mã hóa an toàn.',
  },
  about: {
    title: 'Giới thiệu về BookStore Online',
    content:
      'BookStore Online là hệ thống nhà sách trực tuyến cung cấp hàng nghìn đầu sách bản quyền thuộc nhiều lĩnh vực: Văn học, Kinh tế, Công nghệ thông tin, Kỹ năng sống và Truyện tranh với dịch vụ giao hàng toàn quốc.',
  },
  stores: {
    title: 'Hệ thống nhà sách BookStore',
    content:
      '• Cơ sở 1: Số 144 Xuân Thủy, Quận Cầu Giấy, TP. Hà Nội\n• Cơ sở 2: Số 60-62 Lê Lợi, Quận 1, TP. Hồ Chí Minh\n• Giờ mở cửa: 08:00 – 21:30 tất cả các ngày trong tuần.',
  },
  returnPolicy: {
    title: 'Chính sách đổi - trả - hoàn tiền',
    content:
      'Hỗ trợ đổi trả miễn phí trong vòng 7 ngày kể từ khi nhận hàng nếu sách bị lỗi in ấn, thiếu trang, rách bìa hoặc giao sai tựa sách so với đơn đặt hàng.',
  },
  warranty: {
    title: 'Chính sách bảo hành - bồi hoàn',
    content:
      'Hoàn tiền 100% giá trị đơn hàng nếu phát hiện sách giả, sách in lậu hoặc sản phẩm hư hỏng nặng trong quá trình vận chuyển.',
  },
  shipping: {
    title: 'Chính sách vận chuyển & Freeship',
    content:
      '• Giao hàng tiêu chuẩn toàn quốc từ 2 – 4 ngày làm việc.\n• Giao hàng hỏa tốc nội thành trong 2 giờ.\n• Miễn phí vận chuyển (Freeship) cho đơn hàng từ 250.000đ trở lên.',
  },
  wholesale: {
    title: 'Chính sách khách sỉ & Trường học',
    content:
      'Chiết khấu ưu đãi từ 15% – 30% dành cho thư viện trường học, doanh nghiệp và đơn vị đặt mua số lượng lớn. Liên hệ hotline 1900 636 467 để nhận báo giá.',
  },
};

export default function Footer() {
  const [activePolicy, setActivePolicy] = useState(null);

  return (
    <>
      <footer className="site-footer">
        <div className="site-footer-container">
          <div className="site-footer-main">
            {/* CỘT TRÁI: THƯƠNG HIỆU, ĐỊA CHỈ, CHỨNG NHẬN, MXH & APP */}
            <div className="footer-brand-col">
              <Link to="/" className="footer-logo">
                <span className="logo-icon">
                  <BookOpen size={22} />
                </span>
                <span>BookStore Online</span>
              </Link>

              <p className="footer-address-text">
                Tầng 5, Tòa nhà Tri Thức, Số 144 Xuân Thủy, Cầu Giấy, TP. Hà Nội
                <br />
                Công Ty Cổ Phần Phát Hành Sách Trực Tuyến BookStore Việt Nam
              </p>

              <p className="footer-desc-text">
                BookStore Online nhận đặt hàng trực tuyến và giao hàng tận nơi trên toàn quốc.
                Cam kết 100% sách bản quyền chính hãng từ các nhà xuất bản uy tín.
              </p>

              {/* Huy hiệu Đã thông báo Bộ Công Thương */}
              <div className="gov-badge" title="Đã thông báo Bộ Công Thương">
                <div className="gov-badge-icon">
                  <CheckCircle2 size={20} />
                </div>
                <div className="gov-badge-text">
                  <strong>ĐÃ THÔNG BÁO</strong>
                  <span>BỘ CÔNG THƯƠNG</span>
                </div>
              </div>

              {/* Biểu tượng mạng xã hội */}
              <div className="footer-socials">
                <a href="#facebook" onClick={(e) => e.preventDefault()} aria-label="Facebook">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                  </svg>
                </a>
                <a href="#instagram" onClick={(e) => e.preventDefault()} aria-label="Instagram">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>
                <a href="#youtube" onClick={(e) => e.preventDefault()} aria-label="YouTube">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </a>
                <a href="#website" onClick={(e) => e.preventDefault()} aria-label="Website">
                  <Globe size={16} />
                </a>
              </div>

              {/* Nút tải ứng dụng */}
              <div className="footer-apps">
                <button
                  type="button"
                  className="app-store-btn"
                  onClick={() => setActivePolicy(POLICY_DETAILS.about)}
                >
                  <Smartphone size={18} />
                  <div>
                    <small>TẢI TRÊN</small>
                    <strong>Google Play</strong>
                  </div>
                </button>
                <button
                  type="button"
                  className="app-store-btn"
                  onClick={() => setActivePolicy(POLICY_DETAILS.about)}
                >
                  <Smartphone size={18} />
                  <div>
                    <small>TẢI TRÊN</small>
                    <strong>App Store</strong>
                  </div>
                </button>
              </div>
            </div>

            {/* CỘT PHẢI: 3 CỘT LIÊN KẾT + LIÊN HỆ + ĐỐI TÁC VẬN CHUYỂN & THANH TOÁN */}
            <div className="footer-right-col">
              <div className="footer-links-grid">
                <div className="footer-col">
                  <h4>DỊCH VỤ</h4>
                  <ul>
                    <li>
                      <button type="button" onClick={() => setActivePolicy(POLICY_DETAILS.terms)}>
                        Điều khoản sử dụng
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setActivePolicy(POLICY_DETAILS.privacy)}>
                        Chính sách bảo mật thông tin cá nhân
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(POLICY_DETAILS.paymentPrivacy)}
                      >
                        Chính sách bảo mật thanh toán
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setActivePolicy(POLICY_DETAILS.about)}>
                        Giới thiệu BookStore Online
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setActivePolicy(POLICY_DETAILS.stores)}>
                        Hệ thống nhà sách
                      </button>
                    </li>
                  </ul>
                </div>

                <div className="footer-col">
                  <h4>HỖ TRỢ</h4>
                  <ul>
                    <li>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(POLICY_DETAILS.returnPolicy)}
                      >
                        Chính sách đổi - trả - hoàn tiền
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(POLICY_DETAILS.warranty)}
                      >
                        Chính sách bảo hành - bồi hoàn
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(POLICY_DETAILS.shipping)}
                      >
                        Chính sách vận chuyển
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(POLICY_DETAILS.wholesale)}
                      >
                        Chính sách khách sỉ
                      </button>
                    </li>
                  </ul>
                </div>

                <div className="footer-col">
                  <h4>TÀI KHOẢN CỦA TÔI</h4>
                  <ul>
                    <li>
                      <Link to="/login">Đăng nhập / Tạo mới tài khoản</Link>
                    </li>
                    <li>
                      <Link to="/checkout">Giỏ hàng & Địa chỉ giao hàng</Link>
                    </li>
                    <li>
                      <Link to="/">Danh mục sách nổi bật</Link>
                    </li>
                    <li>
                      <Link to="/checkout">Theo dõi đơn hàng & VietQR</Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="footer-contact-section">
                <h4>LIÊN HỆ</h4>
                <div className="footer-contact-row">
                  <span>
                    <MapPin size={15} color="#4f46e5" /> 144 Xuân Thủy, Cầu Giấy, Hà Nội
                  </span>
                  <span>
                    <Mail size={15} color="#4f46e5" /> cskh@bookstore.vn
                  </span>
                  <span>
                    <Phone size={15} color="#4f46e5" /> 1900 636 467
                  </span>
                </div>
              </div>

              <div className="footer-partners-section">
                <div className="partner-group">
                  <span className="partner-group-label">
                    <Truck size={14} /> Đơn vị vận chuyển:
                  </span>
                  <div className="partner-badges">
                    <span className="partner-pill ghn">GHN Express</span>
                    <span className="partner-pill viettel">Viettel Post</span>
                    <span className="partner-pill spx">SPX Express</span>
                    <span className="partner-pill vnpost">Vietnam Post</span>
                  </div>
                </div>

                <div className="partner-group">
                  <span className="partner-group-label">
                    <CreditCard size={14} /> Thanh toán hỗ trợ:
                  </span>
                  <div className="partner-badges">
                    <span className="partner-pill vietqr">VietQR / MB Bank</span>
                    <span className="partner-pill vnpay">VNPAY-QR</span>
                    <span className="partner-pill momo">MoMo</span>
                    <span className="partner-pill zalopay">ZaloPay</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="site-footer-bottom">
            <p>
              Giấy chứng nhận Đăng ký Kinh doanh số 0109876543 do Sở Kế hoạch và Đầu tư Thành phố
              Hà Nội cấp. Bản quyền © 2026 BookStore Online — Tri thức mở lối tương lai.
            </p>
          </div>
        </div>
      </footer>

      {activePolicy && (
        <div className="policy-modal-backdrop" onClick={() => setActivePolicy(null)}>
          <div className="policy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="policy-modal-header">
              <h4>
                <ShieldCheck size={18} color="#4f46e5" /> {activePolicy.title}
              </h4>
              <button type="button" onClick={() => setActivePolicy(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="policy-modal-body">{activePolicy.content}</p>
            <div style={{ textAlign: 'right', marginTop: 14 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 'none', padding: '8px 18px' }}
                onClick={() => setActivePolicy(null)}
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}