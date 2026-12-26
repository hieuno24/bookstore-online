package com.bookstore.repository;

import com.bookstore.entity.Voucher;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {
    Optional<Voucher> findByCodeIgnoreCase(String code);
    List<Voucher> findByActiveTrue();
    List<Voucher> findByOwnerId(Long ownerId);
}