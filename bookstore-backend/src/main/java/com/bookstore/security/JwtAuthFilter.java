package com.bookstore.security;

import com.bookstore.entity.User;
import com.bookstore.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtUtils jwtUtils;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            if (!token.isEmpty() && !"undefined".equals(token) && !"null".equals(token)) {
                try {
                    String username = jwtUtils.extractUsername(token);
                    User user = userRepository.findByUsername(username).orElse(null);
                    if (user != null) {
                        String role = user.getRole();
                        if (role == null || role.isBlank()) {
                            role = "admin".equalsIgnoreCase(user.getUsername()) ? "ROLE_ADMIN" : "ROLE_USER";
                        } else if (!role.startsWith("ROLE_")) {
                            role = "ROLE_" + role;
                        }
                        var auth = new UsernamePasswordAuthenticationToken(
                                user, null, List.of(new SimpleGrantedAuthority(role)));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                } catch (Exception e) {
                    System.err.println("JWT Auth Error: " + e.getMessage());
                }
            }
        }
        chain.doFilter(req, res);
    }
}