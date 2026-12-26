package com.bookstore.controller;

import com.bookstore.entity.Book;
import com.bookstore.entity.Category;
import com.bookstore.entity.PaymentMethod;
import com.bookstore.entity.ShippingMethod;
import com.bookstore.repository.BookRepository;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.repository.PaymentMethodRepository;
import com.bookstore.repository.ShippingMethodRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final BookRepository bookRepo;
    private final CategoryRepository catRepo;
    private final ShippingMethodRepository shipRepo;
    private final PaymentMethodRepository payRepo;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent}")
    private String geminiApiUrl;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public ChatController(BookRepository bookRepo,
                          CategoryRepository catRepo,
                          ShippingMethodRepository shipRepo,
                          PaymentMethodRepository payRepo) {
        this.bookRepo = bookRepo;
        this.catRepo = catRepo;
        this.shipRepo = shipRepo;
        this.payRepo = payRepo;
    }

    public static class BookCard {
        public Long id;
        public String title;
        public String author;
        public BigDecimal price;
        public Integer stock;
        public String category;
        public String imageUrl;

        public BookCard(Book b) {
            this.id = b.getId();
            this.title = b.getTitle();
            this.author = b.getAuthor();
            this.price = b.getPrice();
            this.stock = b.getStock();
            this.category = (b.getCategory() != null) ? b.getCategory().getName() : "Khác";
            this.imageUrl = (b.getImages() != null && !b.getImages().isEmpty())
                    ? b.getImages().get(0).getImageUrl()
                    : null;
        }
    }

    @PostMapping
    @Transactional(readOnly = true)
    public ResponseEntity<?> chat(@RequestBody Map<String, String> req) {
        String userMessage = (req.get("message") != null) ? req.get("message").trim() : "";
        if (userMessage.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "reply", "Bạn hãy nhập câu hỏi hoặc tên cuốn sách cần tìm nhé!",
                    "books", List.of()
            ));
        }

        // Chỉ lấy sách đang bán (is_active = true) để AI không tư vấn sách của shop đã đóng
        List<Book> allBooks = bookRepo.findByActiveTrue();
        List<Category> allCategories = catRepo.findAll();
        List<ShippingMethod> allShipping = shipRepo.findAll();
        List<PaymentMethod> allPayments = payRepo.findAll();

        if (geminiApiKey == null || geminiApiKey.isBlank() || geminiApiKey.contains("YOUR_GEMINI_API_KEY")) {
            return ResponseEntity.ok(fallbackLocalSearch(userMessage, allBooks));
        }

        try {
            String storeContext = buildDatabaseContext(allBooks, allCategories, allShipping, allPayments);
            Map<String, Object> aiResult = callGeminiAI(userMessage, storeContext, allBooks);
            return ResponseEntity.ok(aiResult);
        } catch (Exception e) {
            // Vẫn ghi log chi tiết trên server/Render Logs để dễ kiểm tra khi cần
            System.err.println("[ChatController] Lỗi gọi Gemini AI: " + e.getMessage());
            e.printStackTrace();

            Map<String, Object> fallback = fallbackLocalSearch(userMessage, allBooks);
            @SuppressWarnings("unchecked")
            List<BookCard> books = (List<BookCard>) fallback.get("books");
            if (books == null || books.isEmpty()) {
                fallback.put("reply", "Hiện trợ lý AI đang hơi bận một chút, bạn thử gửi lại câu hỏi sau vài giây hoặc nhập tên sách/thể loại cần tìm nhé!");
            }
            return ResponseEntity.ok(fallback);
        }
    }

    private String buildDatabaseContext(List<Book> books,
                                        List<Category> categories,
                                        List<ShippingMethod> shippings,
                                        List<PaymentMethod> payments) {
        NumberFormat vnd = NumberFormat.getInstance(Locale.forLanguageTag("vi-VN"));
        StringBuilder sb = new StringBuilder();

        sb.append("=== THÔNG TIN CỬA HÀNG BOOKSTORE ONLINE ===\n");
        sb.append("- Chính sách giao hàng: Miễn phí vận chuyển (Freeship) cho đơn từ 250.000đ. Đổi trả miễn phí trong 7 ngày nếu sách lỗi.\n");
        sb.append("- Mã giảm giá hiện có: SACHMOI30 (giảm 30% sách mới), GIAM20K (giảm 20.000đ đơn từ 150.000đ), FREESHIP (miễn phí vận chuyển).\n");

        sb.append("\n=== DANH SÁCH THỂ LOẠI SÁCH ===\n");
        for (Category c : categories) {
            sb.append("- ").append(c.getName()).append("\n");
        }

        sb.append("\n=== PHƯƠNG THỨC VẬN CHUYỂN ===\n");
        for (ShippingMethod s : shippings) {
            sb.append("- ").append(s.getName()).append("\n");
        }

        sb.append("\n=== PHƯƠNG THỨC THANH TOÁN ===\n");
        for (PaymentMethod p : payments) {
            sb.append("- ").append(p.getName()).append("\n");
        }

        sb.append("\n=== DANH SÁCH TOÀN BỘ SÁCH TRONG KHO (MYSQL) ===\n");
        for (Book b : books) {
            String catName = (b.getCategory() != null) ? b.getCategory().getName() : "Chưa phân loại";
            String desc = (b.getDescription() != null && !b.getDescription().isBlank())
                    ? b.getDescription().replaceAll("\\s+", " ")
                    : "Sách bản quyền chính hãng";
            if (desc.length() > 160) {
                desc = desc.substring(0, 160) + "...";
            }

            sb.append(String.format(
                    "[ID: %d] Tên: \"%s\" | Tác giả: %s | Thể loại: %s | Giá: %s đ | Tồn kho: %d cuốn | Mô tả: %s\n",
                    b.getId(),
                    b.getTitle(),
                    b.getAuthor(),
                    catName,
                    vnd.format(b.getPrice()),
                    b.getStock(),
                    desc
            ));
        }
        return sb.toString();
    }

    private HttpRequest buildGeminiRequest(String baseUrl, String cleanKey, String requestJson, boolean useQueryKey) {
        String targetUrl = useQueryKey
                ? baseUrl + (baseUrl.contains("?") ? "&" : "?") + "key=" + URLEncoder.encode(cleanKey, StandardCharsets.UTF_8)
                : baseUrl;

        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(targetUrl))
                .timeout(Duration.ofSeconds(25))
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(requestJson, StandardCharsets.UTF_8));

        if (!useQueryKey) {
            builder.header("x-goog-api-key", cleanKey);
        }
        return builder.build();
    }

    private Map<String, Object> callGeminiAI(String userMessage, String storeContext, List<Book> allBooks) throws Exception {
        String systemPrompt =
                "Bạn là trợ lý ảo thông minh và thân thiện của nhà sách trực tuyến BookStore Online.\n" +
                "Dưới đây là toàn bộ dữ liệu thời gian thực từ cơ sở dữ liệu MySQL của cửa hàng:\n\n" +
                storeContext + "\n" +
                "QUY TẮC TRẢ LỜI:\n" +
                "1. Nếu khách hỏi về sách, giá cả, tồn kho, tác giả, thể loại, mã giảm giá hoặc thanh toán/vận chuyển: Hãy dựa CHÍNH XÁC vào dữ liệu cửa hàng ở trên để tư vấn.\n" +
                "2. Nếu khách hỏi chuyện ngoài lề (ví dụ: thời tiết, chào hỏi, kiến thức chung): Hãy trả lời tự nhiên, lịch sự như một trợ lý AI thực thụ, và tuyệt đối KHÔNG gắn nhầm sách nếu không liên quan.\n" +
                "3. Bắt buộc trả về đúng định dạng JSON thuần túy theo mẫu:\n" +
                "{\"reply\": \"Nội dung trả lời tiếng Việt tự nhiên, ngắn gọn, dễ đọc\", \"recommendedBookIds\": [danh sách số ID của các cuốn sách phù hợp nhất từ kho, tối đa 4 cuốn; để mảng rỗng [] nếu câu hỏi không liên quan đến tìm sách]}";

        String requestJson = "{"
                + "\"systemInstruction\":{\"parts\":[{\"text\":\"" + escapeJson(systemPrompt) + "\"}]},"
                + "\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"" + escapeJson(userMessage) + "\"}]}],"
                + "\"generationConfig\":{\"temperature\":0.4,\"responseMimeType\":\"application/json\"}"
                + "}";

        String cleanKey = geminiApiKey.trim();
        String baseUrl = geminiApiUrl.trim();

        HttpResponse<String> response = null;
        boolean useQueryKey = false;
        int maxAttempts = 3;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            HttpRequest request = buildGeminiRequest(baseUrl, cleanKey, requestJson, useQueryKey);
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            int code = response.statusCode();

            // Nếu bị từ chối xác thực khi gửi qua header, thử ngay lại bằng tham số ?key= trên URL
            if (!useQueryKey && (code == 400 || code == 401 || code == 403)) {
                useQueryKey = true;
                request = buildGeminiRequest(baseUrl, cleanKey, requestJson, true);
                response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                code = response.statusCode();
            }

            // Nếu máy chủ Google quá tải tạm thời thì chờ ngắn và tự thử lại
            if ((code == 429 || code == 500 || code == 502 || code == 503 || code == 504) && attempt < maxAttempts) {
                System.err.println("[ChatController] Gemini trả HTTP " + code + ", thử lại lần " + (attempt + 1) + "/" + maxAttempts);
                try {
                    Thread.sleep(attempt * 1200L);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
                continue;
            }
            break;
        }

        if (response == null || response.statusCode() >= 400) {
            int status = (response != null) ? response.statusCode() : 0;
            String apiErr = (response != null) ? extractJsonStringValue(response.body(), "message") : null;
            if (apiErr == null || apiErr.isBlank()) {
                apiErr = "HTTP " + status;
            }
            throw new RuntimeException("HTTP " + status + " - " + apiErr);
        }

        String rawAiText = extractJsonStringValue(response.body(), "text");
        if (rawAiText == null || rawAiText.isBlank()) {
            throw new RuntimeException("Phản hồi rỗng từ Gemini");
        }

        String reply = extractJsonStringValue(rawAiText, "reply");
        if (reply == null || reply.isBlank()) {
            reply = rawAiText;
        }

        List<Long> recommendedIds = extractRecommendedIds(rawAiText);
        Map<Long, Book> bookMap = new HashMap<>();
        for (Book b : allBooks) {
            bookMap.put(b.getId(), b);
        }

        List<BookCard> cards = new ArrayList<>();
        for (Long id : recommendedIds) {
            Book b = bookMap.get(id);
            if (b != null) {
                cards.add(new BookCard(b));
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reply", reply);
        result.put("books", cards);
        return result;
    }

    private Map<String, Object> fallbackLocalSearch(String query, List<Book> allBooks) {
        String q = query.toLowerCase();
        List<BookCard> matched = new ArrayList<>();
        for (Book b : allBooks) {
            boolean matchTitle = b.getTitle() != null && b.getTitle().toLowerCase().contains(q);
            boolean matchAuthor = b.getAuthor() != null && b.getAuthor().toLowerCase().contains(q);
            boolean matchCat = b.getCategory() != null && b.getCategory().getName().toLowerCase().contains(q);
            if (matchTitle || matchAuthor || matchCat) {
                matched.add(new BookCard(b));
                if (matched.size() >= 4) {
                    break;
                }
            }
        }

        String reply = matched.isEmpty()
                ? "Chào bạn! Mình là trợ lý BookStore. Bạn muốn tìm sách theo chủ đề hay mức giá nào để mình gợi ý nhé?"
                : "Mình tìm thấy " + matched.size() + " cuốn sách phù hợp với yêu cầu của bạn:";

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("reply", reply);
        res.put("books", matched);
        return res;
    }

    private String escapeJson(String text) {
        if (text == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"':
                    sb.append("\\\"");
                    break;
                case '\\':
                    sb.append("\\\\");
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
                    break;
            }
        }
        return sb.toString();
    }

    private String extractJsonStringValue(String json, String key) {
        String searchKey = "\"" + key + "\"";
        int keyIdx = json.indexOf(searchKey);
        if (keyIdx == -1) return null;

        int colonIdx = json.indexOf(':', keyIdx + searchKey.length());
        if (colonIdx == -1) return null;

        int startQuote = json.indexOf('"', colonIdx + 1);
        if (startQuote == -1) return null;

        StringBuilder sb = new StringBuilder();
        for (int i = startQuote + 1; i < json.length(); i++) {
            char c = json.charAt(i);
            if (c == '"') {
                return sb.toString();
            }
            if (c == '\\' && i + 1 < json.length()) {
                char next = json.charAt(++i);
                switch (next) {
                    case '"':
                        sb.append('"');
                        break;
                    case '\\':
                        sb.append('\\');
                        break;
                    case '/':
                        sb.append('/');
                        break;
                    case 'n':
                        sb.append('\n');
                        break;
                    case 'r':
                        sb.append('\r');
                        break;
                    case 't':
                        sb.append('\t');
                        break;
                    case 'b':
                        sb.append('\b');
                        break;
                    case 'f':
                        sb.append('\f');
                        break;
                    case 'u':
                        if (i + 4 < json.length()) {
                            String hex = json.substring(i + 1, i + 5);
                            sb.append((char) Integer.parseInt(hex, 16));
                            i += 4;
                        }
                        break;
                    default:
                        sb.append(next);
                        break;
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private List<Long> extractRecommendedIds(String json) {
        Set<Long> ids = new LinkedHashSet<>();
        Matcher arrayMatcher = Pattern.compile("\"recommendedBookIds\"\\s*:\\s*\\[(.*?)]", Pattern.DOTALL).matcher(json);
        if (arrayMatcher.find()) {
            Matcher numMatcher = Pattern.compile("\\d+").matcher(arrayMatcher.group(1));
            while (numMatcher.find()) {
                ids.add(Long.parseLong(numMatcher.group()));
            }
        }
        return new ArrayList<>(ids);
    }
}