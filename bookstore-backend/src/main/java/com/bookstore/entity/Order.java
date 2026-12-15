// File: Order.java
package com.bookstore.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Data
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String orderCode;
    @ManyToOne @JoinColumn(name = "user_id")
    private User user;

    private String receiverName;
    private String receiverPhone;
    private String shippingAddress;

    @ManyToOne @JoinColumn(name = "shipping_method_id")
    private ShippingMethod shippingMethod;
    private BigDecimal shippingFee;

    @ManyToOne @JoinColumn(name = "payment_method_id")
    private PaymentMethod paymentMethod;

    private String paymentStatus = "UNPAID";
    private String orderStatus = "PENDING";
    private BigDecimal totalAmount;
    private String note;
    private LocalDateTime createdAt = LocalDateTime.now();

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL)
    private List<OrderItem> items = new ArrayList<>();
}