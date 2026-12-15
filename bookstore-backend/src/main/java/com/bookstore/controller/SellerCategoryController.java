package com.bookstore.controller;

import com.bookstore.entity.Category;
import com.bookstore.repository.CategoryRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/seller/categories")
public class SellerCategoryController {

    private final CategoryRepository categoryRepo;

    public SellerCategoryController(CategoryRepository categoryRepo) {
        this.categoryRepo = categoryRepo;
    }

    @PostMapping
    public ResponseEntity<?> createCategory(@RequestBody Map<String, String> body) {
        String name = body.getOrDefault("name", "").trim();
        if (name.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập tên thể loại!"));
        }

        Optional<Category> existing = categoryRepo.findAll().stream()
                .filter(c -> c.getName() != null && c.getName().trim().equalsIgnoreCase(name))
                .findFirst();

        if (existing.isPresent()) {
            return ResponseEntity.ok(existing.get());
        }

        Category category = new Category();
        category.setName(name);
        Category saved = categoryRepo.save(category);
        return ResponseEntity.ok(saved);
    }
}