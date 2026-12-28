package com.naregua.shared.web;

import com.naregua.shared.DomainException;
import jakarta.servlet.http.HttpServletRequest;

/** A field that the screens hide. Programs that fill in every field give themselves away. */
public final class Bots {

    private Bots() {
    }

    public static void refuse(String hiddenField, HttpServletRequest request) {
        if (hiddenField != null && !hiddenField.isBlank()) {
            Visitor.suspect(request);
            throw DomainException.invalid("REQUEST_REFUSED", "the request was refused");
        }
    }
}
