package com.taskmanager.security;

import com.taskmanager.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Date;

@Service
public class JwtService {

    private static final String CLAIM_TYPE = "type";
    private static final String CLAIM_USER_ID = "uid";
    private final AppProperties appProperties;
    private final SecretKey signingKey;

    public JwtService(AppProperties appProperties) {
        this.appProperties = appProperties;
        this.signingKey = deriveSigningKey(appProperties.getJwt().getSecret());
    }

    public String generateAccessToken(Long userId, String email) {
        return buildToken(userId, email, "access", appProperties.getJwt().getAccessExpirationMs());
    }

    public String generateRefreshToken(Long userId, String email) {
        return buildToken(userId, email, "refresh", appProperties.getJwt().getRefreshExpirationMs());
    }

    public String extractEmail(String token) {
        return parseClaims(token).getSubject();
    }

    public boolean isAccessTokenValid(String token) {
        return isTokenValidOfType(token, "access");
    }

    public boolean isRefreshTokenValid(String token) {
        return isTokenValidOfType(token, "refresh");
    }

    private boolean isTokenValidOfType(String token, String expectedType) {
        try {
            Claims claims = parseClaims(token);
            String type = claims.get(CLAIM_TYPE, String.class);
            Date expiration = claims.getExpiration();
            return expectedType.equals(type) && expiration != null && expiration.after(new Date());
        } catch (Exception ex) {
            return false;
        }
    }

    private String buildToken(Long userId, String email, String type, long ttlMs) {
        Date now = new Date();
        Date expiresAt = new Date(now.getTime() + ttlMs);
        return Jwts.builder()
                .subject(email)
                .claim(CLAIM_USER_ID, userId)
                .claim(CLAIM_TYPE, type)
                .issuedAt(now)
                .expiration(expiresAt)
                .signWith(signingKey)
                .compact();
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey deriveSigningKey(String rawSecret) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] keyBytes = digest.digest(rawSecret.getBytes(StandardCharsets.UTF_8));
            return Keys.hmacShaKeyFor(keyBytes);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
