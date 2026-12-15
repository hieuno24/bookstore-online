package com.bookstore.controller;

import com.bookstore.entity.Voucher;
import com.bookstore.repository.VoucherRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
public class VoucherController {

    private final VoucherRepository voucherRepository;

    public VoucherController(VoucherRepository voucherRepository) {
        this.voucherRepository = voucherRepository;
    }

    // Tự động khởi tạo 3 mã mặc định nếu bảng vouchers đang trống
    private void ensureDefaultVouchers() {
        if (voucherRepository.count() > 0) return;

        Voucher v1 = new Voucher();
        v1.setCode("SACHMOI30");
        v1.setType("percent");
        v1.setValue(new BigDecimal("30"));
        v1.setTitle("Giảm 30% đơn hàng sách mới");
        v1.setMinOrderAmount(BigDecimal.ZERO);
        v1.setActive(true);

        Voucher v2 = new Voucher();
        v2.setCode("FREESHIP");
        v2.setType("freeship");
        v2.setValue(new BigDecimal("100"));
        v2.setTitle("Miễn phí vận chuyển toàn quốc");
        v2.setMinOrderAmount(BigDecimal.ZERO);
        v2.setActive(true);

        Voucher v3 = new Voucher();
        v3.setCode("GIAM20K");
        v3.setType("fixed");
        v3.setValue(new BigDecimal("20000"));
        v3.setTitle("Giảm trực tiếp 20.000đ");
        v3.setMinOrderAmount(new BigDecimal("100000"));
        v3.setActive(true);

        voucherRepository.saveAll(List.of(v1, v2, v3));
    }

    // Khách hàng lấy danh sách mã đang hoạt động, còn hạn & còn lượt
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

    // Kiểm tra & áp dụng mã giảm giá tại trang Checkout
    @PostMapping("/api/vouchers/validate")
    public ResponseEntity<?> validateVoucher(@RequestBody Map<String, Object> body) {
        ensureDefaultVouchers();
        String code = body.get("code") != null ? body.get("code").toString().trim().toUpperCase() : "";
        BigDecimal subtotal = body.get("subtotal") != null
                ? new BigDecimal(body.get("subtotal").toString())
                : BigDecimal.ZERO;

        Voucher v = voucherRepository.findByCodeIgnoreCase(code).orElse(null);
        if (v == null || !Boolean.TRUE.equals(v.getActive())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá không tồn tại hoặc đã bị khóa!"));
        }

        if (v.getExpiresAt() != null && v.getExpiresAt().isBefore(LocalDate.now())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá đã hết hạn sử dụng!"));
        }

        if (v.getUsageLimit() != null && v.getUsedCount() != null && v.getUsedCount() >= v.getUsageLimit()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã giảm giá đã hết lượt sử dụng!"));
        }

        BigDecimal minOrder = v.getMinOrderAmount() != null ? v.getMinOrderAmount() : BigDecimal.ZERO;
        if (subtotal.compareTo(minOrder) < 0) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message",
                    "Mã " + v.getCode() + " chỉ áp dụng cho đơn từ " + minOrder.longValue() + "đ trở lên!"
            ));
        }

        return ResponseEntity.ok(v);
    }

    // Admin xem toàn bộ danh sách voucher
    @GetMapping("/api/admin/vouchers")
    public List<Voucher> getAllVouchers() {
        ensureDefaultVouchers();
        return voucherRepository.findAll();
    }

    // Admin tạo mới hoặc cập nhật voucher theo code
    @PostMapping("/api/admin/vouchers")
    public ResponseEntity<?> saveVoucher(@RequestBody Voucher req) {
        if (req.getCode() == null || req.getCode().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập mã voucher!"));
        }

        String cleanCode = req.getCode().trim().toUpperCase().replaceAll("\\s+", "");
        Voucher voucher = voucherRepository.findByCodeIgnoreCase(cleanCode).orElse(new Voucher());

        voucher.setCode(cleanCode);
        voucher.setType(req.getType() != null ? req.getType() : "percent");
        voucher.setValue("freeship".equals(voucher.getType())
                ? new BigDecimal("100")
                : (req.getValue() != null ? req.getValue() : BigDecimal.ZERO));
        voucher.setTitle(req.getTitle());
        voucher.setMinOrderAmount(req.getMinOrderAmount() != null ? req.getMinOrderAmount() : BigDecimal.ZERO);
        voucher.setUsageLimit(req.getUsageLimit());
        if (voucher.getUsedCount() == null) voucher.setUsedCount(0);
        voucher.setExpiresAt(req.getExpiresAt());
        voucher.setActive(req.getActive() != null ? req.getActive() : true);

        return ResponseEntity.ok(voucherRepository.save(voucher));
    }

    @PutMapping("/api/admin/vouchers/{id}/toggle")
    public ResponseEntity<?> toggleVoucher(@PathVariable Long id) {
        Voucher v = voucherRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy mã giảm giá."));
        v.setActive(!Boolean.TRUE.equals(v.getActive()));
        return ResponseEntity.ok(voucherRepository.save(v));
    }

    @DeleteMapping("/api/admin/vouchers/{id}")
    public ResponseEntity<?> deleteVoucher(@PathVariable Long id) {
        voucherRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa mã giảm giá."));
    }
}