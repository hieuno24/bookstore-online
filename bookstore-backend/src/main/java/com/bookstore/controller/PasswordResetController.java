package com.bookstore.controller;

import com.bookstore.entity.User;
import com.bookstore.repository.UserRepository;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
public class PasswordResetController {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String fromEmail;

    private static class OtpEntry {
        final String otp;
        final long expiresAt;
        final Long userId;

        OtpEntry(String otp, long expiresAt, Long userId) {
            this.otp = otp;
            this.expiresAt = expiresAt;
            this.userId = userId;
        }
    }

    private final Map<String, OtpEntry> otpStorage = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public PasswordResetController(UserRepository userRepo,
                                   PasswordEncoder passwordEncoder,
                                   ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSenderProvider.getIfAvailable();
    }

    // Gửi mã OTP 6 số về Gmail
    @PostMapping("/forgot-password")
    public ResponseEntity<?> sendResetOtp(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        if (email.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập địa chỉ Gmail đã đăng ký!"));
        }

        Optional<User> userOpt = userRepo.findAll().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().trim().equalsIgnoreCase(email))
                .findFirst();

        if (userOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Không tìm thấy tài khoản nào sử dụng Gmail này!"));
        }

        User user = userOpt.get();
        String otp = String.format("%06d", random.nextInt(1_000_000));
        long expiresAt = System.currentTimeMillis() + 5 * 60 * 1000L; // Hiệu lực 5 phút
        otpStorage.put(email, new OtpEntry(otp, expiresAt, user.getId()));

        System.out.println(">>> [BOOKSTORE OTP] Gmail: " + email + " | User: " + user.getUsername() + " | Ma OTP: " + otp);

        String subject = "[BookStore] Mã xác minh đặt lại mật khẩu của bạn";
        String htmlContent = """
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
                  <h2 style="color: #4f46e5; margin-top: 0;">Yêu cầu đặt lại mật khẩu BookStore</h2>
                  <p>Xin chào <strong>%s</strong> (Tên đăng nhập: <strong>%s</strong>),</p>
                  <p>Hệ thống vừa nhận được yêu cầu khôi phục mật khẩu cho tài khoản của bạn. Vui lòng nhập mã xác minh dưới đây để tạo mật khẩu mới:</p>
                  <div style="background: #eef2ff; border: 1px dashed #4f46e5; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">
                    <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #312e81;">%s</span>
                  </div>
                  <p style="color: #64748b; font-size: 13px;">Mã xác minh có hiệu lực trong <strong>5 phút</strong>. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
                </div>
                """.formatted(
                user.getFullName() != null ? user.getFullName() : user.getUsername(),
                user.getUsername(),
                otp
        );

        // 1. Ưu tiên gửi qua Google Apps Script Webhook (HTTPS - không bị Render Free chặn cổng SMTP)
        String webhookUrl = System.getenv("MAIL_WEBHOOK_URL");
        if (webhookUrl != null && !webhookUrl.trim().isEmpty()) {
            try {
                String jsonPayload = String.format(
                        "{\"to\":\"%s\",\"subject\":\"%s\",\"body\":\"%s\",\"html\":\"%s\"}",
                        escapeJson(email),
                        escapeJson(subject),
                        escapeJson("Mã xác minh đặt lại mật khẩu BookStore của bạn là: " + otp),
                        escapeJson(htmlContent)
                );

                HttpClient client = HttpClient.newBuilder()
                        .followRedirects(HttpClient.Redirect.NORMAL)
                        .build();

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(webhookUrl.trim()))
                        .header("Content-Type", "application/json; charset=UTF-8")
                        .POST(HttpRequest.BodyPublishers.ofString(jsonPayload, StandardCharsets.UTF_8))
                        .build();

                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 400 || response.body().contains("\"error\"")) {
                    throw new RuntimeException("Phản hồi lỗi từ Gmail Webhook: " + response.body());
                }

                return ResponseEntity.ok(Map.of(
                        "message", "Đã gửi mã xác minh 6 số tới Gmail " + email + ". Vui lòng kiểm tra hộp thư!",
                        "username", user.getUsername()
                ));
            } catch (Exception e) {
                e.printStackTrace();
                return ResponseEntity.internalServerError().body(Map.of(
                        "message", "Lỗi gửi Gmail qua Webhook: " + e.getMessage()
                ));
            }
        }

        // 2. Dự phòng gửi qua SMTP khi chạy trên máy cục bộ (localhost)
        if (mailSender != null && fromEmail != null && !fromEmail.isBlank() && !fromEmail.contains("dien_gmail")) {
            try {
                MimeMessage message = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
                helper.setFrom(fromEmail, "BookStore Support");
                helper.setTo(email);
                helper.setSubject(subject);
                helper.setText(htmlContent, true);
                mailSender.send(message);

                return ResponseEntity.ok(Map.of(
                        "message", "Đã gửi mã xác minh 6 số tới Gmail " + email + ". Vui lòng kiểm tra hộp thư!",
                        "username", user.getUsername()
                ));
            } catch (Exception e) {
                e.printStackTrace();
                return ResponseEntity.internalServerError().body(Map.of(
                        "message", "Lỗi gửi Gmail: " + e.getMessage() + ". Hãy kiểm tra lại App Password trong application.properties!"
                ));
            }
        }

        return ResponseEntity.ok(Map.of(
                "message", "Mã OTP tạm thời đã được in trên màn hình Terminal Backend!",
                "username", user.getUsername()
        ));
    }

    // Xác minh OTP và lưu mật khẩu mới
    @PostMapping("/reset-password")
    public ResponseEntity<?> verifyOtpAndResetPassword(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String otp = body.getOrDefault("otp", "").trim();
        String newPassword = body.getOrDefault("newPassword", "").trim();

        if (email.isEmpty() || otp.isEmpty() || newPassword.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ Gmail, mã xác minh và mật khẩu mới!"));
        }
        if (newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mật khẩu mới phải có ít nhất 6 ký tự!"));
        }

        OtpEntry entry = otpStorage.get(email);
        if (entry == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Bạn chưa yêu cầu gửi mã xác minh hoặc mã đã được sử dụng!"));
        }
        if (System.currentTimeMillis() > entry.expiresAt) {
            otpStorage.remove(email);
            return ResponseEntity.badRequest().body(Map.of("message", "Mã xác minh đã hết hạn (quá 5 phút). Vui lòng bấm gửi lại mã mới!"));
        }
        if (!entry.otp.equals(otp)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã xác minh OTP không chính xác!"));
        }

        User user = userRepo.findById(entry.userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản!"));

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepo.save(user);
        otpStorage.remove(email);

        return ResponseEntity.ok(Map.of(
                "message", "Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.",
                "username", user.getUsername()
        ));
    }

    private static String escapeJson(String value) {
        if (value == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"':
                    sb.append("\\\"");
                    break;
                case '\\':
                    sb.append("\\\\");
                    break;
                case '\b':
                    sb.append("\\b");
                    break;
                case '\f':
                    sb.append("\\f");
                    break;
                case '\n':
                    sb.append("\\n");
                    break;
                case '\r':
                    sb.append("\\r");
                    break;
                case '\t':
                    sb.append("\\t");
                    break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.toString();
    }
}