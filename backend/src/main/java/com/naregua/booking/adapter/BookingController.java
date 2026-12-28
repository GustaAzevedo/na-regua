package com.naregua.booking.adapter;

import com.naregua.booking.application.Booking;
import com.naregua.booking.application.ShopAgenda;
import com.naregua.booking.domain.Appointment;
import com.naregua.shared.DomainException;
import com.naregua.shared.web.Bots;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** Times go in and out in the shop's own time zone, so a phone set to another zone shows the right hour. */
@RestController
class BookingController {

    record BookingBody(UUID serviceId, LocalDateTime startsAt, String customerName, String customerPhone,
                       String website) {
    }

    record MoveBody(LocalDateTime startsAt) {
    }

    record CancellationBody(String code) {
    }

    record ConfirmationResponse(UUID id, String shop, String service, int priceCents,
                                LocalDateTime startsAt, LocalDateTime endsAt, String cancelCode) {
    }

    record AppointmentResponse(UUID id, String service, int priceCents, String customerName, String customerPhone,
                               LocalDateTime startsAt, LocalDateTime endsAt, Appointment.Status status) {
        static AppointmentResponse of(Appointment appointment, ZoneId zone) {
            return new AppointmentResponse(appointment.id(), appointment.serviceName(), appointment.priceCents(),
                    appointment.customer().name(), appointment.customer().phone(),
                    LocalDateTime.ofInstant(appointment.slot().start(), zone),
                    LocalDateTime.ofInstant(appointment.slot().end(), zone), appointment.status());
        }
    }

    record AgendaResponse(LocalDate date, List<AppointmentResponse> appointments) {
    }

    private final Booking booking;
    private final ShopAgenda agenda;

    BookingController(Booking booking, ShopAgenda agenda) {
        this.booking = booking;
        this.agenda = agenda;
    }

    @GetMapping("/shops/{slug}/free-times")
    List<LocalTime> freeTimes(@PathVariable String slug, @RequestParam UUID serviceId, @RequestParam LocalDate date) {
        return booking.freeTimes(slug, serviceId, date);
    }

    @PostMapping("/shops/{slug}/appointments")
    @ResponseStatus(HttpStatus.CREATED)
    ConfirmationResponse book(@PathVariable String slug, @RequestBody BookingBody body,
                              HttpServletRequest request) {
        Bots.refuse(body.website(), request);
        if (body.serviceId() == null || body.startsAt() == null) {
            throw DomainException.invalid("REQUIRED_FIELD", "service and time are required");
        }
        var done = booking.book(slug, body.serviceId(), body.startsAt(),
                Appointment.Customer.typed(body.customerName(), body.customerPhone()));
        var slot = done.appointment().slot();
        return new ConfirmationResponse(done.appointment().id(), done.shopName(), done.appointment().serviceName(),
                done.appointment().priceCents(), LocalDateTime.ofInstant(slot.start(), done.zone()),
                LocalDateTime.ofInstant(slot.end(), done.zone()), done.cancelCode());
    }

    @PostMapping("/appointments/{id}/cancellation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@PathVariable UUID id, @RequestBody CancellationBody body) {
        booking.cancel(id, body.code());
    }

    @GetMapping("/my/appointments")
    AgendaResponse agenda(@RequestParam(required = false) LocalDate date, @RequestParam(defaultValue = "1") int days,
                          Principal owner) {
        var found = agenda.days(id(owner), date, days);
        return new AgendaResponse(found.date(), found.appointments().stream()
                .map(appointment -> AppointmentResponse.of(appointment, found.zone())).toList());
    }

    @PutMapping("/my/appointments/{id}/time")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void move(@PathVariable UUID id, @RequestBody MoveBody body, Principal owner) {
        if (body.startsAt() == null) {
            throw DomainException.invalid("REQUIRED_FIELD", "time is required");
        }
        agenda.move(id(owner), id, body.startsAt());
    }

    @PostMapping("/my/appointments/{id}/completion")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void complete(@PathVariable UUID id, Principal owner) {
        agenda.complete(id(owner), id);
    }

    @PostMapping("/my/appointments/{id}/cancellation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelByShop(@PathVariable UUID id, Principal owner) {
        agenda.cancel(id(owner), id);
    }

    private static UUID id(Principal owner) {
        return UUID.fromString(owner.getName());
    }
}
