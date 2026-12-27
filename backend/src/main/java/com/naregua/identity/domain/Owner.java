package com.naregua.identity.domain;

import com.naregua.shared.DomainException;
import com.naregua.shared.Text;

import java.util.Locale;
import java.util.UUID;

public record Owner(UUID id, String email, String passwordHash) {

    public static String normalizeEmail(String value) {
        String email = Text.required(value, "email", 254).toLowerCase(Locale.ROOT);
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw DomainException.invalid("INVALID_EMAIL", "email is not valid");
        }
        return email;
    }
}
