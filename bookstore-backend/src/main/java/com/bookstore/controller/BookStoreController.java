package com.bookstore.controller;

import com.bookstore.entity.*;
import com.bookstore.repository.*;
import com.bookstore.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class BookStoreController {
    private static final String ADMIN_SHOP_NAME = "BookStore Official";

    private final UserRepository userRepo;
    private final CategoryRepository catRepo;
    private final BookRepository bookRepo;
    private final WishlistRepository wishRepo;
    private final ReviewRepository reviewRepo;
    private final ShippingMethodRepository shipRepo;
    private final PaymentMethodRepository payRepo;
    private final OrderRepository orderRepo;
    private final VoucherRepository voucherRepo;
    private final PasswordEncoder encoder;
    private final JwtUtils jwtUtils;

    private boolean isAdminUser(User user) {
        if (user == null) return false;
        String role = user.getRole() != null ? user.getRole().trim().toUpperCase() : "";
        return "ROLE_ADMIN".equals(role)
                || "ADMIN".equals(role)
                || "admin".equalsIgnoreCase(user.getUsername());
    }

    private boolean isSellerUser(User user) {
        if (user == null) return false;
        String role = user.getRole() != null ? user.getRole().trim().toUpperCase() : "";
        return "ROLE_SELLER".equals(role) || "SELLER".equals(role);
    }

    private boolean isAdminVoucher(Voucher v) {
        if (v == null || v.getOwnerId() == null) return true;
        if (ADMIN_SHOP_NAME.equalsIgnoreCase(v.getShopName())) return true;
        if ("admin".equalsIgnoreCase(v.getOwnerUsername())) return true;
        User owner = userRepo.findById(v.getOwnerId()).orElse(null);
        return owner != null && isAdminUser(owner);
    }

    private boolean isBookEligibleForVoucher(Book book, Voucher v, boolean adminVoucher) {
        if (book == null) return false;
        if (adminVoucher) {
            return book.getSeller() == null || isAdminUser(book.getSeller());
        }
        return book.getSeller() != null
                && book.getSeller().getId() != null
                && book.getSeller().getId().equals(v.getOwnerId());
    }

    private String resolveVoucherShopName(Voucher v, boolean adminVoucher) {
        if (adminVoucher) return ADMIN_SHOP_NAME;
        if (v.getShopName() != null && !v.getShopName().isBlank()) return v.getShopName();
        if (v.getOwnerUsername() != null && !v.getOwnerUsername().isBlank()) return v.getOwnerUsername();
        return "Gian hàng #" + v.getOwnerId();
    }

    private BigDecimal resolveBookUnitPrice(Book book) {
        if (book.getDiscountPrice() != null && book.getDiscountPrice().compareTo(BigDecimal.ZERO) > 0) {
            return book.getDiscountPrice();
        }
        return book.getPrice() != null ? book.getPrice() : BigDecimal.ZERO;
    }

    // 1. AUTH (ĐĂNG KÝ & ĐĂNG NHẬP)
    @PostMapping("/auth/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        if (userRepo.existsByUsername(body.get("username"))) {
            return ResponseEntity.badRequest().body(Map.of("message", "Tên đăng nhập đã tồn tại"));
        }
        User u = new User();
        u.setUsername(body.get("username"));
        u.setEmail(body.get("email"));
        u.setFullName(body.get("fullName"));
        u.setPassword(encoder.encode(body.get("password")));
        u.setRole("ROLE_USER");
        return ResponseEntity.ok(userRepo.save(u));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        User u = userRepo.findByUsername(body.get("username")).orElse(null);
        if (u == null || !encoder.matches(body.get("password"), u.getPassword())) {
            return ResponseEntity.status(401).body(Map.of("message", "Sai tài khoản hoặc mật khẩu"));
        }
        String token = jwtUtils.generateToken(u.getUsername(), u.getRole());
        return ResponseEntity.ok(Map.of("accessToken", token, "user", u));
    }

    // 2. SÁCH, THỂ LOẠI & UPLOAD HÌNH ẢNH
    @GetMapping("/categories")
    public List<Category> getCategories() { return catRepo.findAll(); }

    @PostMapping("/admin/categories")
    public Category createCategory(@RequestBody Category c) { return catRepo.save(c); }

    @GetMapping("/books")
    public List<Book> getBooks(@RequestParam(required = false) Long categoryId,
                               @RequestParam(required = false) String keyword) {
        if (keyword != null && !keyword.isBlank()) {
            return bookRepo.searchActiveBooks(keyword.trim());
        }
        if (categoryId != null) {
            return bookRepo.findByCategoryIdAndActiveTrue(categoryId);
        }
        return bookRepo.findByActiveTrue();
    }

    @GetMapping("/books/{id}")
    public ResponseEntity<?> getBookDetail(@PathVariable Long id,
                                           @AuthenticationPrincipal User user) {
        Book book = bookRepo.findById(id).orElse(null);
        if (book == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Không tìm thấy sách!"));
        }
        if (!Boolean.TRUE.equals(book.getActive()) && !isAdminUser(user)) {
            return ResponseEntity.status(404).body(Map.of("message", "Sách này hiện đã ngừng kinh doanh!"));
        }
        return ResponseEntity.ok(book);
    }

    @PostMapping({"/admin/books", "/books"})
    public Book createBook(@AuthenticationPrincipal User user,
                           @RequestPart("book") Map<String, Object> bookMap,
                           @RequestPart(value = "images", required = false) MultipartFile[] images) throws Exception {
        Book book = new Book();
        book.setTitle((String) bookMap.get("title"));
        book.setAuthor((String) bookMap.get("author"));
        book.setPrice(new BigDecimal(bookMap.get("price").toString()));
        book.setStock(Integer.parseInt(bookMap.get("stock").toString()));
        book.setDescription((String) bookMap.getOrDefault("description", ""));
        book.setActive(true);
        if (bookMap.get("categoryId") != null) {
            Long catId = Long.parseLong(bookMap.get("categoryId").toString());
            book.setCategory(catRepo.findById(catId).orElse(null));
        }

        if (user != null) {
            User currentUser = userRepo.findById(user.getId()).orElse(user);
            book.setSeller(currentUser);
        }

        if (images != null) {
            Files.createDirectories(Paths.get("uploads"));
            for (MultipartFile file : images) {
                if (!file.isEmpty()) {
                    String fileName = UUID.randomUUID() + "_" + file.getOriginalFilename();
                    Files.copy(file.getInputStream(), Paths.get("uploads", fileName), StandardCopyOption.REPLACE_EXISTING);
                    BookImage img = new BookImage();
                    img.setImageUrl(fileName);
                    img.setBook(book);
                    book.getImages().add(img);
                }
            }
        }
        return bookRepo.save(book);
    }

    @DeleteMapping({"/admin/books/{id}", "/books/{id}"})
    public ResponseEntity<?> deleteBook(@AuthenticationPrincipal User user, @PathVariable Long id) {
        Book book = bookRepo.findById(id).orElse(null);
        if (book == null) {
            return ResponseEntity.notFound().build();
        }
        boolean isOwner = user != null && book.getSeller() != null && book.getSeller().getId().equals(user.getId());
        if (!isAdminUser(user) && !isOwner) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền xóa sách của gian hàng khác!"));
        }
        bookRepo.delete(book);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sách thành công"));
    }

    // 3. YÊU THÍCH & ĐÁNH GIÁ
    @GetMapping("/wishlists")
    @Transactional(readOnly = true)
    public ResponseEntity<?> myWishlist(@AuthenticationPrincipal User user) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        return ResponseEntity.ok(wishRepo.findByUserId(user.getId()));
    }

    @PostMapping("/wishlists/{bookId}")
    public ResponseEntity<?> toggleWishlist(@AuthenticationPrincipal User user, @PathVariable Long bookId) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        var existing = wishRepo.findByUserIdAndBookId(user.getId(), bookId);
        if (existing.isPresent()) {
            wishRepo.delete(existing.get());
            return ResponseEntity.ok(Map.of("liked", false));
        }
        Book book = bookRepo.findById(bookId).orElse(null);
        if (book == null || !Boolean.TRUE.equals(book.getActive())) {
            return ResponseEntity.status(404).body(Map.of("message", "Sách này hiện đã ngừng kinh doanh!"));
        }
        Wishlist w = new Wishlist();
        w.setUser(user);
        w.setBook(book);
        wishRepo.save(w);
        return ResponseEntity.ok(Map.of("liked", true));
    }

    @GetMapping("/reviews/book/{bookId}")
    @Transactional(readOnly = true)
    public List<Review> getReviews(@PathVariable Long bookId) {
        return reviewRepo.findByBookIdOrderByCreatedAtDesc(bookId);
    }

    @GetMapping("/reviews/my")
    @Transactional(readOnly = true)
    public ResponseEntity<?> myReviews(@AuthenticationPrincipal User user) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        return ResponseEntity.ok(reviewRepo.findByUserIdOrderByCreatedAtDesc(user.getId()));
    }

    @PostMapping("/reviews")
    public ResponseEntity<?> addReview(@AuthenticationPrincipal User user, @RequestBody Map<String, Object> body) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        Book book = bookRepo.findById(Long.parseLong(body.get("bookId").toString())).orElse(null);
        if (book == null || !Boolean.TRUE.equals(book.getActive())) {
            return ResponseEntity.status(404).body(Map.of("message", "Sách này hiện đã ngừng kinh doanh, không thể đánh giá!"));
        }
        Review r = new Review();
        r.setUser(user);
        r.setBook(book);
        r.setRating(Integer.parseInt(body.get("rating").toString()));
        r.setComment((String) body.get("comment"));
        return ResponseEntity.ok(reviewRepo.save(r));
    }

    @DeleteMapping("/reviews/{id}")
    @Transactional
    public ResponseEntity<?> deleteReview(@AuthenticationPrincipal User user, @PathVariable Long id) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        Review review = reviewRepo.findById(id).orElse(null);
        if (review == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Không tìm thấy nhận xét."));
        }
        boolean isOwner = review.getUser() != null && review.getUser().getId().equals(user.getId());
        if (!isAdminUser(user) && !isOwner) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền xóa nhận xét của người khác!"));
        }
        reviewRepo.delete(review);
        return ResponseEntity.ok(Map.of("message", "Đã xóa nhận xét thành công."));
    }

    // 4. GIAO HÀNG, THANH TOÁN & ĐẶT HÀNG
    @GetMapping("/shipping-methods")
    public List<ShippingMethod> getShippingMethods() { return shipRepo.findAll(); }

    @GetMapping("/payment-methods")
    public List<PaymentMethod> getPaymentMethods() { return payRepo.findAll(); }

    private static class OrderLineDraft {
        final Book book;
        final int qty;
        final BigDecimal unitPrice;
        final BigDecimal lineTotal;
        boolean eligible;

        OrderLineDraft(Book book, int qty, BigDecimal unitPrice, BigDecimal lineTotal) {
            this.book = book;
            this.qty = qty;
            this.unitPrice = unitPrice;
            this.lineTotal = lineTotal;
        }
    }

    @PostMapping("/orders")
    @Transactional
    public ResponseEntity<?> createOrder(@AuthenticationPrincipal User user, @RequestBody Map<String, Object> body) {
        ShippingMethod ship = shipRepo.findById(Long.parseLong(body.get("shippingMethodId").toString())).orElseThrow();
        PaymentMethod pay = payRepo.findById(Long.parseLong(body.get("paymentMethodId").toString())).orElseThrow();

        Order order = new Order();
        order.setOrderCode("ORD" + System.currentTimeMillis());
        order.setUser(user);
        order.setReceiverName((String) body.get("receiverName"));
        order.setReceiverPhone((String) body.get("receiverPhone"));
        order.setShippingAddress((String) body.get("shippingAddress"));
        order.setShippingMethod(ship);
        order.setPaymentMethod(pay);
        order.setNote((String) body.getOrDefault("note", ""));

        List<?> items = (List<?>) body.get("items");
        if (items == null || items.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Giỏ hàng trống, không thể đặt đơn!"));
        }

        // Bước 1: Kiểm tra tồn kho, trừ kho và tính tạm tính
        BigDecimal itemsTotal = BigDecimal.ZERO;
        List<OrderLineDraft> drafts = new ArrayList<>();

        for (Object obj : items) {
            Map<?, ?> itemMap = (Map<?, ?>) obj;
            Book book = bookRepo.findById(Long.parseLong(itemMap.get("bookId").toString())).orElseThrow();

            if (!Boolean.TRUE.equals(book.getActive())) {
                TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                return ResponseEntity.badRequest().body(Map.of(
                        "message", "Sách \"" + book.getTitle() + "\" hiện đã ngừng kinh doanh, vui lòng xóa khỏi giỏ hàng!"
                ));
            }

            int qty = Integer.parseInt(itemMap.get("quantity").toString());
            int currentStock = book.getStock() != null ? book.getStock() : 0;

            if (qty <= 0) {
                TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                return ResponseEntity.badRequest().body(Map.of("message", "Số lượng đặt mua phải lớn hơn 0!"));
            }

            if (currentStock < qty) {
                TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                String msg = currentStock == 0
                        ? "Sách \"" + book.getTitle() + "\" hiện đã hết hàng!"
                        : "Sách \"" + book.getTitle() + "\" chỉ còn " + currentStock + " cuốn trong kho!";
                return ResponseEntity.badRequest().body(Map.of("message", msg));
            }

            book.setStock(currentStock - qty);
            bookRepo.save(book);

            BigDecimal unitPrice = resolveBookUnitPrice(book);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(qty));
            itemsTotal = itemsTotal.add(lineTotal);

            drafts.add(new OrderLineDraft(book, qty, unitPrice, lineTotal));
        }

        // Bước 2: Xác thực Voucher & chỉ tính giảm giá trên sách thuộc đúng gian hàng của Voucher
        BigDecimal baseShippingFee = ship.getFee() != null ? ship.getFee() : BigDecimal.ZERO;
        boolean isFreeShip = itemsTotal.compareTo(new BigDecimal("150000")) >= 0;
        BigDecimal discountAmount = BigDecimal.ZERO;
        BigDecimal eligibleSubtotal = BigDecimal.ZERO;
        int eligibleLineCount = 0;

        Object promoObj = body.get("promoCode");
        if (promoObj != null) {
            String promoCode = promoObj.toString().trim().toUpperCase();
            if (!promoCode.isEmpty() && !"FREESHIP_AUTO".equals(promoCode)) {
                Voucher voucher = voucherRepo.findByCodeIgnoreCase(promoCode).orElse(null);
                if (voucher == null || !Boolean.TRUE.equals(voucher.getActive())) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá " + promoCode + " không tồn tại hoặc đã bị khóa!"));
                }
                if (voucher.getExpiresAt() != null && voucher.getExpiresAt().isBefore(LocalDate.now())) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá " + promoCode + " đã hết hạn sử dụng!"));
                }
                int used = voucher.getUsedCount() != null ? voucher.getUsedCount() : 0;
                if (voucher.getUsageLimit() != null && used >= voucher.getUsageLimit()) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá " + promoCode + " đã hết lượt sử dụng!"));
                }

                boolean adminVoucher = isAdminVoucher(voucher);
                String shopLabel = resolveVoucherShopName(voucher, adminVoucher);

                for (OrderLineDraft d : drafts) {
                    if (isBookEligibleForVoucher(d.book, voucher, adminVoucher)) {
                        d.eligible = true;
                        eligibleSubtotal = eligibleSubtotal.add(d.lineTotal);
                        eligibleLineCount++;
                    }
                }

                if (eligibleSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of(
                            "message", "Mã " + promoCode + " chỉ áp dụng cho sách của gian hàng " + shopLabel + "!"
                    ));
                }

                BigDecimal minOrder = voucher.getMinOrderAmount() != null ? voucher.getMinOrderAmount() : BigDecimal.ZERO;
                if (eligibleSubtotal.compareTo(minOrder) < 0) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of(
                            "message", "Mã " + promoCode + " chỉ áp dụng khi mua tối thiểu " + minOrder.longValue()
                                    + "đ sách của gian hàng " + shopLabel + "!"
                    ));
                }

                String vType = voucher.getType() != null ? voucher.getType().trim().toLowerCase() : "percent";
                BigDecimal vVal = voucher.getValue() != null ? voucher.getValue() : BigDecimal.ZERO;
                if ("percent".equals(vType)) {
                    discountAmount = eligibleSubtotal.multiply(vVal)
                            .divide(new BigDecimal("100"), 0, RoundingMode.HALF_UP)
                            .min(eligibleSubtotal);
                } else if ("fixed".equals(vType)) {
                    discountAmount = vVal.min(eligibleSubtotal);
                } else if ("freeship".equals(vType)) {
                    isFreeShip = true;
                }

                voucher.setUsedCount(used + 1);
                voucherRepo.save(voucher);
            }
        }

        // Bước 3: Phân bổ chiết khấu vào từng OrderItem, giữ phí sàn Admin 10% giá gốc
        BigDecimal remainingDiscount = discountAmount;
        int seenEligible = 0;

        for (OrderLineDraft d : drafts) {
            BigDecimal lineDiscount = BigDecimal.ZERO;
            if (d.eligible && discountAmount.compareTo(BigDecimal.ZERO) > 0 && eligibleSubtotal.compareTo(BigDecimal.ZERO) > 0) {
                seenEligible++;
                if (seenEligible == eligibleLineCount) {
                    lineDiscount = remainingDiscount;
                } else {
                    lineDiscount = discountAmount.multiply(d.lineTotal)
                            .divide(eligibleSubtotal, 0, RoundingMode.HALF_UP)
                            .min(remainingDiscount);
                }
                remainingDiscount = remainingDiscount.subtract(lineDiscount);
            }

            BigDecimal netLineTotal = d.lineTotal.subtract(lineDiscount).max(BigDecimal.ZERO);

            OrderItem oi = new OrderItem();
            oi.setOrder(order);
            oi.setBook(d.book);
            oi.setQuantity(d.qty);
            oi.setUnitPrice(d.unitPrice);

            User seller = d.book.getSeller();
            if (seller != null && isSellerUser(seller)) {
                BigDecimal rawAdminFee = d.lineTotal
                        .multiply(new BigDecimal("0.10"))
                        .setScale(0, RoundingMode.HALF_UP);
                BigDecimal adminShare = rawAdminFee.min(netLineTotal);
                BigDecimal sellerShare = netLineTotal.subtract(adminShare).max(BigDecimal.ZERO);

                oi.setSellerId(seller.getId());
                oi.setAdminCommission(adminShare);
                oi.setSellerIncome(sellerShare);

                User managedSeller = userRepo.findById(seller.getId()).orElse(seller);
                BigDecimal currentWallet = managedSeller.getWalletBalance() != null
                        ? managedSeller.getWalletBalance()
                        : BigDecimal.ZERO;
                managedSeller.setWalletBalance(currentWallet.add(sellerShare));
                userRepo.save(managedSeller);
            } else {
                oi.setSellerId(seller != null ? seller.getId() : null);
                oi.setAdminCommission(netLineTotal);
                oi.setSellerIncome(BigDecimal.ZERO);
            }

            order.getItems().add(oi);
        }

        BigDecimal finalShippingFee = isFreeShip ? BigDecimal.ZERO : baseShippingFee;
        BigDecimal finalTotal = itemsTotal.subtract(discountAmount).max(BigDecimal.ZERO).add(finalShippingFee);

        order.setShippingFee(finalShippingFee);
        order.setTotalAmount(finalTotal);

        if (Boolean.TRUE.equals(body.get("isPaid"))) {
            order.setOrderStatus("PAID");
        }

        return ResponseEntity.ok(orderRepo.save(order));
    }

    // Người mua tự hủy đơn hàng kèm lý do (Hoàn kho + Trừ lại đúng phần thu nhập ví người bán)
    @PutMapping("/orders/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelOrder(@AuthenticationPrincipal User user,
                                         @PathVariable Long id,
                                         @RequestBody(required = false) Map<String, String> body) {
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        boolean isOwner = user != null && order.getUser() != null && order.getUser().getId().equals(user.getId());
        if (!isAdminUser(user) && !isOwner) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền hủy đơn hàng này!"));
        }

        String currentStatus = order.getOrderStatus() != null ? order.getOrderStatus().toUpperCase() : "PENDING";
        if ("CANCELLED".equals(currentStatus)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Đơn hàng này đã được hủy trước đó!"));
        }
        if ("SHIPPING".equals(currentStatus) || "COMPLETED".equals(currentStatus)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Đơn hàng đang giao hoặc đã hoàn tất nên không thể hủy!"));
        }

        String reason = (body != null && body.get("reason") != null && !body.get("reason").trim().isEmpty())
                ? body.get("reason").trim()
                : "Người mua yêu cầu hủy đơn";

        if (order.getItems() != null) {
            for (OrderItem oi : order.getItems()) {
                Book b = oi.getBook();
                int qty = oi.getQuantity() != null ? oi.getQuantity() : 0;
                if (b != null) {
                    b.setStock((b.getStock() != null ? b.getStock() : 0) + qty);
                    bookRepo.save(b);
                }

                Long sId = oi.getSellerId() != null
                        ? oi.getSellerId()
                        : (b != null && b.getSeller() != null ? b.getSeller().getId() : null);
                BigDecimal income = oi.getSellerIncome() != null ? oi.getSellerIncome() : BigDecimal.ZERO;

                if (sId != null && income.compareTo(BigDecimal.ZERO) > 0) {
                    User seller = userRepo.findById(sId).orElse(null);
                    if (seller != null && isSellerUser(seller)) {
                        BigDecimal currentWallet = seller.getWalletBalance() != null ? seller.getWalletBalance() : BigDecimal.ZERO;
                        seller.setWalletBalance(currentWallet.subtract(income).max(BigDecimal.ZERO));
                        userRepo.save(seller);
                    }
                }
            }
        }

        String oldNote = order.getNote() != null ? order.getNote().trim() : "";
        String cancelNote = "[Khách hủy đơn - Lý do: " + reason + "]";
        order.setNote(oldNote.isEmpty() ? cancelNote : oldNote + " | " + cancelNote);
        order.setOrderStatus("CANCELLED");
        orderRepo.save(order);

        return ResponseEntity.ok(Map.of(
                "message", "Đã hủy đơn hàng thành công!",
                "orderStatus", "CANCELLED",
                "note", order.getNote()
        ));
    }

    @PutMapping("/orders/{id}/pay")
    public Order markOrderPaid(@PathVariable Long id) {
        Order order = orderRepo.findById(id).orElseThrow();
        order.setOrderStatus("PAID");
        return orderRepo.save(order);
    }

    @GetMapping("/orders/my")
    public List<Order> myOrders(@AuthenticationPrincipal User user) {
        return orderRepo.findByUserIdOrderByCreatedAtDesc(user.getId());
    }

    @GetMapping("/admin/orders")
    public List<Order> allOrders() {
        return orderRepo.findAllByOrderByCreatedAtDesc();
    }
}