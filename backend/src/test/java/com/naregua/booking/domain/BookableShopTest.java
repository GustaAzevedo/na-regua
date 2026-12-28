package com.naregua.booking.domain;

import com.naregua.shared.DomainException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BookableShopTest {

    private static final LocalDate MONDAY = LocalDate.of(2027, 1, 4);
    private static final BookableShop.Service CUT =
            new BookableShop.Service(UUID.randomUUID(), "Cut", Duration.ofMinutes(45), 5000);

    private final BookableShop shop = shop("America/Sao_Paulo",
            period(DayOfWeek.MONDAY, 9, 11), period(DayOfWeek.MONDAY, 13, 14));
    private final Instant sundayNoon = at(shop, MONDAY.minusDays(1).atTime(12, 0));

    @Test
    void offersOnlyTimesThatFitInsideEachPeriod() {
        assertThat(shop.freeTimes(MONDAY, CUT, List.of(), sundayNoon)).containsExactly(
                time(9, 0), time(9, 15), time(9, 30), time(9, 45), time(10, 0), time(10, 15), time(13, 0), time(13, 15));
    }

    @Test
    void removesTimesThatClashAndKeepsBackToBackOnes() {
        var taken = TimeSlot.startingAt(at(shop, MONDAY.atTime(9, 45)), Duration.ofMinutes(30));

        assertThat(shop.freeTimes(MONDAY, CUT, List.of(taken), sundayNoon))
                .containsExactly(time(9, 0), time(10, 15), time(13, 0), time(13, 15));
    }

    @Test
    void hidesTimesThatAlreadyPassedToday() {
        assertThat(shop.freeTimes(MONDAY, CUT, List.of(), at(shop, MONDAY.atTime(10, 15))))
                .containsExactly(time(13, 0), time(13, 15));
    }

    @Test
    void offersNothingOnClosedDaysInThePastOrBeyondTheCalendar() {
        assertThat(shop.freeTimes(MONDAY.plusDays(1), CUT, List.of(), sundayNoon)).isEmpty();
        assertThat(shop.freeTimes(MONDAY.minusDays(7), CUT, List.of(), sundayNoon)).isEmpty();
        assertThat(shop.freeTimes(MONDAY.plusDays(63), CUT, List.of(), sundayNoon)).isEmpty();
    }

    /** The 2022 screen got the weekday right only in time zones behind UTC. */
    @ParameterizedTest
    @CsvSource({"America/Sao_Paulo", "UTC", "Asia/Tokyo", "Pacific/Kiritimati"})
    void mondayIsMondayInEveryTimeZone(String zone) {
        var local = shop(zone, period(DayOfWeek.MONDAY, 9, 10));

        assertThat(local.freeTimes(MONDAY, CUT, List.of(), at(local, MONDAY.minusDays(1).atTime(12, 0))))
                .containsExactly(time(9, 0), time(9, 15));
    }

    @Test
    void acceptsATimeInsideTheOpeningHours() {
        TimeSlot slot = shop.slotFor(MONDAY.atTime(9, 0), CUT.duration(), sundayNoon);

        assertThat(slot).isEqualTo(TimeSlot.startingAt(at(shop, MONDAY.atTime(9, 0)), Duration.ofMinutes(45)));
    }

    @ParameterizedTest
    @CsvSource({
            "2027-01-04T09:10, OFF_GRID_TIME",
            "2027-01-04T10:30, SHOP_CLOSED",
            "2027-01-04T12:00, SHOP_CLOSED",
            "2027-01-05T09:00, SHOP_CLOSED",
            "2027-01-03T09:00, TIME_IN_THE_PAST",
            "2027-03-08T09:00, TOO_FAR_AHEAD"
    })
    void rejectsOtherTimes(LocalDateTime when, String code) {
        assertThatThrownBy(() -> shop.slotFor(when, CUT.duration(), sundayNoon))
                .isInstanceOfSatisfying(DomainException.class, ex -> assertThat(ex.code()).isEqualTo(code));
    }

    @Test
    void neverOffersOrAcceptsAnHourSkippedByAClockChange() {
        // New York jumps from 02:00 to 03:00 on Sunday, 14 March 2027.
        var sunday = LocalDate.of(2027, 3, 14);
        var newYork = shop("America/New_York", period(DayOfWeek.SUNDAY, 1, 4));
        var before = at(newYork, sunday.minusDays(1).atTime(12, 0));

        assertThat(newYork.freeTimes(sunday, CUT, List.of(), before)).doesNotHaveDuplicates()
                .noneMatch(time -> time.getHour() == 2).contains(time(1, 45), time(3, 0));
        assertThatThrownBy(() -> newYork.slotFor(sunday.atTime(2, 30), CUT.duration(), before))
                .isInstanceOfSatisfying(DomainException.class, ex -> assertThat(ex.code()).isEqualTo("SHOP_CLOSED"));
    }

    private static BookableShop shop(String zone, BookableShop.OpenPeriod... hours) {
        return new BookableShop(UUID.randomUUID(), "Shop", ZoneId.of(zone), List.of(CUT), List.of(hours));
    }

    private static BookableShop.OpenPeriod period(DayOfWeek day, int opens, int closes) {
        return new BookableShop.OpenPeriod(day, time(opens, 0), time(closes, 0));
    }

    private static LocalTime time(int hour, int minute) {
        return LocalTime.of(hour, minute);
    }

    private static Instant at(BookableShop shop, LocalDateTime local) {
        return local.atZone(shop.zone()).toInstant();
    }
}
