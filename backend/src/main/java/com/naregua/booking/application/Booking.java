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
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** What a customer does: see free times, book and cancel. No account needed. */
public class Booking {

    static final int MAX_UPCOMING = 3;

    /** The code is shown once. Only its hash is stored. */
    public record Confirmation(Appointment appointment, String shopName, ZoneId zone, String cancelCode) {
    }

    private final ShopCatalog shops;
    private final AppointmentRepository appointments;
    private final Clock clock;

    public Booking(ShopCatalog shops, AppointmentRepository appointments, Clock clock) {
        this.shops = shops;
        this.appointments = appointments;
        this.clock = clock;
    }

    public List<LocalTime> freeTimes(String shopSlug, UUID serviceId, LocalDate date) {
        BookableShop shop = shops.bySlug(shopSlug);
        BookableShop.Service service = shop.service(serviceId);
        if (!shop.inCalendar(date, clock.instant())) {
            return List.of();
        }
        List<TimeSlot> taken = appointments.findByShop(shop.id(), shop.day(date)).stream()
                .filter(appointment -> appointment.status() != Appointment.Status.CANCELED)
                .map(Appointment::slot)
                .toList();
        return shop.freeTimes(date, service, taken, clock.instant());
    }

    @Transactional
    public Confirmation book(String shopSlug, UUID serviceId, LocalDateTime when, Appointment.Customer customer) {
        BookableShop shop = shops.bySlug(shopSlug);
        BookableShop.Service service = shop.service(serviceId);
        TimeSlot slot = shop.slotFor(when, service.duration(), clock.instant());
        CancelCode code = CancelCode.generate();
        Appointment appointment = Appointment.book(shop, service, customer, slot, code.hash());
        // Without this, a few requests could fill the whole calendar with fake customers.
        if (appointments.countUpcoming(shop.id(), customer.phone(), clock.instant()) >= MAX_UPCOMING) {
            throw DomainException.conflict("BOOKING_LIMIT", "a phone holds up to " + MAX_UPCOMING + " upcoming appointments");
        }
        appointments.add(appointment);
        return new Confirmation(appointment, shop.name(), shop.zone(), code.value());
    }

    @Transactional
    public void cancel(UUID appointmentId, String code) {
        // An unknown ID and a wrong code get the same answer.
        Appointment appointment = appointments.findForUpdate(appointmentId)
                .filter(found -> CancelCode.matches(code, found.cancelCodeHash()))
                .orElseThrow(() -> DomainException.notFound("APPOINTMENT_NOT_FOUND", "appointment not found"));
        appointments.updateStatus(appointment.cancel(clock.instant()));
    }
}
