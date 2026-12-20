package com.DhrubaStudio.E_commercePlatform.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Component
public class JwtUtilities {

    private final SecretKey signingKey;
    private final JwtParser jwtParser;
    private final long expirationMs;

    // Raw UTF-8 bytes of secretKey are used directly (must be at least 32 bytes for HS256+).
    public JwtUtilities(@Value("${security.jwt.secret-key}") String secretKey,
                        @Value("${security.jwt.expiration-ms:28800000}") long expirationMs) {
        if (secretKey == null || secretKey.isBlank()) {
            throw new IllegalStateException("security.jwt.secret-key must not be blank.");
        }
        byte[] keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("security.jwt.secret-key must be at least 32 bytes long.");
        }
        if (expirationMs <= 0) {
            throw new IllegalStateException("security.jwt.expiration-ms must be greater than 0.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.jwtParser = Jwts.parser().verifyWith(this.signingKey).build();
        this.expirationMs = expirationMs;
    }

    private Claims extractClaims(String token) {
        if (token == null || token.isBlank()) {
            throw new MalformedJwtException("JWT token is empty.");
        }
        return jwtParser.parseSignedClaims(token).getPayload();
    }

    public String extractUsername(String token) {
        return extractClaims(token).getSubject();
    }

    private String createToken(Map<String, Object> claims, String subject) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .claims(claims)
                .subject(subject)
                .header().empty().add("typ", "JWT").and()
                .issuedAt(new Date(now))
                .expiration(new Date(now + expirationMs))
                .signWith(signingKey)
                .compact();
    }

    public String generateToken(String username) {
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("Username cannot be blank.");
        }
        return createToken(new HashMap<>(), username.trim().toLowerCase(Locale.ROOT));
    }

    public long getExpirationMs() {
        return expirationMs;
    }
}
