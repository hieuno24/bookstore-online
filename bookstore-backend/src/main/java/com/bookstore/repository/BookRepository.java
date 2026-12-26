// BookRepository.java
package com.bookstore.repository;

import com.bookstore.entity.Book;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BookRepository extends JpaRepository<Book, Long> {

    // Giữ lại tạm 2 hàm cũ để không lỗi biên dịch khi chưa sửa BookController / ChatController
    List<Book> findByCategoryId(Long categoryId);
    List<Book> findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCase(String title, String author);

    // 1. Lấy sách đang bán cho trang chủ / danh mục / Chatbot AI
    List<Book> findByActiveTrue();
    List<Book> findByCategoryIdAndActiveTrue(Long categoryId);

    // 2. Tìm kiếm sách đang bán theo tên hoặc tác giả (dùng ngoặc tránh sai thứ tự ưu tiên OR/AND)
    @Query("SELECT b FROM Book b WHERE b.active = true AND " +
           "(LOWER(b.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(b.author) LIKE LOWER(CONCAT('%', :keyword, '%')))")
    List<Book> searchActiveBooks(@Param("keyword") String keyword);

    // 3. Ẩn mềm toàn bộ sách của seller khi hủy đăng ký bán
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Book b SET b.active = false WHERE b.seller.id = :sellerId")
    int hideAllBySellerId(@Param("sellerId") Long sellerId);
}