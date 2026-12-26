package com.bookstore.entity;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "users")
@Data
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String username;

    @Column(unique = true, nullable = false)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    private String fullName;
    private String phone;
    private String address;
    private String role = "ROLE_USER"; // ROLE_USER hoặc ROLE_ADMIN

    @Column(name = "shop_name")
private String shopName;

@Column(name = "deposit_amount", precision = 15, scale = 2)
private BigDecimal depositAmount = BigDecimal.ZERO;

@Column(name = "wallet_balance", precision = 15, scale = 2)
private BigDecimal walletBalance = BigDecimal.ZERO;

// Bổ sung Getter và Setter cho 3 trường trên (chuột phải -> Source Action -> Generate Getters and Setters)

//avata

@Column(name = "avatar_url", length = 500)
private String avatarUrl;

public String getAvatarUrl() { return avatarUrl; }
public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
}

