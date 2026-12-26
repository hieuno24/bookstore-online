package com.bookstore.repository;

import com.bookstore.entity.WithdrawRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WithdrawRequestRepository extends JpaRepository<WithdrawRequest, Long> {
    List<WithdrawRequest> findBySellerIdOrderByCreatedAtDesc(Long sellerId);
    List<WithdrawRequest> findAllByOrderByCreatedAtDesc();

    // Kiểm tra seller còn yêu cầu rút tiền hoặc hoàn cọc nào đang chờ duyệt (PENDING) không
    boolean existsBySellerIdAndStatus(Long sellerId, String status);
}