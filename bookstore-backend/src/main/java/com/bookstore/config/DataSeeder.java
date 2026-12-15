// File: DataSeeder.java (Tự động tạo Admin + Thể loại + Giao hàng + Thanh toán khi khởi động)
package com.bookstore.config;

import com.bookstore.entity.*;
import com.bookstore.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {
    private final UserRepository userRepo;
    private final CategoryRepository catRepo;
    private final ShippingMethodRepository shipRepo;
    private final PaymentMethodRepository payRepo;
    private final PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        if (!userRepo.existsByUsername("admin")) {
            User admin = new User();
            admin.setUsername("admin");
            admin.setEmail("admin@bookstore.vn");
            admin.setPassword(encoder.encode("123456"));
            admin.setFullName("Quản trị viên");
            admin.setRole("ROLE_ADMIN");
            userRepo.save(admin);
        }
        if (catRepo.count() == 0) {
            Category c1 = new Category(); c1.setName("Toán học"); catRepo.save(c1);
            Category c2 = new Category(); c2.setName("Truyện tranh"); catRepo.save(c2);
            Category c3 = new Category(); c3.setName("Văn học"); catRepo.save(c3);
            Category c4 = new Category(); c4.setName("Tiếng Anh - Ngoại ngữ"); catRepo.save(c4);
        }      
        if (shipRepo.count() == 0) {
            ShippingMethod s1 = new ShippingMethod(); s1.setName("Giao hàng tiêu chuẩn"); s1.setFee(new BigDecimal("20000")); s1.setEstimatedDays("3 - 5 ngày"); shipRepo.save(s1);
            ShippingMethod s2 = new ShippingMethod(); s2.setName("Giao hỏa tốc nội thành"); s2.setFee(new BigDecimal("45000")); s2.setEstimatedDays("Trong ngày"); shipRepo.save(s2);
        }
        if (payRepo.count() == 0) {
            PaymentMethod p1 = new PaymentMethod(); p1.setCode("COD"); p1.setName("Thanh toán khi nhận hàng (COD)"); payRepo.save(p1);
            PaymentMethod p2 = new PaymentMethod(); p2.setCode("BANK"); p2.setName("Chuyển khoản ngân hàng / VietQR"); payRepo.save(p2);
        }
    }
}