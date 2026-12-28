package com.naregua;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Attacks the running API. Each test comes from its own address, so one never uses up the limit of another. */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"naregua.demo-password=the-owner-password", "naregua.guard.strikes-to-block=8"})
class SecurityTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine");

    private static final String OWNER = "demo@naregua.local";
    private static final Set<String> OPEN_TO_EVERYONE = Set.of(
            "GET /shops", "GET /shops/{slug}", "GET /shops/{slug}/free-times", "GET /session",
            "POST /owners", "POST /session", "POST /shops/{slug}/appointments", "POST /appointments/{id}/cancellation");

    @LocalServerPort
    int port;
    @Autowired
    ObjectMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    RequestMappingHandlerMapping requestMappingHandlerMapping;

    private final HttpClient http = HttpClient.newHttpClient();

    /** Reads the routes from the application itself, so a new one is checked without anyone remembering it. */
    @Test
    void everyRouteIsClosedUnlessItIsOnTheList() throws Exception {
        var routes = new ArrayList<String>();
        requestMappingHandlerMapping.getHandlerMethods().forEach((route, method) -> {
            if (method.getBeanType().getPackageName().startsWith("com.naregua")) {
                route.getMethodsCondition().getMethods().forEach(verb ->
                        route.getPatternValues().forEach(path -> routes.add(verb + " " + path)));
            }
        });

        // The framework adds this one by itself.
        routes.add("GET /error");
        assertThat(routes).containsAll(OPEN_TO_EVERYONE).hasSizeGreaterThan(12);
        for (String route : routes) {
            if (!OPEN_TO_EVERYONE.contains(route)) {
                String[] parts = route.replaceAll("\\{[^}]+}", UUID.randomUUID().toString()).split(" ");
                assertThat(send("10.0.0.1", parts[0], parts[1], Map.of()).statusCode()).as(route).isEqualTo(401);
            }
        }
        assertThat(send("10.0.0.1", "GET", "/a-route-from-the-future", null).statusCode()).isEqualTo(401);
    }

    @Test
    void guessingAPasswordStopsWorkingEvenWithTheRightOne() throws Exception {
        for (int i = 0; i < 5; i++) {
            assertThat(login("10.0.1.1", "guess-number-" + i).statusCode()).isEqualTo(401);
        }

        assertThat(login("10.0.1.1", "the-owner-password").statusCode()).isEqualTo(429);
        assertThat(login("10.0.1.2", "the-owner-password").statusCode()).as("the owner, elsewhere").isEqualTo(200);
    }

    @Test
    void aFloodIsRefusedThenTheAddressIsBlocked() throws Exception {
        var answers = new ArrayList<Integer>();
        for (int i = 0; i < 20; i++) {
            answers.add(send("10.0.2.1", "POST", "/shops/none/appointments", Map.of()).statusCode());
        }

        assertThat(answers.subList(0, 10)).containsOnly(400);
        assertThat(answers.subList(10, 20)).containsOnly(429);
        var reading = send("10.0.2.1", "GET", "/shops", null);
        assertThat(reading.statusCode()).as("blocked for everything").isEqualTo(429);
        assertThat(reading.headers().firstValue("Retry-After")).contains("900");
        assertThat(send("10.0.2.2", "GET", "/shops", null).statusCode()).as("someone else").isEqualTo(200);
    }

    @Test
    void neighboursInTheSameIpv6NetworkShareTheLimit() throws Exception {
        for (int i = 1; i <= 10; i++) {
            send("2001:db8:1:1::" + i, "POST", "/shops/none/appointments", Map.of());
        }

        assertThat(send("2001:db8:1:1::ffff", "POST", "/shops/none/appointments", Map.of()).statusCode()).isEqualTo(429);
        assertThat(send("2001:db8:1:2::1", "POST", "/shops/none/appointments", Map.of()).statusCode()).isEqualTo(400);
    }

    @Test
    void aBotThatFillsTheHiddenFieldIsRefused() throws Exception {
        var answer = send("10.0.3.1", "POST", "/owners",
                Map.of("email", "bot@example.com", "password", "a-long-password", "website", "http://spam.example"));

        assertThat(answer.statusCode()).isEqualTo(400);
        assertThat(answer.body()).contains("REQUEST_REFUSED");
        assertThat(jdbc.sql("select count(*) from identity.owner where email like 'bot@%'").query(Integer.class).single()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"' or '1'='1", "'; drop table booking.appointment; --", "\" or 1=1 --",
            "') union select id, email, password_hash from identity.owner --", "%", "\\", "$1", "${jndi:ldap://x}"})
    void sqlInTheInputIsJustText(String attack) throws Exception {
        String address = "10.0.4." + Math.floorMod(attack.hashCode(), 250);
        String encoded = URLEncoder.encode(attack, StandardCharsets.UTF_8);

        var search = send(address, "GET", "/shops?search=" + encoded, null);
        assertThat(search.statusCode()).isEqualTo(200);
        assertThat(search.body()).isEqualTo("[]");
        assertThat(send(address, "POST", "/session", Map.of("email", attack, "password", attack)).statusCode()).isEqualTo(401);
        assertThat(send(address, "POST", "/owners", Map.of("email", attack, "password", "a-long-password")).statusCode()).isEqualTo(400);
        assertThat(jdbc.sql("select count(*) from booking.appointment").query(Integer.class).single()).isNotNull();
    }

    @Test
    void strangeInputNeverBreaksTheServer() throws Exception {
        var shop = json.readTree(send("10.0.5.1", "GET", "/shops/sample-barbershop", null).body());
        String service = shop.at("/services/0/id").asString();
        String times = "/shops/sample-barbershop/free-times?serviceId=" + service + "&date=";

        assertThat(send("10.0.5.1", "GET", times + "%2B999999999-12-31", null).statusCode()).isEqualTo(200);
        assertThat(send("10.0.5.1", "GET", times + "-999999999-01-01", null).statusCode()).isEqualTo(200);
        assertThat(send("10.0.5.1", "GET", "/shops?search=a%00b", null).statusCode()).isLessThan(500);
        assertThat(send("10.0.5.1", "GET", "/shops/a%00b", null).statusCode()).isEqualTo(400);
        assertThat(send("10.0.5.1", "POST", "/session", Map.of("email", "a\0@b.c", "password", "x")).statusCode()).isEqualTo(401);
        assertThat(send("10.0.5.1", "POST", "/shops/sample-barbershop/appointments", Map.of("serviceId", service,
                "startsAt", "2020-01-04T09:00:00", "customerName", "a\0b", "customerPhone", "4890000000")).body()).contains("INVALID_TEXT");
        String longText = "x".repeat(5_000);
        assertThat(send("10.0.5.1", "POST", "/session", Map.of("email", longText, "password", longText)).statusCode()).isEqualTo(401);
    }

    @Test
    void answersCarryTheSecurityHeadersAndNoTrace() throws Exception {
        var answer = send("10.0.6.1", "GET", "/shops/none", null);

        assertThat(answer.headers().firstValue("X-Content-Type-Options")).contains("nosniff");
        assertThat(answer.headers().firstValue("Cache-Control")).hasValueSatisfying(value -> assertThat(value).contains("no-store"));
        assertThat(answer.headers().firstValue("Server")).isEmpty();
        assertThat(answer.body()).doesNotContain("trace", "Exception", "com.naregua");
    }

    private HttpResponse<String> login(String address, String password) throws Exception {
        return send(address, "POST", "/session", Map.of("email", OWNER, "password", password));
    }

    private HttpResponse<String> send(String address, String method, String path, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("X-Forwarded-For", address)
                .header("Content-Type", "application/json")
                .header("Cookie", "XSRF-TOKEN=token").header("X-XSRF-TOKEN", "token")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
