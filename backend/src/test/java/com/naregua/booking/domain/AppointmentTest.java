package com.naregua.booking.domain;

import com.naregua.shared.DomainException;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AppointmentTest {

    private static final Instant START = Instant.parse("2027-01-04T12:00:00Z");

    private final Appointment booked = new Appointment(UUID.randomUUID(), UUID.randomUUID(), "Cut", 5000,
            Appointment.Customer.typed("Ana", "(48) 90000-0000"),
            TimeSlot.startingAt(START, Duration.ofMinutes(45)), Appointment.Status.BOOKED, "hash");

    @Test
    void keepsOnlyTheDigitsOfThePhone() {
        assertThat(booked.customer().phone()).isEqualTo("48900000000");
    }

    @Test
    void customerCancelsOnlyBeforeTheStart() {
        assertThat(booked.cancel(START.minusSeconds(1)).status()).isEqualTo(Appointment.Status.CANCELED);
        rejects("ALREADY_STARTED", () -> booked.cancel(START));
    }

    @Test
    void shopCompletesOnlyAfterTheStart() {
        assertThat(booked.complete(START).status()).isEqualTo(Appointment.Status.COMPLETED);
        rejects("NOT_STARTED", () -> booked.complete(START.minusSeconds(1)));
    }

    @Test
    void aClosedAppointmentNeverChangesAgain() {
        var canceled = booked.cancelByShop();
        var completed = booked.complete(START);

        rejects("APPOINTMENT_CLOSED", () -> canceled.complete(START));
        rejects("APPOINTMENT_CLOSED", canceled::cancelByShop);
        rejects("APPOINTMENT_CLOSED", completed::cancelByShop);
    }

    private static void rejects(String code, ThrowingCallable action) {
        assertThatThrownBy(action)
                .isInstanceOfSatisfying(DomainException.class, ex -> assertThat(ex.code()).isEqualTo(code));
    }
}
