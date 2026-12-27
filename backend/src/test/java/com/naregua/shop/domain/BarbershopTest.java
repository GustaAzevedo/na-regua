package com.naregua.shop.domain;

import com.naregua.shared.DomainException;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BarbershopTest {

    private final Barbershop shop = Barbershop.open(UUID.randomUUID(), profile("central"));

    @ParameterizedTest
    @ValueSource(strings = {"Central", "a b", "-a", "a--b", "a/b", " "})
    void rejectsAnAddressThatWouldBreakALink(String slug) {
        assertThatThrownBy(() -> profile(slug)).isInstanceOf(DomainException.class);
    }

    @Test
    void allowsALunchBreakButNotOverlappingPeriods() {
        var morning = period("09:00", "12:00");

        assertThat(new WeeklyHours(List.of(period("13:00", "18:00"), morning)).on(DayOfWeek.MONDAY)).first().isEqualTo(morning);
        rejects("OVERLAPPING_PERIODS", () -> new WeeklyHours(List.of(morning, period("11:45", "18:00"))));
    }

    @Test
    void rejectsPeriodsThatEndBeforeTheyStartOrLeaveTheGrid() {
        rejects("INVALID_PERIOD", () -> period("12:00", "09:00"));
        rejects("INVALID_PERIOD", () -> period("09:10", "12:00"));
    }

    @Test
    void rejectsTwoServicesWithTheSameName() {
        var withCut = shop.offering(service("Cut", 45));

        rejects("DUPLICATE_SERVICE", () -> withCut.offering(service("cut", 30)));
    }

    @Test
    void removesAServiceAndRejectsAnUnknownOne() {
        var cut = service("Cut", 45);

        assertThat(shop.offering(cut).withoutService(cut.id()).services()).isEmpty();
        rejects("SERVICE_NOT_FOUND", () -> shop.withoutService(cut.id()));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 20, 255})
    void rejectsDurationsOffTheGrid(int minutes) {
        rejects("INVALID_DURATION", () -> service("Cut", minutes));
    }

    private static Barbershop.Profile profile(String slug) {
        return new Barbershop.Profile(slug, "Central", "4800000000", "City", ZoneId.of("America/Sao_Paulo"));
    }

    private static OpeningPeriod period(String opens, String closes) {
        return new OpeningPeriod(DayOfWeek.MONDAY, LocalTime.parse(opens), LocalTime.parse(closes));
    }

    private static OfferedService service(String name, int minutes) {
        return new OfferedService(UUID.randomUUID(), name, minutes, 5000);
    }

    private static void rejects(String code, ThrowingCallable action) {
        assertThatThrownBy(action)
                .isInstanceOfSatisfying(DomainException.class, ex -> assertThat(ex.code()).isEqualTo(code));
    }
}
