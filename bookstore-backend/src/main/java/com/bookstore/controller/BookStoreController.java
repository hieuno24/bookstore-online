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
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class BookStoreController {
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
        boolean isAdmin = user != null && ("ROLE_ADMIN".equalsIgnoreCase(user.getRole())
                || "ADMIN".equalsIgnoreCase(user.getRole()));
        if (!Boolean.TRUE.equals(book.getActive()) && !isAdmin) {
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
        boolean isAdmin = user != null && "ROLE_ADMIN".equals(user.getRole());
        boolean isOwner = user != null && book.getSeller() != null && book.getSeller().getId().equals(user.getId());
        if (!isAdmin && !isOwner) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền xóa sách của gian hàng khác!"));
        }
        bookRepo.delete(book);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sách thành công"));
    }

    // 3. YÊU THÍCH & ĐÁNH GIÁ
    @GetMapping("/wishlists")
    public List<Wishlist> myWishlist(@AuthenticationPrincipal User user) {
        return wishRepo.findByUserId(user.getId());
    }

    @PostMapping("/wishlists/{bookId}")
    public ResponseEntity<?> toggleWishlist(@AuthenticationPrincipal User user, @PathVariable Long bookId) {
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
    public List<Review> getReviews(@PathVariable Long bookId) {
        return reviewRepo.findByBookIdOrderByCreatedAtDesc(bookId);
    }

    @PostMapping("/reviews")
    public ResponseEntity<?> addReview(@AuthenticationPrincipal User user, @RequestBody Map<String, Object> body) {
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

    // 4. GIAO HÀNG, THANH TOÁN & ĐẶT HÀNG
    @GetMapping("/shipping-methods")
    public List<ShippingMethod> getShippingMethods() { return shipRepo.findAll(); }

    @GetMapping("/payment-methods")
    public List<PaymentMethod> getPaymentMethods() { return payRepo.findAll(); }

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
        order.setShippingFee(ship.getFee());
        order.setPaymentMethod(pay);
        order.setNote((String) body.getOrDefault("note", ""));

        BigDecimal itemsTotal = BigDecimal.ZERO;
        List<?> items = (List<?>) body.get("items");
        if (items == null || items.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Giỏ hàng trống, không thể đặt đơn!"));
        }

        for (Object obj : items) {
            Map<?, ?> itemMap = (Map<?, ?>) obj;
            Book book = bookRepo.findById(Long.parseLong(itemMap.get("bookId").toString())).orElseThrow();

            // Chặn đặt sách đã bị ẩn do người bán đóng gian hàng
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

            // Trừ tồn kho
            book.setStock(currentStock - qty);
            bookRepo.save(book);

            BigDecimal unitPrice = book.getDiscountPrice() != null ? book.getDiscountPrice() : book.getPrice();
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(qty));
            itemsTotal = itemsTotal.add(lineTotal);

            OrderItem oi = new OrderItem();
            oi.setOrder(order);
            oi.setBook(book);
            oi.setQuantity(qty);
            oi.setUnitPrice(unitPrice);

            // Tự động chia doanh thu: 90% Người bán - 10% Phí sàn Admin
            User seller = book.getSeller();
            if (seller != null && "ROLE_SELLER".equals(seller.getRole())) {
                BigDecimal adminShare = lineTotal.multiply(new BigDecimal("0.10"));
                BigDecimal sellerShare = lineTotal.multiply(new BigDecimal("0.90"));

                oi.setSellerId(seller.getId());
                oi.setAdminCommission(adminShare);
                oi.setSellerIncome(sellerShare);

                User managedSeller = userRepo.findById(seller.getId()).orElse(seller);
                BigDecimal currentWallet = managedSeller.getWalletBalance() != null ? managedSeller.getWalletBalance() : BigDecimal.ZERO;
                managedSeller.setWalletBalance(currentWallet.add(sellerShare));
                userRepo.save(managedSeller);
            } else {
                oi.setSellerId(seller != null ? seller.getId() : null);
                oi.setAdminCommission(lineTotal);
                oi.setSellerIncome(BigDecimal.ZERO);
            }

            order.getItems().add(oi);
        }

        // Kiểm tra & cộng lượt sử dụng Voucher trong MySQL nếu đơn có áp dụng mã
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
                BigDecimal minOrder = voucher.getMinOrderAmount() != null ? voucher.getMinOrderAmount() : BigDecimal.ZERO;
                if (itemsTotal.compareTo(minOrder) < 0) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                    return ResponseEntity.badRequest().body(Map.of("message", "Đơn hàng chưa đạt mức tối thiểu để dùng mã " + promoCode + "!"));
                }

                voucher.setUsedCount(used + 1);
                voucherRepo.save(voucher);
            }
        }

        if (body.get("shippingFee") != null) {
            order.setShippingFee(new BigDecimal(body.get("shippingFee").toString()));
        }
        if (body.get("totalAmount") != null) {
            order.setTotalAmount(new BigDecimal(body.get("totalAmount").toString()));
        } else {
            order.setTotalAmount(itemsTotal.add(order.getShippingFee()));
        }

        if (Boolean.TRUE.equals(body.get("isPaid"))) {
            order.setOrderStatus("PAID");
        }

        return ResponseEntity.ok(orderRepo.save(order));
    }

    // Người mua tự hủy đơn hàng kèm lý do (Hoàn kho + Trừ lại 90% ví người bán)
    @PutMapping("/orders/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelOrder(@AuthenticationPrincipal User user,
                                         @PathVariable Long id,
                                         @RequestBody(required = false) Map<String, String> body) {
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        boolean isAdmin = user != null && "ROLE_ADMIN".equals(user.getRole());
        boolean isOwner = user != null && order.getUser() != null && order.getUser().getId().equals(user.getId());
        if (!isAdmin && !isOwner) {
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
                    if (seller != null && "ROLE_SELLER".equals(seller.getRole())) {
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