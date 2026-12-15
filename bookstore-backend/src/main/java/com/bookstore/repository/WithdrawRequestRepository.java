package com.bookstore.repository;

import com.bookstore.entity.WithdrawRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WithdrawRequestRepository extends JpaRepository<WithdrawRequest, Long> {
    List<WithdrawRequest> findBySellerIdOrderByCreatedAtDesc(Long sellerId);
    List<WithdrawRequest> findAllByOrderByCreatedAtDesc();
}