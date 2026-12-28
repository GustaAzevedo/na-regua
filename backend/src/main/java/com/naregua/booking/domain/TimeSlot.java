package com.naregua.booking.domain;

import com.naregua.shared.DomainException;

import java.time.Duration;
import java.time.Instant;

/** A stretch of time that includes the start and excludes the end, so back-to-back appointments don't clash. */
public record TimeSlot(Instant start, Instant end) {

    public TimeSlot {
        if (!start.isBefore(end)) {
            throw DomainException.invalid("INVALID_SLOT", "a slot ends after it starts");
        }
    }

    public static TimeSlot startingAt(Instant start, Duration duration) {
        return new TimeSlot(start, start.plus(duration));
    }

    public Duration length() {
        return Duration.between(start, end);
    }

    public boolean overlaps(TimeSlot other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }

    public boolean contains(TimeSlot other) {
        return !other.start.isBefore(start) && !other.end.isAfter(end);
    }
}
