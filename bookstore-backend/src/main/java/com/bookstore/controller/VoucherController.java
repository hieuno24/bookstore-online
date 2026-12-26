package com.bookstore.controller;

import com.bookstore.entity.Book;
import com.bookstore.entity.User;
import com.bookstore.entity.Voucher;
import com.bookstore.repository.BookRepository;
import com.bookstore.repository.UserRepository;
import com.bookstore.repository.VoucherRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
public class VoucherController {

    private static final String ADMIN_SHOP_NAME = "BookStore Official";

    private final VoucherRepository voucherRepository;
    private final UserRepository userRepository;
    private final BookRepository bookRepository;

    public VoucherController(
            VoucherRepository voucherRepository,
            UserRepository userRepository,
            BookRepository bookRepository
    ) {
        this.voucherRepository = voucherRepository;
        this.userRepository = userRepository;
        this.bookRepository = bookRepository;
    }

    private User getCurrentUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof User u) {
            return userRepository.findById(u.getId()).orElse(u);
        }

        String identifier = (principal instanceof UserDetails ud)
                ? ud.getUsername()
                : authentication.getName();

        if (identifier == null || identifier.isBlank()) {
            return null;
        }

        String key = identifier.trim();
        return userRepository.findAll().stream()
                .filter(u -> (u.getUsername() != null && u.getUsername().equalsIgnoreCase(key))
                        || (u.getEmail() != null && u.getEmail().equalsIgnoreCase(key))
                        || String.valueOf(u.getId()).equals(key))
                .findFirst()
                .orElse(null);
    }

    private boolean isAdminUser(User user) {
        if (user == null) return false;
        String role = user.getRole() != null ? user.getRole().trim().toUpperCase() : "";
        return "ROLE_ADMIN".equals(role)
                || "ADMIN".equals(role)
                || "admin".equalsIgnoreCase(user.getUsername());
    }

    private boolean isSellerOrAdmin(User user) {
        if (user == null) return false;
        String role = user.getRole() != null ? user.getRole().trim().toUpperCase() : "";
        return isAdminUser(user) || "ROLE_SELLER".equals(role) || "SELLER".equals(role);
    }

    private boolean isOwnedBy(Voucher v, User user, boolean asAdmin) {
        if (v == null || user == null) return false;
        if (asAdmin) {
            return v.getOwnerId() == null
                    || v.getOwnerId().equals(user.getId())
                    || ADMIN_SHOP_NAME.equalsIgnoreCase(v.getShopName());
        }
        return v.getOwnerId() != null && v.getOwnerId().equals(user.getId());
    }

    private boolean isAdminVoucher(Voucher v) {
        if (v == null || v.getOwnerId() == null) return true;
        if (ADMIN_SHOP_NAME.equalsIgnoreCase(v.getShopName())) return true;
        if ("admin".equalsIgnoreCase(v.getOwnerUsername())) return true;
        User owner = userRepository.findById(v.getOwnerId()).orElse(null);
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

    private void ensureDefaultVouchers() {
        if (voucherRepository.count() > 0) return;

        User adminUser = userRepository.findAll().stream()
                .filter(this::isAdminUser)
                .findFirst()
                .orElse(null);

        Long adminId = adminUser != null ? adminUser.getId() : null;
        String adminUsername = adminUser != null ? adminUser.getUsername() : "admin";

        Voucher v1 = new Voucher();
        v1.setCode("SACHMOI30");
        v1.setType("percent");
        v1.setValue(new BigDecimal("30"));
        v1.setTitle("Giảm 30% sách BookStore Official");
        v1.setMinOrderAmount(BigDecimal.ZERO);
        v1.setActive(true);
        v1.setOwnerId(adminId);
        v1.setOwnerUsername(adminUsername);
        v1.setShopName(ADMIN_SHOP_NAME);

        Voucher v2 = new Voucher();
        v2.setCode("FREESHIP");
        v2.setType("freeship");
        v2.setValue(new BigDecimal("100"));
        v2.setTitle("Miễn phí vận chuyển (sách BookStore Official)");
        v2.setMinOrderAmount(BigDecimal.ZERO);
        v2.setActive(true);
        v2.setOwnerId(adminId);
        v2.setOwnerUsername(adminUsername);
        v2.setShopName(ADMIN_SHOP_NAME);

        Voucher v3 = new Voucher();
        v3.setCode("GIAM20K");
        v3.setType("fixed");
        v3.setValue(new BigDecimal("20000"));
        v3.setTitle("Giảm trực tiếp 20.000đ sách BookStore Official");
        v3.setMinOrderAmount(new BigDecimal("100000"));
        v3.setActive(true);
        v3.setOwnerId(adminId);
        v3.setOwnerUsername(adminUsername);
        v3.setShopName(ADMIN_SHOP_NAME);

        voucherRepository.saveAll(List.of(v1, v2, v3));
    }

    // ==================== PUBLIC (KHÁCH HÀNG) ====================

    @GetMapping("/api/vouchers/active")
    public List<Voucher> getActiveVouchers() {
        ensureDefaultVouchers();
        LocalDate today = LocalDate.now();
        return voucherRepository.findByActiveTrue().stream()
                .filter(v -> v.getExpiresAt() == null || !v.getExpiresAt().isBefore(today))
                .filter(v -> v.getUsageLimit() == null
                        || (v.getUsedCount() != null && v.getUsedCount() < v.getUsageLimit()))
                .toList();
    }

    @PostMapping("/api/vouchers/validate")
    @Transactional(readOnly = true)
    public ResponseEntity<?> validateVoucher(@RequestBody Map<String, Object> body) {
        ensureDefaultVouchers();
        String code = body.get("code") != null ? body.get("code").toString().trim().toUpperCase() : "";

        Voucher v = voucherRepository.findByCodeIgnoreCase(code).orElse(null);
        if (v == null || !Boolean.TRUE.equals(v.getActive())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá không tồn tại hoặc đã bị khóa!"));
        }

        if (v.getExpiresAt() != null && v.getExpiresAt().isBefore(LocalDate.now())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá đã hết hạn sử dụng!"));
        }

        int usedCount = v.getUsedCount() != null ? v.getUsedCount() : 0;
        if (v.getUsageLimit() != null && usedCount >= v.getUsageLimit()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá đã hết lượt sử dụng!"));
        }

        boolean adminVoucher = isAdminVoucher(v);
        String shopLabel = resolveVoucherShopName(v, adminVoucher);

        BigDecimal eligibleSubtotal = BigDecimal.ZERO;
        List<Long> eligibleBookIds = new ArrayList<>();

        Object rawItemsObj = body.get("items");
        if (rawItemsObj instanceof List<?> rawItems && !rawItems.isEmpty()) {
            for (Object obj : rawItems) {
                if (!(obj instanceof Map<?, ?> itemMap)) continue;
                Object bookIdObj = itemMap.get("bookId");
                Object qtyObj = itemMap.get("quantity");
                if (bookIdObj == null || qtyObj == null) continue;

                long bookId;
                int qty;
                try {
                    bookId = Long.parseLong(String.valueOf(bookIdObj).trim());
                    qty = Integer.parseInt(String.valueOf(qtyObj).trim());
                } catch (NumberFormatException e) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Dữ liệu sách trong giỏ hàng không hợp lệ!"));
                }
                if (qty <= 0) continue;

                Book book = bookRepository.findById(bookId).orElse(null);
                if (book != null
                        && Boolean.TRUE.equals(book.getActive())
                        && isBookEligibleForVoucher(book, v, adminVoucher)) {
                    BigDecimal unitPrice = resolveBookUnitPrice(book);
                    eligibleSubtotal = eligibleSubtotal.add(unitPrice.multiply(BigDecimal.valueOf(qty)));
                    if (!eligibleBookIds.contains(book.getId())) {
                        eligibleBookIds.add(book.getId());
                    }
                }
            }

            if (eligibleSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
                return ResponseEntity.badRequest().body(Map.of(
                        "message",
                        "Mã " + v.getCode() + " chỉ áp dụng cho sách của gian hàng " + shopLabel + "!"
                ));
            }
        } else if (body.get("subtotal") != null && !body.get("subtotal").toString().isBlank()) {
            try {
                eligibleSubtotal = new BigDecimal(body.get("subtotal").toString().trim());
            } catch (NumberFormatException ignored) {
                eligibleSubtotal = BigDecimal.ZERO;
            }
        }

        BigDecimal minOrder = v.getMinOrderAmount() != null ? v.getMinOrderAmount() : BigDecimal.ZERO;
        if (eligibleSubtotal.compareTo(minOrder) < 0) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message",
                    "Mã " + v.getCode() + " chỉ áp dụng khi mua tối thiểu " + minOrder.longValue()
                            + "đ sách của gian hàng " + shopLabel + " (hiện có " + eligibleSubtotal.longValue() + "đ)!"
            ));
        }

        String vType = v.getType() != null ? v.getType().trim().toLowerCase() : "percent";
        BigDecimal vVal = v.getValue() != null ? v.getValue() : BigDecimal.ZERO;
        BigDecimal discountAmount = BigDecimal.ZERO;
        if ("percent".equals(vType)) {
            discountAmount = eligibleSubtotal.multiply(vVal)
                    .divide(new BigDecimal("100"), 0, RoundingMode.HALF_UP)
                    .min(eligibleSubtotal);
        } else if ("fixed".equals(vType)) {
            discountAmount = vVal.min(eligibleSubtotal);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("id", v.getId());
        result.put("code", v.getCode());
        result.put("type", v.getType());
        result.put("value", v.getValue());
        result.put("title", v.getTitle());
        result.put("minOrderAmount", minOrder);
        result.put("usageLimit", v.getUsageLimit());
        result.put("usedCount", usedCount);
        result.put("expiresAt", v.getExpiresAt());
        result.put("active", v.getActive());
        result.put("ownerId", v.getOwnerId());
        result.put("ownerUsername", v.getOwnerUsername());
        result.put("shopName", shopLabel);
        result.put("eligibleSubtotal", eligibleSubtotal);
        result.put("eligibleBookIds", eligibleBookIds);
        result.put("discountAmount", discountAmount);

        return ResponseEntity.ok(result);
    }

    // ==================== ADMIN (BOOKSTORE OFFICIAL) ====================

    @GetMapping("/api/admin/vouchers")
    public ResponseEntity<?> getAdminVouchers(Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isAdminUser(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Không có quyền truy cập."));
        }
        ensureDefaultVouchers();
        List<Voucher> ownList = voucherRepository.findAll().stream()
                .filter(v -> isOwnedBy(v, user, true))
                .toList();
        return ResponseEntity.ok(ownList);
    }

    @PostMapping("/api/admin/vouchers")
    public ResponseEntity<?> saveAdminVoucher(@RequestBody Voucher req, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isAdminUser(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Không có quyền truy cập."));
        }
        return handleSaveVoucher(req, user, true);
    }

    @PutMapping("/api/admin/vouchers/{id}/toggle")
    public ResponseEntity<?> toggleAdminVoucher(@PathVariable Long id, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isAdminUser(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Không có quyền truy cập."));
        }
        return handleToggleVoucher(id, user, true);
    }

    @DeleteMapping("/api/admin/vouchers/{id}")
    public ResponseEntity<?> deleteAdminVoucher(@PathVariable Long id, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isAdminUser(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Không có quyền truy cập."));
        }
        return handleDeleteVoucher(id, user, true);
    }

    // ==================== SELLER (GIAN HÀNG CÁ NHÂN) ====================

    @GetMapping("/api/seller/vouchers")
    public ResponseEntity<?> getSellerVouchers(Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isSellerOrAdmin(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ Người bán hoặc Admin mới quản lý được voucher."));
        }
        ensureDefaultVouchers();
        boolean asAdmin = isAdminUser(user);
        List<Voucher> ownList = asAdmin
                ? voucherRepository.findAll().stream().filter(v -> isOwnedBy(v, user, true)).toList()
                : voucherRepository.findByOwnerId(user.getId());
        return ResponseEntity.ok(ownList);
    }

    @PostMapping("/api/seller/vouchers")
    public ResponseEntity<?> saveSellerVoucher(@RequestBody Voucher req, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isSellerOrAdmin(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ Người bán hoặc Admin mới tạo được voucher."));
        }
        return handleSaveVoucher(req, user, isAdminUser(user));
    }

    @PutMapping("/api/seller/vouchers/{id}/toggle")
    public ResponseEntity<?> toggleSellerVoucher(@PathVariable Long id, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isSellerOrAdmin(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ Người bán hoặc Admin mới thao tác được voucher."));
        }
        return handleToggleVoucher(id, user, isAdminUser(user));
    }

    @DeleteMapping("/api/seller/vouchers/{id}")
    public ResponseEntity<?> deleteSellerVoucher(@PathVariable Long id, Authentication authentication) {
        User user = getCurrentUser(authentication);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Vui lòng đăng nhập."));
        }
        if (!isSellerOrAdmin(user)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ Người bán hoặc Admin mới xóa được voucher."));
        }
        return handleDeleteVoucher(id, user, isAdminUser(user));
    }

    // ==================== HELPER CHUNG ====================

    private ResponseEntity<?> handleSaveVoucher(Voucher req, User user, boolean asAdmin) {
        if (req.getCode() == null || req.getCode().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập mã voucher!"));
        }

        String cleanCode = req.getCode().trim().toUpperCase().replaceAll("\\s+", "");
        String type = req.getType() != null ? req.getType().trim().toLowerCase() : "percent";
        BigDecimal value = "freeship".equals(type)
                ? new BigDecimal("100")
                : (req.getValue() != null ? req.getValue() : BigDecimal.ZERO);

        if (!"freeship".equals(type) && value.compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mức giảm giá phải lớn hơn 0!"));
        }
        if ("percent".equals(type) && value.compareTo(new BigDecimal("90")) > 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "Phần trăm giảm tối đa là 90%!"));
        }

        Voucher existing = voucherRepository.findByCodeIgnoreCase(cleanCode).orElse(null);
        if (existing != null && !isOwnedBy(existing, user, asAdmin)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Mã \"" + cleanCode + "\" đã được gian hàng khác sử dụng, vui lòng chọn mã khác!"));
        }

        String sellerShopName = (user.getShopName() != null && !user.getShopName().isBlank())
                ? user.getShopName().trim()
                : user.getUsername();

        Voucher voucher = existing != null ? existing : new Voucher();
        voucher.setCode(cleanCode);
        voucher.setType(type);
        voucher.setValue(value);
        voucher.setTitle(req.getTitle());
        voucher.setMinOrderAmount(req.getMinOrderAmount() != null ? req.getMinOrderAmount() : BigDecimal.ZERO);
        voucher.setUsageLimit(req.getUsageLimit());
        if (voucher.getUsedCount() == null) voucher.setUsedCount(0);
        voucher.setExpiresAt(req.getExpiresAt());
        voucher.setActive(req.getActive() != null ? req.getActive() : true);
        voucher.setOwnerId(user.getId());
        voucher.setOwnerUsername(user.getUsername());
        voucher.setShopName(asAdmin ? ADMIN_SHOP_NAME : sellerShopName);

        return ResponseEntity.ok(voucherRepository.save(voucher));
    }

    private ResponseEntity<?> handleToggleVoucher(Long id, User user, boolean asAdmin) {
        Voucher v = voucherRepository.findById(id).orElse(null);
        if (v == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy mã giảm giá."));
        }
        if (!isOwnedBy(v, user, asAdmin)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Bạn không thể thay đổi voucher của gian hàng khác!"));
        }
        v.setActive(!Boolean.TRUE.equals(v.getActive()));
        return ResponseEntity.ok(voucherRepository.save(v));
    }

    private ResponseEntity<?> handleDeleteVoucher(Long id, User user, boolean asAdmin) {
        Voucher v = voucherRepository.findById(id).orElse(null);
        if (v == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy mã giảm giá."));
        }
        if (!isOwnedBy(v, user, asAdmin)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Bạn không thể xóa voucher của gian hàng khác!"));
        }
        voucherRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa mã giảm giá."));
    }
}