package com.naregua.shared;

/** A broken business rule. The code is stable, so a client can react to it without reading the message. */
public class DomainException extends RuntimeException {

    public enum Kind { INVALID, UNAUTHENTICATED, NOT_FOUND, CONFLICT, TOO_MANY }

    private final Kind kind;
    private final String code;

    private DomainException(Kind kind, String code, String message) {
        super(message);
        this.kind = kind;
        this.code = code;
    }

    public static DomainException invalid(String code, String message) {
        return new DomainException(Kind.INVALID, code, message);
    }

    public static DomainException unauthenticated(String code, String message) {
        return new DomainException(Kind.UNAUTHENTICATED, code, message);
    }

    public static DomainException notFound(String code, String message) {
        return new DomainException(Kind.NOT_FOUND, code, message);
    }

    public static DomainException conflict(String code, String message) {
        return new DomainException(Kind.CONFLICT, code, message);
    }

    public static DomainException tooMany(String code, String message) {
        return new DomainException(Kind.TOO_MANY, code, message);
    }

    public Kind kind() {
        return kind;
    }

    public String code() {
        return code;
    }
}
