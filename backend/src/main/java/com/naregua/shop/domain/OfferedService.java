package com.naregua.shop.domain;

import com.naregua.shared.DomainException;
import com.naregua.shared.Text;

import java.util.UUID;

/** Something the shop sells, such as a haircut. The price is in cents. */
public record OfferedService(UUID id, String name, int durationMinutes, int priceCents) {

    public OfferedService {
        name = Text.required(name, "service name", 80);
        if (durationMinutes < 15 || durationMinutes > 240 || durationMinutes % 15 != 0) {
            throw DomainException.invalid("INVALID_DURATION", "duration must be a multiple of 15, from 15 to 240 minutes");
        }
        if (priceCents < 0 || priceCents > 10_000_000) {
            throw DomainException.invalid("INVALID_PRICE", "price is out of range");
        }
    }
}
