package com.naregua.booking.application;

import com.naregua.booking.domain.Appointment;
import com.naregua.booking.domain.AppointmentRepository;
import com.naregua.booking.domain.BookableShop;
import com.naregua.booking.domain.ShopCatalog;
import com.naregua.booking.domain.TimeSlot;
import com.naregua.shared.DomainException;
import jakarta.transaction.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.UnaryOperator;

/** What an owner does with the appointments of their own shop. */
public class ShopAgenda {

    /** Enough for a month drawn in whole weeks. */
    static final int MAX_DAYS = 42;

    public record Days(LocalDate date, ZoneId zone, List<Appointment> appointments) {
    }

    private final ShopCatalog shops;
    private final AppointmentRepository appointments;
    private final Clock clock;

    public ShopAgenda(ShopCatalog shops, AppointmentRepository appointments, Clock clock) {
        this.shops = shops;
        this.appointments = appointments;
        this.clock = clock;
    }

    /** Without a date, starts today in the shop's time zone. */
    public Days days(UUID ownerId, LocalDate date, int count) {
        if (count < 1 || count > MAX_DAYS) {
            throw DomainException.invalid("DATE_OUT_OF_RANGE", "the agenda shows 1 to " + MAX_DAYS + " days at a time");
        }
        BookableShop shop = shops.ownedBy(ownerId);
        LocalDate today = clock.instant().atZone(shop.zone()).toLocalDate();
        LocalDate chosen = date == null ? today : date;
        if (Math.abs(chosen.getYear() - today.getYear()) > 10) {
            throw DomainException.invalid("DATE_OUT_OF_RANGE", "the agenda shows up to 10 years around today");
        }
        var period = new TimeSlot(shop.day(chosen).start(), shop.day(chosen.plusDays(count - 1L)).end());
        return new Days(chosen, shop.zone(), appointments.findByShop(shop.id(), period));
    }

    @Transactional
    public void complete(UUID ownerId, UUID appointmentId) {
        change(ownerId, appointmentId, appointment -> appointment.complete(clock.instant()));
    }

    @Transactional
    public void cancel(UUID ownerId, UUID appointmentId) {
        change(ownerId, appointmentId, Appointment::cancelByShop);
    }

    /** Same service and same length at another time. The database still refuses two customers at once. */
    @Transactional
    public void move(UUID ownerId, UUID appointmentId, LocalDateTime when) {
        BookableShop shop = shops.ownedBy(ownerId);
        Appointment appointment = find(shop.id(), appointmentId);
        appointments.updateSlot(appointment.moveTo(shop.slotFor(when, appointment.slot().length(), clock.instant())));
    }

    private void change(UUID ownerId, UUID appointmentId, UnaryOperator<Appointment> change) {
        UUID shopId = shops.ownedBy(ownerId).id();
        appointments.updateStatus(change.apply(find(shopId, appointmentId)));
    }

    /** Someone else's appointment looks the same as one that doesn't exist. */
    private Appointment find(UUID shopId, UUID appointmentId) {
        return appointments.findForUpdate(appointmentId)
                .filter(found -> found.shopId().equals(shopId))
                .orElseThrow(() -> DomainException.notFound("APPOINTMENT_NOT_FOUND", "appointment not found"));
    }
}
