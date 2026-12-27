package com.naregua.shop.domain;

import com.naregua.shared.DomainException;

import java.time.DayOfWeek;
import java.time.LocalTime;

public record OpeningPeriod(DayOfWeek day, LocalTime opens, LocalTime closes) {

    public OpeningPeriod {
        if (day == null || opens == null || closes == null || !opens.isBefore(closes)) {
            throw DomainException.invalid("INVALID_PERIOD", "a period needs a day and an opening time before the closing time");
        }
        if (offGrid(opens) || offGrid(closes)) {
            throw DomainException.invalid("INVALID_PERIOD", "opening and closing times go in steps of 15 minutes");
        }
    }

    boolean overlaps(OpeningPeriod other) {
        return day == other.day && opens.isBefore(other.closes) && other.opens.isBefore(closes);
    }

    private static boolean offGrid(LocalTime time) {
        return time.toSecondOfDay() % (15 * 60) != 0 || time.getNano() != 0;
    }
}
