package com.naregua.booking.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/** 128 random bits that let a customer cancel without an account. */
record CancelCode(String value) {

    private static final SecureRandom RANDOM = new SecureRandom();

    static CancelCode generate() {
        byte[] bytes = new byte[16];
        RANDOM.nextBytes(bytes);
        return new CancelCode(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
    }

    static boolean matches(String value, String hash) {
        return value != null && MessageDigest.isEqual(
                new CancelCode(value).hash().getBytes(StandardCharsets.US_ASCII), hash.getBytes(StandardCharsets.US_ASCII));
    }

    String hash() {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @Override
    public String toString() {
        return "CancelCode[hidden]";
    }
}
