// PaymentMethodRepository.java
package com.bookstore.repository;
import com.bookstore.entity.PaymentMethod;
import org.springframework.data.jpa.repository.JpaRepository;
public interface PaymentMethodRepository extends JpaRepository<PaymentMethod, Long> {}