package com.bookstore.controller;

import com.bookstore.entity.Book;
import com.bookstore.entity.Category;
import com.bookstore.entity.Order;
import com.bookstore.entity.OrderItem;
import com.bookstore.entity.SellerRequest;
import com.bookstore.entity.User;
import com.bookstore.entity.WithdrawRequest;
import com.bookstore.repository.BookRepository;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.repository.OrderRepository;
import com.bookstore.repository.SellerRequestRepository;
import com.bookstore.repository.UserRepository;
import com.bookstore.repository.WithdrawRequestRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.*;

@RestController
public class SellerController {

    public static final BigDecimal DEPOSIT_AMOUNT = new BigDecimal("2000000"); // Cọc 2.000.000đ
    public static final BigDecimal ADMIN_COMMISSION_RATE = new BigDecimal("0.10"); // 10% Admin
    public static final BigDecimal SELLER_INCOME_RATE = new BigDecimal("0.90");    // 90% Người bán

    private final SellerRequestRepository requestRepo;
    private final UserRepository userRepo;
    private final BookRepository bookRepo;
    private final OrderRepository orderRepo;
    private final CategoryRepository catRepo;
    private final WithdrawRequestRepository withdrawRepo;

    public SellerController(SellerRequestRepository requestRepo,
                            UserRepository userRepo,
                            BookRepository bookRepo,
                            OrderRepository orderRepo,
                            CategoryRepository catRepo,
                            WithdrawRequestRepository withdrawRepo) {
        this.requestRepo = requestRepo;
        this.userRepo = userRepo;
        this.bookRepo = bookRepo;
        this.orderRepo = orderRepo;
        this.catRepo = catRepo;
        this.withdrawRepo = withdrawRepo;
    }

    private User getCurrentUser(Authentication auth) {
        if (auth == null || auth.getPrincipal() == null) {
            throw new RuntimeException("Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn!");
        }
        Object principal = auth.getPrincipal();
        if (principal instanceof User) {
            User u = (User) principal;
            return userRepo.findById(u.getId()).orElse(u);
        }
        String username = auth.getName();
        return userRepo.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng: " + username));
    }

    private String trimValue(Map<String, String> body, String key) {
        if (body == null || body.get(key) == null) {
            return "";
        }
        return body.get(key).trim();
    }

    private Map<String, Object> toRequestMap(SellerRequest r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("shopName", r.getShopName());
        m.put("phone", r.getPhone());
        m.put("bankInfo", r.getBankInfo());
        m.put("depositAmount", r.getDepositAmount());
        m.put("depositProofUrl", r.getDepositProofUrl());
        m.put("status", r.getStatus());
        m.put("adminNote", r.getAdminNote());
        m.put("createdAt", r.getCreatedAt());
        if (r.getUser() != null) {
            Map<String, Object> u = new LinkedHashMap<>();
            u.put("id", r.getUser().getId());
            u.put("username", r.getUser().getUsername());
            u.put("email", r.getUser().getEmail());
            m.put("user", u);
        }
        return m;
    }

    @PostMapping("/api/seller-requests/upload-proof")
    public ResponseEntity<?> uploadDepositProof(@RequestParam("file") MultipartFile file) {
        try {
            if (file == null || file.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng chọn ảnh biên lai chuyển khoản!"));
            }
            Path uploadDir = Paths.get("uploads");
            if (!Files.exists(uploadDir)) {
                Files.createDirectories(uploadDir);
            }
            String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "receipt.jpg";
            String fileName = UUID.randomUUID().toString() + "_" + originalName.replaceAll("\\s+", "_");
            Files.copy(file.getInputStream(), uploadDir.resolve(fileName));

            return ResponseEntity.ok(Map.of("url", "/uploads/" + fileName));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("message", "Lỗi tải ảnh biên lai: " + e.getMessage()));
        }
    }

    @PostMapping("/api/seller-requests")
    public ResponseEntity<?> createRequest(@RequestBody Map<String, String> body, Authentication auth) {
        try {
            User user = getCurrentUser(auth);

            if ("ROLE_SELLER".equals(user.getRole()) || "ROLE_ADMIN".equals(user.getRole())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Tài khoản của bạn đã có quyền bán sách!"));
            }
            if (requestRepo.existsByUserIdAndStatus(user.getId(), "PENDING")) {
                return ResponseEntity.badRequest().body(Map.of("message", "Bạn đang có một yêu cầu chờ Admin duyệt!"));
            }

            String shopName = body.getOrDefault("shopName", "").trim();
            String phone = body.getOrDefault("phone", "").trim();
            String bankInfo = body.getOrDefault("bankInfo", "").trim();
            String depositProofUrl = body.getOrDefault("depositProofUrl", "").trim();

            if (shopName.isEmpty() || phone.isEmpty() || bankInfo.isEmpty() || depositProofUrl.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng điền đủ thông tin gian hàng và ảnh biên lai cọc 2.000.000đ!"));
            }

            SellerRequest req = new SellerRequest();
            req.setUser(user);
            req.setShopName(shopName);
            req.setPhone(phone);
            req.setBankInfo(bankInfo);
            req.setDepositAmount(DEPOSIT_AMOUNT);
            req.setDepositProofUrl(depositProofUrl);
            req.setStatus("PENDING");

            SellerRequest saved = requestRepo.save(req);
            return ResponseEntity.ok(toRequestMap(saved));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.badRequest().body(Map.of("message", "Lỗi gửi yêu cầu: " + e.getMessage()));
        }
    }

    @GetMapping("/api/seller-requests/my")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getMyRequests(Authentication auth) {
        try {
            User user = getCurrentUser(auth);
            var list = new ArrayList<>();
            for (SellerRequest r : requestRepo.findByUserIdOrderByCreatedAtDesc(user.getId())) {
                list.add(toRequestMap(r));
            }
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/api/admin/seller-requests")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getAllRequests() {
        var list = new ArrayList<>();
        for (SellerRequest r : requestRepo.findAllByOrderByCreatedAtDesc()) {
            list.add(toRequestMap(r));
        }
        return ResponseEntity.ok(list);
    }

    // Admin thống kê tổng hoa hồng 10% thu được từ tất cả các gian hàng
    @GetMapping("/api/admin/commission-stats")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getAdminCommissionStats() {
        BigDecimal totalMarketplaceSales = BigDecimal.ZERO;
        BigDecimal totalAdminCommission10 = BigDecimal.ZERO;
        BigDecimal totalSellerIncome90 = BigDecimal.ZERO;
        int marketplaceOrderItemsCount = 0;

        for (Order o : orderRepo.findAll()) {
            if ("CANCELLED".equalsIgnoreCase(o.getOrderStatus()) || o.getItems() == null) continue;
            for (OrderItem oi : o.getItems()) {
                if (oi.getSellerId() != null) {
                    BigDecimal unit = oi.getUnitPrice() != null ? oi.getUnitPrice() : BigDecimal.ZERO;
                    int qty = oi.getQuantity() != null ? oi.getQuantity() : 0;
                    BigDecimal line = unit.multiply(BigDecimal.valueOf(qty));

                    totalMarketplaceSales = totalMarketplaceSales.add(line);
                    totalAdminCommission10 = totalAdminCommission10.add(
                            oi.getAdminCommission() != null ? oi.getAdminCommission() : BigDecimal.ZERO
                    );
                    totalSellerIncome90 = totalSellerIncome90.add(
                            oi.getSellerIncome() != null ? oi.getSellerIncome() : BigDecimal.ZERO
                    );
                    marketplaceOrderItemsCount++;
                }
            }
        }

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalMarketplaceSales", totalMarketplaceSales);
        stats.put("totalAdminCommission10", totalAdminCommission10);
        stats.put("totalSellerIncome90", totalSellerIncome90);
        stats.put("marketplaceOrderItemsCount", marketplaceOrderItemsCount);
        return ResponseEntity.ok(stats);
    }

    @PutMapping("/api/admin/seller-requests/{id}/approve")
    @Transactional
    public ResponseEntity<?> approveRequest(@PathVariable Long id) {
        SellerRequest req = requestRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu"));

        if (!"PENDING".equals(req.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Yêu cầu này đã được xử lý trước đó!"));
        }

        req.setStatus("APPROVED");
        requestRepo.save(req);

        User user = req.getUser();
        user.setRole("ROLE_SELLER");
        user.setShopName(req.getShopName());
        BigDecimal currentDeposit = (user.getDepositAmount() != null) ? user.getDepositAmount() : BigDecimal.ZERO;
        user.setDepositAmount(currentDeposit.add(DEPOSIT_AMOUNT));
        userRepo.save(user);

        return ResponseEntity.ok(Map.of("message", "Đã duyệt người bán và ghi nhận tiền cọc 2.000.000đ!"));
    }

    @PutMapping("/api/admin/seller-requests/{id}/reject")
    public ResponseEntity<?> rejectRequest(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        SellerRequest req = requestRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu"));

        req.setStatus("REJECTED");
        req.setAdminNote(body != null ? body.getOrDefault("adminNote", "Thông tin hoặc biên lai cọc chưa hợp lệ") : "Từ chối");
        requestRepo.save(req);

        return ResponseEntity.ok(Map.of("message", "Đã từ chối yêu cầu mở gian hàng."));
    }

    @GetMapping("/api/seller/dashboard")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getSellerDashboard(Authentication auth) {
        User user = getCurrentUser(auth);
        boolean isAdmin = "ROLE_ADMIN".equals(user.getRole());

        List<Book> allBooks = bookRepo.findAll();
        var myBooks = new ArrayList<>();

        for (Book b : allBooks) {
            boolean isMyBook = (b.getSeller() != null && b.getSeller().getId().equals(user.getId()))
                    || (isAdmin && b.getSeller() == null);

            if (isMyBook) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", b.getId());
                item.put("title", b.getTitle());
                item.put("author", b.getAuthor());
                item.put("price", b.getPrice());
                item.put("stock", b.getStock());
                item.put("active", Boolean.TRUE.equals(b.getActive()));
                item.put("description", b.getDescription());
                item.put("categoryId", b.getCategory() != null ? b.getCategory().getId() : null);
                item.put("category", b.getCategory() != null ? b.getCategory().getName() : "Khác");
                item.put("imageUrl", (b.getImages() != null && !b.getImages().isEmpty())
                        ? b.getImages().get(0).getImageUrl() : null);
                myBooks.add(item);
            }
        }

        var sellerOrders = new ArrayList<>();
        BigDecimal adminOwnRevenue = BigDecimal.ZERO;

        List<Order> allOrders = orderRepo.findAllByOrderByCreatedAtDesc();
        for (Order o : allOrders) {
            if (o.getItems() == null) continue;
            String status = o.getOrderStatus() != null ? o.getOrderStatus() : "PENDING";

            for (OrderItem oi : o.getItems()) {
                User bookSeller = (oi.getBook() != null) ? oi.getBook().getSeller() : null;

                boolean isMyOrderItem = (oi.getSellerId() != null && oi.getSellerId().equals(user.getId()))
                        || (bookSeller != null && bookSeller.getId().equals(user.getId()))
                        || (isAdmin && oi.getSellerId() == null && bookSeller == null);

                if (isMyOrderItem) {
                    BigDecimal unitPrice = oi.getUnitPrice() != null ? oi.getUnitPrice() : BigDecimal.ZERO;
                    int qty = oi.getQuantity() != null ? oi.getQuantity() : 0;
                    BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(qty));

                    BigDecimal commission = isAdmin
                            ? BigDecimal.ZERO
                            : (oi.getAdminCommission() != null ? oi.getAdminCommission() : BigDecimal.ZERO);
                    BigDecimal income = isAdmin
                            ? lineTotal
                            : (oi.getSellerIncome() != null ? oi.getSellerIncome() : BigDecimal.ZERO);

                    if (isAdmin && !"CANCELLED".equalsIgnoreCase(status)) {
                        adminOwnRevenue = adminOwnRevenue.add(lineTotal);
                    }

                    Map<String, Object> ordMap = new LinkedHashMap<>();
                    ordMap.put("orderItemId", oi.getId());
                    ordMap.put("orderId", o.getId());
                    ordMap.put("orderCode", o.getOrderCode());
                    ordMap.put("orderStatus", status);
                    ordMap.put("note", o.getNote() != null ? o.getNote() : "");
                    ordMap.put("createdAt", o.getCreatedAt() != null ? o.getCreatedAt().toString() : "");
                    ordMap.put("buyerUsername", o.getUser() != null ? o.getUser().getUsername() : "Khách");
                    ordMap.put("receiverName", o.getReceiverName());
                    ordMap.put("receiverPhone", o.getReceiverPhone());
                    ordMap.put("shippingAddress", o.getShippingAddress());
                    ordMap.put("bookId", oi.getBook() != null ? oi.getBook().getId() : null);
                    ordMap.put("bookTitle", oi.getBook() != null ? oi.getBook().getTitle() : "Sách");
                    ordMap.put("quantity", qty);
                    ordMap.put("unitPrice", unitPrice);
                    ordMap.put("lineTotal", lineTotal);
                    ordMap.put("adminCommission", commission);
                    ordMap.put("sellerIncome", income);
                    sellerOrders.add(ordMap);
                }
            }
        }

        BigDecimal wallet = isAdmin
                ? adminOwnRevenue
                : (user.getWalletBalance() != null ? user.getWalletBalance() : BigDecimal.ZERO);

        String displayShopName = (user.getShopName() != null && !user.getShopName().isBlank())
                ? user.getShopName()
                : (isAdmin ? "Gian hàng Admin (BookStore Official)" : "Gian hàng của tôi");

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("isAdmin", isAdmin);
        data.put("shopName", displayShopName);
        data.put("depositAmount", user.getDepositAmount() != null ? user.getDepositAmount() : BigDecimal.ZERO);
        data.put("walletBalance", wallet);
        data.put("commissionRate", isAdmin ? "100% doanh thu Admin" : "10% phí sàn / 90% người bán nhận");
        data.put("books", myBooks);
        data.put("orders", sellerOrders);
        return ResponseEntity.ok(data);
    }

    @PutMapping("/api/seller/books/{id}")
    @Transactional
    public ResponseEntity<?> updateBook(@PathVariable Long id,
                                        @RequestBody Map<String, Object> body,
                                        Authentication auth) {
        User user = getCurrentUser(auth);
        Book book = bookRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sách"));

        boolean isAdmin = "ROLE_ADMIN".equals(user.getRole());
        boolean isOwner = book.getSeller() != null && book.getSeller().getId().equals(user.getId());
        if (!isAdmin && !isOwner) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền sửa sách của gian hàng khác!"));
        }

        if (body.get("title") != null) book.setTitle(body.get("title").toString().trim());
        if (body.get("author") != null) book.setAuthor(body.get("author").toString().trim());
        if (body.get("price") != null) book.setPrice(new BigDecimal(body.get("price").toString()));
        if (body.get("stock") != null) book.setStock(Integer.parseInt(body.get("stock").toString()));
        if (body.get("description") != null) book.setDescription(body.get("description").toString());
        if (body.get("categoryId") != null && !body.get("categoryId").toString().isBlank()) {
            Long catId = Long.parseLong(body.get("categoryId").toString());
            Category cat = catRepo.findById(catId).orElse(null);
            book.setCategory(cat);
        }

        bookRepo.save(book);
        return ResponseEntity.ok(Map.of("message", "Cập nhật thông tin sách thành công!"));
    }

    @PutMapping("/api/seller/orders/{orderId}/status")
    @Transactional
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long orderId,
                                               @RequestBody Map<String, String> body,
                                               Authentication auth) {
        User user = getCurrentUser(auth);
        Order order = orderRepo.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        String newStatus = body.getOrDefault("status", "").toUpperCase().trim();
        List<String> validStatuses = List.of("PENDING", "CONFIRMED", "SHIPPING", "COMPLETED", "PAID", "CANCELLED");
        if (!validStatuses.contains(newStatus)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Trạng thái không hợp lệ!"));
        }

        String oldStatus = order.getOrderStatus() != null ? order.getOrderStatus().toUpperCase() : "PENDING";
        if ("CANCELLED".equals(oldStatus) && !"CANCELLED".equals(newStatus)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Đơn hàng đã hủy không thể khôi phục!"));
        }

        boolean isAdmin = "ROLE_ADMIN".equals(user.getRole());
        boolean hasPermission = isAdmin;
        if (!isAdmin && order.getItems() != null) {
            for (OrderItem oi : order.getItems()) {
                if ((oi.getSellerId() != null && oi.getSellerId().equals(user.getId()))
                        || (oi.getBook() != null && oi.getBook().getSeller() != null
                        && oi.getBook().getSeller().getId().equals(user.getId()))) {
                    hasPermission = true;
                    break;
                }
            }
        }
        if (!hasPermission) {
            return ResponseEntity.status(403).body(Map.of("message", "Bạn không có quyền xử lý đơn hàng này!"));
        }

        // Nếu chuyển sang HỦY ĐƠN -> Hoàn trả tồn kho sách và trừ lại 90% doanh thu trong ví người bán
        if ("CANCELLED".equals(newStatus) && !"CANCELLED".equals(oldStatus) && order.getItems() != null) {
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
                        BigDecimal updatedWallet = currentWallet.subtract(income);
                        seller.setWalletBalance(updatedWallet.max(BigDecimal.ZERO));
                        userRepo.save(seller);
                    }
                }
            }
        }

        order.setOrderStatus(newStatus);
        orderRepo.save(order);
        return ResponseEntity.ok(Map.of("message", "Đã cập nhật trạng thái đơn hàng thành: " + newStatus));
    }

    // Người bán hủy đăng ký bán (đóng gian hàng): ẩn mềm sách, thu hồi ROLE_SELLER -> ROLE_USER, tạo lệnh hoàn cọc
    @PostMapping("/api/seller/cancel-registration")
    @Transactional
    public ResponseEntity<?> cancelRegistration(@RequestBody(required = false) Map<String, String> body,
                                                Authentication auth) {
        User user = getCurrentUser(auth);
        String role = user.getRole() != null ? user.getRole().trim() : "";

        // Bảo vệ gian hàng chính thức của Admin
        if ("ROLE_ADMIN".equalsIgnoreCase(role)
                || "ADMIN".equalsIgnoreCase(role)
                || "admin".equalsIgnoreCase(user.getUsername())) {
            return ResponseEntity.status(403).body(Map.of("message", "Tài khoản quản trị không thể hủy gian hàng!"));
        }

        boolean isSeller = "ROLE_SELLER".equalsIgnoreCase(role) || "SELLER".equalsIgnoreCase(role);
        if (!isSeller) {
            return ResponseEntity.status(403).body(Map.of("message", "Tài khoản hiện không có quyền Người bán!"));
        }

        String confirmText = trimValue(body, "confirmText");
        if (!"HUY BAN".equalsIgnoreCase(confirmText)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng gõ đúng 'HUY BAN' để xác nhận đóng gian hàng!"));
        }

        String bankInfo = trimValue(body, "bankInfo");
        if (bankInfo.isEmpty()) {
            String bankName = trimValue(body, "bankName");
            String accountNumber = trimValue(body, "accountNumber");
            String accountName = trimValue(body, "accountName");
            if (bankName.isEmpty() || accountNumber.isEmpty() || accountName.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ tên ngân hàng, số tài khoản và tên chủ tài khoản nhận tiền cọc!"));
            }
            bankInfo = bankName + " - " + accountNumber + " - " + accountName;
        }

        // 1. Chặn nếu còn đơn hàng chưa hoàn tất / chưa hủy
        if (orderRepo.hasUnfinishedOrders(user.getId())) {
            return ResponseEntity.status(409).body(Map.of("message", "Không thể hủy: bạn vẫn còn đơn hàng chưa hoàn tất hoặc chưa hủy!"));
        }

        // 2. Chặn nếu còn yêu cầu rút tiền / hoàn cọc đang chờ Admin duyệt
        if (withdrawRepo.existsBySellerIdAndStatus(user.getId(), "PENDING")) {
            return ResponseEntity.status(409).body(Map.of("message", "Không thể hủy: bạn đang có yêu cầu rút tiền hoặc hoàn cọc chờ Admin duyệt!"));
        }

        // 3. Chặn nếu ví doanh thu chưa rút hết
        BigDecimal wallet = user.getWalletBalance() != null ? user.getWalletBalance() : BigDecimal.ZERO;
        if (wallet.compareTo(BigDecimal.ZERO) > 0) {
            return ResponseEntity.status(409).body(Map.of(
                    "message", "Vui lòng rút hết số dư ví doanh thu (" + String.format("%,.0f", wallet.doubleValue()) + " đ) trước khi hủy đăng ký bán!"
            ));
        }

        // 4. Tạo yêu cầu hoàn tiền cọc theo đúng depositAmount đang lưu (nếu > 0) và đưa depositAmount về 0
        BigDecimal refundDeposit = user.getDepositAmount() != null ? user.getDepositAmount() : BigDecimal.ZERO;
        if (refundDeposit.compareTo(BigDecimal.ZERO) > 0) {
            WithdrawRequest refund = new WithdrawRequest();
            refund.setSeller(user);
            refund.setAmount(refundDeposit.doubleValue());
            refund.setBankInfo(bankInfo);
            refund.setStatus("PENDING");
            refund.setRequestType("DEPOSIT_REFUND");
            refund.setNote("Hoàn tiền cọc đóng gian hàng (hủy đăng ký bán)");
            refund.setCreatedAt(LocalDateTime.now());
            withdrawRepo.save(refund);

            user.setDepositAmount(BigDecimal.ZERO);
        }

        // 5. Thu hồi quyền bán về ROLE_USER (giữ nguyên shopName để đơn hàng cũ hiển thị bình thường)
        user.setRole("ROLE_USER");
        userRepo.save(user);

        // 6. Đánh dấu đơn đăng ký bán APPROVED gần nhất sang CANCELLED
        for (SellerRequest sr : requestRepo.findByUserIdOrderByCreatedAtDesc(user.getId())) {
            if ("APPROVED".equalsIgnoreCase(sr.getStatus())) {
                sr.setStatus("CANCELLED");
                sr.setAdminNote("Người bán đã chủ động hủy đăng ký bán / đóng gian hàng");
                requestRepo.save(sr);
                break;
            }
        }

        // 7. Ẩn mềm toàn bộ sách của seller (đặt cuối vì clearAutomatically = true)
        int hiddenCount = bookRepo.hideAllBySellerId(user.getId());

        String message = refundDeposit.compareTo(BigDecimal.ZERO) > 0
                ? "Hủy đăng ký bán thành công. Đã ẩn " + hiddenCount + " đầu sách và gửi yêu cầu hoàn cọc "
                    + String.format("%,.0f", refundDeposit.doubleValue()) + " đ chờ Admin duyệt."
                : "Hủy đăng ký bán thành công. Đã ẩn " + hiddenCount + " đầu sách. Tài khoản hiện không còn tiền cọc chờ hoàn.";

        return ResponseEntity.ok(Map.of("message", message));
    }
}