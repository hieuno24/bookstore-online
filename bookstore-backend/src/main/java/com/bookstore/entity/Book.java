package com.bookstore.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "books")
@Data
public class Book {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private String author;
    private String publisher;
    private Integer publishYear;
    private BigDecimal price;
    private BigDecimal discountPrice;
    private Integer stock = 0;

    @Column(columnDefinition = "TEXT")
    private String description;

    // Thêm mới: cờ ẩn mềm thay cho xóa cứng (mặc định đang bán = true)
    @Column(name = "is_active", nullable = false)
    private Boolean active = true;

    @ManyToOne
    @JoinColumn(name = "category_id")
    private Category category;

    @OneToMany(mappedBy = "book", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<BookImage> images = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "seller_id")
    private User seller;

    public User getSeller() { return seller; }
    public void setSeller(User seller) { this.seller = seller; }

    public String getShopDisplayName() {
        if (this.seller != null) {
            String username = this.seller.getUsername();
            String role = this.seller.getRole() != null ? this.seller.getRole() : "";

            // Admin và BookStore Official là cùng 1 gian hàng chính thức của sàn
            if ("ADMIN".equalsIgnoreCase(role)
                    || "ROLE_ADMIN".equalsIgnoreCase(role)
                    || "admin".equalsIgnoreCase(username)) {
                return "BookStore Official";
            }

            if (this.seller.getShopName() != null && !this.seller.getShopName().isBlank()) {
                return this.seller.getShopName();
            }
            return username;
        }
        return "BookStore Official";
    }
}