package com.naregua.booking.domain;

import com.naregua.shared.DomainException;
import com.naregua.shared.Text;

import java.time.Instant;
import java.util.UUID;

/**
 * A booked time. It keeps the service name and price of the booking moment,
 * so a later price change doesn't rewrite history.
 */
public record Appointment(UUID id, UUID shopId, String serviceName, int priceCents, Customer customer,
                          TimeSlot slot, Status status, String cancelCodeHash) {

    public enum Status { BOOKED, COMPLETED, CANCELED }

    public record Customer(String name, String phone) {

        /** Checks what someone typed. Stored customers skip it, so a stricter rule never hides an old booking. */
        public static Customer typed(String name, String phone) {
            return new Customer(Text.required(name, "customer name", 80), Text.phone(phone));
        }
    }

    public static Appointment book(BookableShop shop, BookableShop.Service service, Customer customer,
                                   TimeSlot slot, String cancelCodeHash) {
        return new Appointment(UUID.randomUUID(), shop.id(), service.name(), service.priceCents(), customer,
                slot, Status.BOOKED, cancelCodeHash);
    }

    public Appointment cancel(Instant now) {
        requireBooked();
        if (!slot.start().isAfter(now)) {
            throw DomainException.conflict("ALREADY_STARTED", "an appointment can be canceled only before it starts");
        }
        return withStatus(Status.CANCELED);
    }

    /** Frees the rest of the time when the customer didn't show up, so the owner can cancel after the start. */
    public Appointment cancelByShop() {
        requireBooked();
        return withStatus(Status.CANCELED);
    }

    public Appointment complete(Instant now) {
        requireBooked();
        if (slot.start().isAfter(now)) {
            throw DomainException.conflict("NOT_STARTED", "an appointment can be completed only after it starts");
        }
        return withStatus(Status.COMPLETED);
    }

    /** The customer keeps the same booking and the same link to cancel. */
    public Appointment moveTo(TimeSlot other) {
        requireBooked();
        return new Appointment(id, shopId, serviceName, priceCents, customer, other, status, cancelCodeHash);
    }

    private void requireBooked() {
        if (status != Status.BOOKED) {
            throw DomainException.conflict("APPOINTMENT_CLOSED", "this appointment is already completed or canceled");
        }
    }

    private Appointment withStatus(Status changed) {
        return new Appointment(id, shopId, serviceName, priceCents, customer, slot, changed, cancelCodeHash);
    }
}
