package com.naregua.booking.domain;

import com.naregua.shared.DomainException;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** The part of a shop that booking needs: what can be booked and when the doors are open. */
public record BookableShop(UUID id, String name, ZoneId zone, List<Service> services, List<OpenPeriod> hours) {

    public static final Duration STEP = Duration.ofMinutes(15);
    public static final int MAX_DAYS_AHEAD = 60;

    public record Service(UUID id, String name, Duration duration, int priceCents) {
    }

    public record OpenPeriod(DayOfWeek day, LocalTime opens, LocalTime closes) {
    }

    public Service service(UUID serviceId) {
        return services.stream().filter(service -> service.id().equals(serviceId)).findFirst()
                .orElseThrow(() -> DomainException.notFound("SERVICE_NOT_FOUND", "the shop doesn't offer this service"));
    }

    /** Free starting times on a day, considering opening hours, what is already booked and the current time. */
    public List<LocalTime> freeTimes(LocalDate date, Service service, List<TimeSlot> taken, Instant now) {
        if (!inCalendar(date, now)) {
            return List.of();
        }
        List<LocalTime> free = new ArrayList<>();
        for (TimeSlot open : openSlots(date)) {
            for (Instant start = open.start(); start.isBefore(open.end()); start = start.plus(STEP)) {
                TimeSlot candidate = TimeSlot.startingAt(start, service.duration());
                if (start.isAfter(now) && open.contains(candidate) && taken.stream().noneMatch(candidate::overlaps)) {
                    free.add(start.atZone(zone).toLocalTime());
                }
            }
        }
        return List.copyOf(free);
    }

    /** The slot for a chosen time. Rejects the past, closed hours and times off the 15-minute grid. */
    public TimeSlot slotFor(LocalDateTime when, Service service, Instant now) {
        if (when.getMinute() % STEP.toMinutes() != 0 || when.getSecond() != 0 || when.getNano() != 0) {
            throw DomainException.invalid("OFF_GRID_TIME", "appointments start every 15 minutes");
        }
        Instant start = when.atZone(zone).toInstant();
        if (!start.isAfter(now)) {
            throw DomainException.conflict("TIME_IN_THE_PAST", "this time has already passed");
        }
        if (!inCalendar(when.toLocalDate(), now)) {
            throw DomainException.conflict("TOO_FAR_AHEAD", "bookings open " + MAX_DAYS_AHEAD + " days ahead");
        }
        TimeSlot slot = TimeSlot.startingAt(start, service.duration());
        // A clock change can skip a local time. atZone then moves it, so check it is still the chosen one.
        boolean exists = start.atZone(zone).toLocalDateTime().equals(when);
        if (!exists || openSlots(when.toLocalDate()).stream().noneMatch(open -> open.contains(slot))) {
            throw DomainException.conflict("SHOP_CLOSED", "the shop is closed for all or part of this time");
        }
        return slot;
    }

    /** The whole day in the shop's own time zone. */
    public TimeSlot day(LocalDate date) {
        return new TimeSlot(date.atStartOfDay(zone).toInstant(), date.plusDays(1).atStartOfDay(zone).toInstant());
    }

    /** Bookings go from today to the last open day. */
    public boolean inCalendar(LocalDate date, Instant now) {
        LocalDate today = now.atZone(zone).toLocalDate();
        return !date.isBefore(today) && !date.isAfter(today.plusDays(MAX_DAYS_AHEAD));
    }

    private List<TimeSlot> openSlots(LocalDate date) {
        return hours.stream()
                .filter(period -> period.day() == date.getDayOfWeek())
                .map(period -> new TimeSlot(date.atTime(period.opens()).atZone(zone).toInstant(),
                        date.atTime(period.closes()).atZone(zone).toInstant()))
                .toList();
    }
}
