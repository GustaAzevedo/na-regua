package com.naregua.shop.adapter;

import com.naregua.shared.DomainException;
import com.naregua.shop.application.ShopDirectory;
import com.naregua.shop.application.ShopManagement;
import com.naregua.shop.domain.Barbershop;
import com.naregua.shop.domain.OfferedService;
import com.naregua.shop.domain.OpeningPeriod;
import com.naregua.shop.domain.WeeklyHours;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
class ShopController {

    record ProfileBody(String slug, String name, String phone, String city, String timeZone) {
        static ProfileBody of(Barbershop.Profile profile) {
            return new ProfileBody(profile.slug(), profile.name(), profile.phone(), profile.city(),
                    profile.timeZone().getId());
        }

        Barbershop.Profile toDomain() {
            return new Barbershop.Profile(slug, name, phone, city, Barbershop.Profile.parseZone(timeZone));
        }
    }

    record ServiceBody(String name, Integer durationMinutes, Integer priceCents) {
    }

    record ShopResponse(ProfileBody profile, List<OpeningPeriod> hours, List<OfferedService> services) {
        static ShopResponse of(Barbershop shop) {
            return new ShopResponse(ProfileBody.of(shop.profile()), shop.hours().periods(), shop.services());
        }
    }

    private final ShopDirectory directory;
    private final ShopManagement management;

    ShopController(ShopDirectory directory, ShopManagement management) {
        this.directory = directory;
        this.management = management;
    }

    @GetMapping("/shops")
    List<ProfileBody> search(@RequestParam(defaultValue = "") String search) {
        return directory.search(search).stream().map(ProfileBody::of).toList();
    }

    @GetMapping("/shops/{slug}")
    ShopResponse show(@PathVariable String slug) {
        return ShopResponse.of(directory.get(slug));
    }

    @GetMapping("/my/shop")
    ShopResponse mine(Principal owner) {
        return ShopResponse.of(management.get(id(owner)));
    }

    @PutMapping("/my/shop")
    ShopResponse saveProfile(@RequestBody ProfileBody body, Principal owner) {
        return ShopResponse.of(management.saveProfile(id(owner), body.toDomain()));
    }

    @PutMapping("/my/shop/hours")
    ShopResponse changeHours(@RequestBody List<OpeningPeriod> periods, Principal owner) {
        return ShopResponse.of(management.changeHours(id(owner), new WeeklyHours(periods)));
    }

    @PostMapping("/my/shop/services")
    @ResponseStatus(HttpStatus.CREATED)
    ShopResponse addService(@RequestBody ServiceBody body, Principal owner) {
        if (body.durationMinutes() == null || body.priceCents() == null) {
            throw DomainException.invalid("REQUIRED_FIELD", "duration and price are required");
        }
        return ShopResponse.of(management.addService(id(owner), body.name(), body.durationMinutes(), body.priceCents()));
    }

    @DeleteMapping("/my/shop/services/{serviceId}")
    ShopResponse removeService(@PathVariable UUID serviceId, Principal owner) {
        return ShopResponse.of(management.removeService(id(owner), serviceId));
    }

    private static UUID id(Principal owner) {
        return UUID.fromString(owner.getName());
    }
}
