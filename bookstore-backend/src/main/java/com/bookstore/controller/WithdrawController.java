package com.bookstore.controller;

import com.bookstore.entity.User;
import com.bookstore.entity.WithdrawRequest;
import com.bookstore.repository.UserRepository;
import com.bookstore.repository.WithdrawRequestRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class WithdrawController {

    private final WithdrawRequestRepository withdrawRepo;
    private final UserRepository userRepo;

    public WithdrawController(WithdrawRequestRepository withdrawRepo, UserRepository userRepo) {
        this.withdrawRepo = withdrawRepo;
        this.userRepo = userRepo;
    }

    private User getCurrentUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new RuntimeException("Bạn chưa đăng nhập!");
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof User u) {
            return userRepo.findById(u.getId()).orElse(u);
        }

        String identifier = (principal instanceof UserDetails ud)
                ? ud.getUsername()
                : authentication.getName();

        if (identifier == null || identifier.isBlank()) {
            throw new RuntimeException("Không xác định được thông tin đăng nhập!");
        }

        String key = identifier.trim();
        return userRepo.findAll().stream()
                .filter(u -> (u.getUsername() != null && u.getUsername().equalsIgnoreCase(key))
                        || (u.getEmail() != null && u.getEmail().equalsIgnoreCase(key))
                        || String.valueOf(u.getId()).equals(key))
                .findFirst()
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản!"));
    }

    private boolean hasRole(User user, String... allowedRoles) {
        if (user == null || user.getRole() == null) {
            return false;
        }
        String normalizedRole = user.getRole().replace("ROLE_", "").trim();
        for (String allowed : allowedRoles) {
            if (allowed.equalsIgnoreCase(normalizedRole)) {
                return true;
            }
        }
        return false;
    }

    private double getUserWallet(User user) {
        try {
            Object val = user.getClass().getMethod("getWalletBalance").invoke(user);
            if (val instanceof Number n) {
                return n.doubleValue();
            }
        } catch (Exception ignored) {
        }
        return 0.0;
    }

    private void setUserWallet(User user, double newBalance) {
        try {
            var getter = user.getClass().getMethod("getWalletBalance");
            Class<?> returnType = getter.getReturnType();
            if (returnType == BigDecimal.class) {
                user.getClass().getMethod("setWalletBalance", BigDecimal.class)
                        .invoke(user, BigDecimal.valueOf(Math.round(newBalance)));
            } else if (returnType == Double.class || returnType == double.class) {
                user.getClass().getMethod("setWalletBalance", returnType)
                        .invoke(user, newBalance);
            }
        } catch (Exception e) {
            throw new RuntimeException("Không thể cập nhật số dư ví: " + e.getMessage());
        }
    }

    // Người bán xem lịch sử rút tiền của mình
    @GetMapping("/seller/withdraws")
    public ResponseEntity<List<WithdrawRequest>> getMyWithdraws(Authentication authentication) {
        User user = getCurrentUser(authentication);
        return ResponseEntity.ok(withdrawRepo.findBySellerIdOrderByCreatedAtDesc(user.getId()));
    }

    // Người bán tạo yêu cầu rút tiền từ Ví doanh thu (90%)
    @PostMapping("/seller/withdraw")
    public ResponseEntity<?> createWithdrawRequest(@RequestBody Map<String, Object> body, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (!hasRole(user, "SELLER", "ADMIN")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Chỉ tài khoản Người bán mới có thể tạo lệnh rút tiền!"));
        }

        double amount = 0;
        try {
            amount = Double.parseDouble(String.valueOf(body.getOrDefault("amount", 0)));
        } catch (NumberFormatException ignored) {
        }
        String bankInfo = String.valueOf(body.getOrDefault("bankInfo", "")).trim();

        if (amount < 50000) {
            return ResponseEntity.badRequest().body(Map.of("message", "Số tiền rút tối thiểu là 50.000 đ!"));
        }
        if (bankInfo.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập thông tin tài khoản ngân hàng nhận tiền!"));
        }

        double currentBalance = getUserWallet(user);
        if (amount > currentBalance) {
            return ResponseEntity.badRequest().body(Map.of("message", "Số dư ví hiện tại không đủ để rút số tiền này!"));
        }

        // Trừ tạm số dư ví của người bán
        setUserWallet(user, currentBalance - amount);
        userRepo.save(user);

        WithdrawRequest req = new WithdrawRequest();
        req.setSeller(user);
        req.setAmount(amount);
        req.setBankInfo(bankInfo);
        req.setStatus("PENDING");
        req.setCreatedAt(LocalDateTime.now());
        withdrawRepo.save(req);

        return ResponseEntity.ok(Map.of(
                "message", "Đã gửi yêu cầu rút " + String.format("%,.0f", amount) + " đ! Đang chờ Admin xác nhận chuyển khoản.",
                "newWalletBalance", currentBalance - amount
        ));
    }

    // Admin xem toàn bộ yêu cầu rút tiền
    @GetMapping("/admin/withdraws")
    public ResponseEntity<?> getAllWithdraws(Authentication authentication) {
        User admin = getCurrentUser(authentication);
        if (!hasRole(admin, "ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("message", "Không có quyền truy cập!"));
        }
        return ResponseEntity.ok(withdrawRepo.findAllByOrderByCreatedAtDesc());
    }

    // Admin xác nhận đã chuyển khoản trả tiền cho Shop
    @PutMapping("/admin/withdraws/{id}/approve")
    public ResponseEntity<?> approveWithdraw(@PathVariable Long id,
                                             @RequestBody(required = false) Map<String, String> body,
                                             Authentication authentication) {
        User admin = getCurrentUser(authentication);
        if (!hasRole(admin, "ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("message", "Không có quyền truy cập!"));
        }

        WithdrawRequest req = withdrawRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu rút tiền!"));

        if (!"PENDING".equals(req.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Yêu cầu này đã được xử lý trước đó!"));
        }

        String note = (body != null && body.get("adminNote") != null && !body.get("adminNote").isBlank())
                ? body.get("adminNote").trim()
                : "Admin đã chuyển khoản thành công";

        req.setStatus("APPROVED");
        req.setAdminNote(note);
        req.setProcessedAt(LocalDateTime.now());
        withdrawRepo.save(req);

        return ResponseEntity.ok(Map.of("message", "Đã xác nhận thanh toán rút tiền cho gian hàng!"));
    }

    // Admin từ chối -> tự động hoàn lại tiền vào Ví người bán
    @PutMapping("/admin/withdraws/{id}/reject")
    public ResponseEntity<?> rejectWithdraw(@PathVariable Long id,
                                            @RequestBody(required = false) Map<String, String> body,
                                            Authentication authentication) {
        User admin = getCurrentUser(authentication);
        if (!hasRole(admin, "ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("message", "Không có quyền truy cập!"));
        }

        WithdrawRequest req = withdrawRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu rút tiền!"));

        if (!"PENDING".equals(req.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Yêu cầu này đã được xử lý trước đó!"));
        }

        String reason = (body != null && body.get("adminNote") != null && !body.get("adminNote").isBlank())
                ? body.get("adminNote").trim()
                : "Thông tin tài khoản ngân hàng chưa chính xác";

        User seller = req.getSeller();
        setUserWallet(seller, getUserWallet(seller) + req.getAmount());
        userRepo.save(seller);

        req.setStatus("REJECTED");
        req.setAdminNote(reason);
        req.setProcessedAt(LocalDateTime.now());
        withdrawRepo.save(req);

        return ResponseEntity.ok(Map.of("message", "Đã từ chối yêu cầu và hoàn trả tiền về ví người bán!"));
    }
}