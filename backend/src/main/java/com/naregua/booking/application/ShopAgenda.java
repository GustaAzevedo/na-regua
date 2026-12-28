package com.naregua.booking.application;

import com.naregua.booking.domain.Appointment;
import com.naregua.booking.domain.AppointmentRepository;
import com.naregua.booking.domain.BookableShop;
import com.naregua.booking.domain.ShopCatalog;
import com.naregua.shared.DomainException;
import jakarta.transaction.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.UnaryOperator;

/** What an owner does with the appointments of their own shop. */
public class ShopAgenda {

    public record Day(LocalDate date, ZoneId zone, List<Appointment> appointments) {
    }

    private final ShopCatalog shops;
    private final AppointmentRepository appointments;
    private final Clock clock;

    public ShopAgenda(ShopCatalog shops, AppointmentRepository appointments, Clock clock) {
        this.shops = shops;
        this.appointments = appointments;
        this.clock = clock;
    }

    /** Without a date, shows today in the shop's time zone. */
    public Day day(UUID ownerId, LocalDate date) {
        BookableShop shop = shops.ownedBy(ownerId);
        LocalDate today = clock.instant().atZone(shop.zone()).toLocalDate();
        LocalDate chosen = date == null ? today : date;
        if (Math.abs(chosen.getYear() - today.getYear()) > 10) {
            throw DomainException.invalid("DATE_OUT_OF_RANGE", "the agenda shows up to 10 years around today");
        }
        return new Day(chosen, shop.zone(), appointments.findByShop(shop.id(), shop.day(chosen)));
    }

    @Transactional
    public void complete(UUID ownerId, UUID appointmentId) {
        change(ownerId, appointmentId, appointment -> appointment.complete(clock.instant()));
    }

    @Transactional
    public void cancel(UUID ownerId, UUID appointmentId) {
        change(ownerId, appointmentId, Appointment::cancelByShop);
    }

    private void change(UUID ownerId, UUID appointmentId, UnaryOperator<Appointment> change) {
        UUID shopId = shops.ownedBy(ownerId).id();
        // Someone else's appointment looks the same as one that doesn't exist.
        Appointment appointment = appointments.findForUpdate(appointmentId)
                .filter(found -> found.shopId().equals(shopId))
                .orElseThrow(() -> DomainException.notFound("APPOINTMENT_NOT_FOUND", "appointment not found"));
        appointments.updateStatus(change.apply(appointment));
    }
}
