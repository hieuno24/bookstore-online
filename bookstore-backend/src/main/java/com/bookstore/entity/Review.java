package com.bookstore.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "reviews")
@Data
public class Review {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne @JoinColumn(name = "book_id")
    private Book book;

    private Integer rating; // 1 - 5
    @Column(columnDefinition = "TEXT")
    private String comment;
    private LocalDateTime createdAt = LocalDateTime.now();
}