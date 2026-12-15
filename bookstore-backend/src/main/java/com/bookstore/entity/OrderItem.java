// File: OrderItem.java
package com.bookstore.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;

@Entity
@Table(name = "order_items")
@Data
public class OrderItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne @JoinColumn(name = "order_id")
    @JsonIgnore
    private Order order;

    @ManyToOne @JoinColumn(name = "book_id")
    private Book book;

    private Integer quantity;
    private BigDecimal unitPrice;

    @Column(name = "seller_id")
private Long sellerId;

@Column(name = "admin_commission", precision = 15, scale = 2)
private BigDecimal adminCommission = BigDecimal.ZERO; // 20% cho Admin

@Column(name = "seller_income", precision = 15, scale = 2)
private BigDecimal sellerIncome = BigDecimal.ZERO;    // 80% cho Người bán

// Bổ sung Getter và Setter cho 3 trường trên
}