// ShippingMethodRepository.java
package com.bookstore.repository;
import com.bookstore.entity.ShippingMethod;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ShippingMethodRepository extends JpaRepository<ShippingMethod, Long> {}