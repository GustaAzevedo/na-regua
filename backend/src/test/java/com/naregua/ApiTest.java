package com.naregua;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.naregua.booking.domain.AppointmentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;

/** Real HTTP, real PostgreSQL and real cookies. Each visitor is a separate browser. */
@Testcontainers
@Import(ApiTest.FixedTime.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        // Every visitor here has the same address. SecurityTest checks the limits.
        properties = {"naregua.guard.sensitive-per-minute=1000", "naregua.guard.writes-per-minute=1000"})
class ApiTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine");

    /** Monday, 4 January 2027, 08:00 in São Paulo. */
    private static final Instant MONDAY_8AM = Instant.parse("2027-01-04T11:00:00Z");
    private static final MovableClock CLOCK = new MovableClock();
    private static final String PASSWORD = "a-long-password";

    @TestConfiguration
    static class FixedTime {
        @Bean
        @Primary
        Clock testClock() {
            return CLOCK;
        }
    }

    @LocalServerPort
    int port;
    @Autowired
    ObjectMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    AppointmentRepository appointments;

    private Visitor owner;
    private Visitor customer;
    private String cutId;

    @BeforeEach
    void openShop() throws Exception {
        CLOCK.now = MONDAY_8AM;
        jdbc.sql("truncate identity.owner, shop.barbershop, booking.appointment cascade").update();
        customer = new Visitor();
        customer.get("/shops"); // Any page gives the browser its CSRF cookie.
        owner = ownerWithShop("ana@example.com", "central");
        cutId = owner.get("/my/shop").body.at("/services/0/id").asString();
    }

    @Test
    void customerFindsAShopBooksAndCancels() throws Exception {
        assertThat(customer.get("/shops?search=CENT").body.at("/0/slug").asString()).isEqualTo("central");
        assertThat(freeTimes()).startsWith("09:00:00", "09:15:00");

        var booked = book(customer, "2027-01-04T09:00:00");

        assertThat(booked.status).isEqualTo(201);
        assertThat(booked.body.get("startsAt").asString()).isEqualTo("2027-01-04T09:00:00");
        assertThat(booked.body.get("endsAt").asString()).isEqualTo("2027-01-04T09:45:00");
        assertThat(freeTimes()).startsWith("09:45:00");

        String cancellation = "/appointments/" + booked.body.get("id").asString() + "/cancellation";
        assertThat(customer.post(cancellation, Map.of("code", "guess")).status).isEqualTo(404);
        assertThat(customer.post(cancellation, Map.of("code", booked.body.get("cancelCode").asString())).status).isEqualTo(204);
        assertThat(freeTimes()).startsWith("09:00:00");
    }

    @Test
    void onlyOneOfManySimultaneousBookingsGetsTheTime() throws Exception {
        List<Callable<Answer>> attempts = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            var visitor = new Visitor();
            visitor.get("/shops");
            // Different starts that all overlap each other.
            String start = List.of("09:00", "09:15", "09:30").get(i % 3);
            String phone = "489000000" + (10 + i);
            attempts.add(() -> book(visitor, "2027-01-04T" + start + ":00", phone));
        }
        var pool = Executors.newFixedThreadPool(attempts.size());
        try {
            var answers = new ArrayList<Answer>();
            for (var future : pool.invokeAll(attempts)) {
                answers.add(future.get());
            }
            assertThat(answers).filteredOn(answer -> answer.status == 201).hasSize(1);
            assertThat(answers).filteredOn(answer -> answer.status != 201)
                    .allSatisfy(answer -> {
                        assertThat(answer.status).isEqualTo(409);
                        assertThat(answer.code()).isEqualTo("SLOT_TAKEN");
                    });
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void ownerSeesTheDayAndCompletesAnAppointment() throws Exception {
        String id = book(customer, "2027-01-04T09:00:00").body.get("id").asString();
        String completion = "/my/appointments/" + id + "/completion";

        assertThat(owner.post(completion, Map.of()).code()).isEqualTo("NOT_STARTED");
        CLOCK.now = MONDAY_8AM.plus(Duration.ofHours(2));
        assertThat(owner.post(completion, Map.of()).status).isEqualTo(204);

        var day = owner.get("/my/appointments").body;
        assertThat(day.get("date").asString()).isEqualTo("2027-01-04");
        assertThat(day.at("/appointments/0/status").asString()).isEqualTo("COMPLETED");
        assertThat(day.at("/appointments/0/customerName").asString()).isEqualTo("Bruno");
    }

    @Test
    void ownerSeesSeveralDaysAtOnceAndMovesAnAppointment() throws Exception {
        var booked = book(customer, "2027-01-04T09:00:00").body;
        String other = book(customer, "2027-01-11T10:00:00").body.get("id").asString();
        assertThat(owner.get("/my/appointments?date=2027-01-04&days=8").body.get("appointments")).hasSize(2);
        assertThat(owner.get("/my/appointments?date=2027-01-04&days=7").body.get("appointments")).hasSize(1);
        assertThat(owner.get("/my/appointments?days=43").code()).isEqualTo("DATE_OUT_OF_RANGE");

        String time = "/my/appointments/" + other + "/time";
        assertThat(owner.send("PUT", time, Map.of("startsAt", "2027-01-04T09:30:00")).code()).isEqualTo("SLOT_TAKEN");
        assertThat(owner.send("PUT", time, Map.of("startsAt", "2027-01-04T20:00:00")).code()).isEqualTo("SHOP_CLOSED");
        assertThat(owner.send("PUT", time, Map.of("startsAt", "2027-01-04T03:00:00")).code()).isEqualTo("TIME_IN_THE_PAST");
        assertThat(owner.send("PUT", time, Map.of()).code()).isEqualTo("REQUIRED_FIELD");
        assertThat(owner.send("PUT", time, Map.of("startsAt", "2027-01-04T09:45:00")).status).isEqualTo(204);
        assertThat(owner.get("/my/appointments").body.at("/appointments/1/endsAt").asString()).isEqualTo("2027-01-04T10:30:00");

        // The customer's link still works after the move, and a canceled booking can't move.
        String id = booked.get("id").asString();
        String mine = "/my/appointments/" + id + "/time";
        assertThat(owner.send("PUT", mine, Map.of("startsAt", "2027-01-11T09:00:00")).status).isEqualTo(204);
        assertThat(customer.post("/appointments/" + id + "/cancellation", Map.of("code", booked.get("cancelCode").asString())).status).isEqualTo(204);
        assertThat(owner.send("PUT", mine, Map.of("startsAt", "2027-01-11T10:00:00")).code()).isEqualTo("APPOINTMENT_CLOSED");
    }

    @Test
    void aPriceChangeDoesNotRewriteOldAppointments() throws Exception {
        book(customer, "2027-01-04T09:00:00");
        owner.send("DELETE", "/my/shop/services/" + cutId, null);
        owner.post("/my/shop/services", Map.of("name", "Cut", "durationMinutes", 45, "priceCents", 9900));

        assertThat(owner.get("/my/appointments").body.at("/appointments/0/priceCents").asInt()).isEqualTo(5000);
    }

    @Test
    void onePhoneCannotFillTheCalendar() throws Exception {
        for (String day : List.of("04", "11", "18")) {
            assertThat(book(customer, "2027-01-" + day + "T09:00:00").status).isEqualTo(201);
        }

        assertThat(book(customer, "2027-01-25T09:00:00").code()).isEqualTo("BOOKING_LIMIT");
        assertThat(book(customer, "2027-01-25T09:00:00", "48922223333").status).isEqualTo(201);
    }

    @Test
    void oldCustomersAreForgottenAndTheHistoryStays() throws Exception {
        book(customer, "2027-01-04T09:00:00");
        book(customer, "2027-01-11T09:00:00");

        assertThat(appointments.forgetCustomersBefore(MONDAY_8AM.plus(Duration.ofDays(2)))).isEqualTo(1);

        var old = owner.get("/my/appointments?date=2027-01-04").body.at("/appointments/0");
        assertThat(old.get("customerName").asString()).isEqualTo("-");
        assertThat(old.get("priceCents").asInt()).isEqualTo(5000);
        assertThat(owner.get("/my/appointments?date=2027-01-11").body.at("/appointments/0/customerName").asString()).isEqualTo("Bruno");
        assertThat(owner.get("/my/appointments?date=9999-01-01").code()).isEqualTo("DATE_OUT_OF_RANGE");
    }

    @Test
    void anOwnerNeverReachesAnotherShop() throws Exception {
        String id = book(customer, "2027-01-04T09:00:00").body.get("id").asString();
        var rival = ownerWithShop("rival@example.com", "rival");

        assertThat(rival.get("/my/appointments").body.get("appointments")).isEmpty();
        assertThat(rival.post("/my/appointments/" + id + "/cancellation", Map.of()).status).isEqualTo(404);
        assertThat(rival.send("PUT", "/my/appointments/" + id + "/time", Map.of("startsAt", "2027-01-04T10:00:00")).status).isEqualTo(404);
        assertThat(rival.send("DELETE", "/my/shop/services/" + cutId, null).status).isEqualTo(404);
        assertThat(rival.send("PUT", "/my/shop", profile("central")).code()).isEqualTo("SLUG_IN_USE");
    }

    @Test
    void screensCanReadTheCsrfCookieWhenTheApiIsBehindAPrefix() throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/session"))
                .header("X-Forwarded-Prefix", "/api").build();

        var response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.discarding());

        assertThat(response.headers().allValues("Set-Cookie"))
                .anyMatch(cookie -> cookie.startsWith("XSRF-TOKEN=") && cookie.endsWith("Path=/"));
    }

    @Test
    void privateRoutesNeedALogin() throws Exception {
        for (String path : List.of("/my/shop", "/my/appointments", "/session", "/anything-new")) {
            assertThat(customer.get(path).status).as(path).isEqualTo(401);
        }
    }

    @Test
    void publicPagesNeverShowCustomersOrTheOwner() throws Exception {
        book(customer, "2027-01-04T09:00:00");

        String visible = customer.get("/shops").body.toString() + customer.get("/shops/central").body;

        assertThat(visible).doesNotContain("Bruno", "48911112222", "ana@example.com", "ownerId");
    }

    @Test
    void loginGivesTheSameAnswerForAWrongPasswordAndAnUnknownEmail() throws Exception {
        var wrong = customer.post("/session", Map.of("email", "ana@example.com", "password", "wrong-password"));
        var unknown = customer.post("/session", Map.of("email", "nobody@example.com", "password", PASSWORD));

        assertThat(wrong.status).isEqualTo(401);
        assertThat(unknown).isEqualTo(wrong);
        assertThat(customer.post("/session", Map.of("email", " ANA@example.com ", "password", PASSWORD)).status).isEqualTo(200);
        assertThat(customer.get("/session").body.get("email").asString()).isEqualTo("ana@example.com");
        assertThat(customer.send("DELETE", "/session", null).status).isEqualTo(204);
        assertThat(customer.get("/my/shop").status).isEqualTo(401);
    }

    @Test
    void theSessionIdChangesAtLogin() throws Exception {
        String before = owner.cookie("naregua_session");
        owner.post("/session", Map.of("email", "ana@example.com", "password", PASSWORD));

        assertThat(owner.cookie("naregua_session")).isNotNull().isNotEqualTo(before);
    }

    @Test
    void aWriteWithoutTheCsrfTokenIsRefused() throws Exception {
        owner.sendCsrf = false;

        assertThat(owner.send("PUT", "/my/shop", profile("changed")).status).isEqualTo(403);
        assertThat(customer.get("/shops/changed").status).isEqualTo(404);
    }

    @Test
    void badInputGetsAClearAnswer() throws Exception {
        assertThat(book(customer, "2027-01-04T20:00:00").code()).isEqualTo("SHOP_CLOSED");
        assertThat(book(customer, "not a date").code()).isEqualTo("MALFORMED_REQUEST");
        assertThat(customer.get("/shops/central/free-times?serviceId=x&date=2027-01-04").status).isEqualTo(400);
        assertThat(customer.post("/shops/central/appointments", Map.of()).code()).isEqualTo("REQUIRED_FIELD");
        assertThat(customer.post("/owners", Map.of("email", "ana@example.com", "password", PASSWORD)).code()).isEqualTo("EMAIL_IN_USE");
        assertThat(customer.post("/owners", Map.of("email", "new@example.com", "password", "short")).code()).isEqualTo("WEAK_PASSWORD");
        assertThat(owner.send("PUT", "/my/shop/hours", java.util.Collections.singletonList(null)).status).isEqualTo(400);
    }

    private Visitor ownerWithShop(String email, String slug) throws Exception {
        var visitor = new Visitor();
        visitor.get("/shops");
        assertThat(visitor.post("/owners", Map.of("email", email, "password", PASSWORD)).status).isEqualTo(201);
        assertThat(visitor.send("PUT", "/my/shop", profile(slug)).status).isEqualTo(200);
        assertThat(visitor.send("PUT", "/my/shop/hours",
                List.of(Map.of("day", "MONDAY", "opens", "09:00", "closes", "12:00"))).status).isEqualTo(200);
        assertThat(visitor.post("/my/shop/services",
                Map.of("name", "Cut", "durationMinutes", 45, "priceCents", 5000)).status).isEqualTo(201);
        return visitor;
    }

    private static Map<String, String> profile(String slug) {
        return Map.of("slug", slug, "name", "Shop " + slug, "phone", "4800000000", "city", "Florianópolis",
                "timeZone", "America/Sao_Paulo");
    }

    private Answer book(Visitor visitor, String startsAt) throws Exception {
        return book(visitor, startsAt, "(48) 91111-2222");
    }

    private Answer book(Visitor visitor, String startsAt, String phone) throws Exception {
        return visitor.post("/shops/central/appointments", Map.of("serviceId", cutId, "startsAt", startsAt,
                "customerName", "Bruno", "customerPhone", phone));
    }

    private List<String> freeTimes() throws Exception {
        var times = new ArrayList<String>();
        customer.get("/shops/central/free-times?date=2027-01-04&serviceId=" + cutId).body
                .forEach(time -> times.add(time.asString()));
        return times;
    }

    private record Answer(int status, JsonNode body) {
        String code() {
            return body.path("code").asString();
        }
    }

    private static class MovableClock extends Clock {
        private volatile Instant now = MONDAY_8AM;

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }

    private class Visitor {
        private final CookieManager cookies = new CookieManager();
        private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        private boolean sendCsrf = true;

        Answer get(String path) throws Exception {
            return send("GET", path, null);
        }

        Answer post(String path, Object body) throws Exception {
            return send("POST", path, body);
        }

        Answer send(String method, String path, Object body) throws Exception {
            var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .header("Content-Type", "application/json")
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            String csrf = cookie("XSRF-TOKEN");
            if (sendCsrf && csrf != null) {
                request.header("X-XSRF-TOKEN", csrf);
            }
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            return new Answer(response.statusCode(),
                    response.body().isEmpty() ? json.createObjectNode() : json.readTree(response.body()));
        }

        String cookie(String name) {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> cookie.getName().equals(name)).map(HttpCookie::getValue).findFirst().orElse(null);
        }
    }
}
