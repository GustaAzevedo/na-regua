package com.naregua.shop.domain;

import com.naregua.shared.DomainException;

import java.time.DayOfWeek;
import java.util.Comparator;
import java.util.List;

/** Opening hours of a normal week. A day can have more than one period, to allow a lunch break. */
public record WeeklyHours(List<OpeningPeriod> periods) {

    public WeeklyHours {
        if (periods != null && periods.stream().anyMatch(java.util.Objects::isNull)) {
            throw DomainException.invalid("INVALID_PERIOD", "a period can't be empty");
        }
        periods = periods == null ? List.of() : periods.stream()
                .sorted(Comparator.comparing(OpeningPeriod::day).thenComparing(OpeningPeriod::opens))
                .toList();
        for (int i = 1; i < periods.size(); i++) {
            if (periods.get(i).overlaps(periods.get(i - 1))) {
                throw DomainException.invalid("OVERLAPPING_PERIODS", "two periods of the same day overlap");
            }
        }
    }

    public List<OpeningPeriod> on(DayOfWeek day) {
        return periods.stream().filter(period -> period.day() == day).toList();
    }
}
