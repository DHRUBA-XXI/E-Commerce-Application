package com.DhrubaStudio.E_commercePlatform.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SignatureException;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtUtilitiesTest {

    private static final String VALID_SECRET = "0123456789abcdef0123456789abcdef";

    @Test
    void constructor_rejectsShortSecretOrNonPositiveExpiration() {
        assertThatThrownBy(() -> new JwtUtilities("too-short", 60_000))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 32 bytes");

        assertThatThrownBy(() -> new JwtUtilities(VALID_SECRET, 0))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("greater than 0");
    }

    @Test
    void generateAndExtractUsername_normalizesToLowercase() {
        JwtUtilities jwtUtilities = new JwtUtilities(VALID_SECRET, 60_000);

        String token = jwtUtilities.generateToken("  Dhruba@Example.COM ");

        assertThat(jwtUtilities.extractUsername(token)).isEqualTo("dhruba@example.com");
    }

    @Test
    void extractUsername_rejectsWrongSigningKey() {
        JwtUtilities issuer = new JwtUtilities(VALID_SECRET, 60_000);
        JwtUtilities verifier = new JwtUtilities("fedcba9876543210fedcba9876543210", 60_000);

        String token = issuer.generateToken("user@example.com");

        assertThatThrownBy(() -> verifier.extractUsername(token))
                .isInstanceOf(SignatureException.class);
    }

    @Test
    void extractUsername_rejectsExpiredToken() {
        JwtUtilities jwtUtilities = new JwtUtilities(VALID_SECRET, 60_000);
        String expiredToken = Jwts.builder()
                .subject("user@example.com")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(VALID_SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();

        assertThatThrownBy(() -> jwtUtilities.extractUsername(expiredToken))
                .isInstanceOf(ExpiredJwtException.class);
    }
}
