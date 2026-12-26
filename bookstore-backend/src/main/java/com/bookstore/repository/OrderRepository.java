// OrderRepository.java
package com.bookstore.repository;

import com.bookstore.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Order> findAllByOrderByCreatedAtDesc();

    // Kiểm tra người bán còn đơn hàng nào chưa kết thúc không
    // Bắt cả oi.sellerId lẫn book.seller.id để không sót đơn cũ
    @Query("SELECT CASE WHEN COUNT(oi) > 0 THEN true ELSE false END " +
           "FROM OrderItem oi " +
           "JOIN oi.order o " +
           "LEFT JOIN oi.book b " +
           "LEFT JOIN b.seller s " +
           "WHERE (oi.sellerId = :sellerId OR s.id = :sellerId) " +
           "AND (o.orderStatus IS NULL OR UPPER(o.orderStatus) NOT IN ('COMPLETED', 'CANCELLED'))")
    boolean hasUnfinishedOrders(@Param("sellerId") Long sellerId);
}