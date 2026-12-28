package com.naregua.shop.domain;

import com.naregua.shared.DomainException;
import com.naregua.shared.Text;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** The shop as its owner keeps it. It knows nothing about who books or when. */
public record Barbershop(UUID id, UUID ownerId, Profile profile, WeeklyHours hours, List<OfferedService> services) {

    private static final int MAX_SERVICES = 50;

    public record Profile(String slug, String name, String phone, String city, ZoneId timeZone) {

        /** Checks what someone typed. Stored profiles skip it, so a stricter rule never hides an old shop. */
        public static Profile typed(String slug, String name, String phone, String city, String timeZone) {
            String address = Text.required(slug, "address", 40);
            if (!address.matches("[a-z0-9]+(-[a-z0-9]+)*")) {
                throw DomainException.invalid("INVALID_SLUG", "address accepts lowercase letters, numbers and hyphens");
            }
            return new Profile(address, Text.required(name, "name", 80), Text.phone(phone),
                    Text.required(city, "city", 80), zone(timeZone));
        }

        private static ZoneId zone(String value) {
            try {
                return ZoneId.of(Text.required(value, "time zone", 60));
            } catch (DateTimeException ex) {
                throw DomainException.invalid("INVALID_TIME_ZONE", "time zone is unknown");
            }
        }
    }

    public Barbershop {
        services = List.copyOf(services);
        if (services.size() > MAX_SERVICES) {
            throw DomainException.conflict("TOO_MANY_SERVICES", "a shop offers up to " + MAX_SERVICES + " services");
        }
    }

    public static Barbershop open(UUID ownerId, Profile profile) {
        return new Barbershop(UUID.randomUUID(), ownerId, profile, new WeeklyHours(List.of()), List.of());
    }

    public Barbershop withProfile(Profile changed) {
        return new Barbershop(id, ownerId, changed, hours, services);
    }

    public Barbershop withHours(WeeklyHours changed) {
        return new Barbershop(id, ownerId, profile, changed, services);
    }

    public Barbershop offering(OfferedService added) {
        if (services.stream().anyMatch(service -> service.name().equalsIgnoreCase(added.name()))) {
            throw DomainException.conflict("DUPLICATE_SERVICE", "the shop already offers a service with this name");
        }
        return new Barbershop(id, ownerId, profile, hours,
                java.util.stream.Stream.concat(services.stream(), java.util.stream.Stream.of(added)).toList());
    }

    public Barbershop withoutService(UUID serviceId) {
        List<OfferedService> remaining = services.stream().filter(service -> !service.id().equals(serviceId)).toList();
        if (remaining.size() == services.size()) {
            throw DomainException.notFound("SERVICE_NOT_FOUND", "service not found");
        }
        return new Barbershop(id, ownerId, profile, hours, remaining);
    }
}
