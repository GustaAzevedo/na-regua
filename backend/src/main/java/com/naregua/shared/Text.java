package com.naregua.shared;

public final class Text {

    private Text() {
    }

    /** Trims the value and rejects it when blank or too long. */
    public static String required(String value, String field, int maxLength) {
        String text = value == null ? "" : value.strip();
        if (text.isEmpty()) {
            throw DomainException.invalid("REQUIRED_FIELD", field + " is required");
        }
        if (text.length() > maxLength) {
            throw DomainException.invalid("FIELD_TOO_LONG", field + " accepts up to " + maxLength + " characters");
        }
        // PostgreSQL refuses the null character, and the others only serve to disguise text.
        if (text.chars().anyMatch(Character::isISOControl)) {
            throw DomainException.invalid("INVALID_TEXT", field + " has a character that can't be used");
        }
        return text;
    }

    public static String phone(String value) {
        String digits = value == null ? "" : value.replaceAll("[\\s().+-]", "");
        if (!digits.matches("\\d{10,15}")) {
            throw DomainException.invalid("INVALID_PHONE", "phone needs the area code and up to 15 digits");
        }
        return digits;
    }
}
