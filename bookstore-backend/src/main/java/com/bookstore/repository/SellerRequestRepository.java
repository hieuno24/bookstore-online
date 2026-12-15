package com.bookstore.repository;

import com.bookstore.entity.SellerRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SellerRequestRepository extends JpaRepository<SellerRequest, Long> {
    List<SellerRequest> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<SellerRequest> findAllByOrderByCreatedAtDesc();
    boolean existsByUserIdAndStatus(Long userId, String status);
}