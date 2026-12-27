package com.naregua.shop.application;

import com.naregua.shared.DomainException;
import com.naregua.shop.domain.Barbershop;
import com.naregua.shop.domain.BarbershopRepository;
import com.naregua.shop.domain.OfferedService;
import com.naregua.shop.domain.WeeklyHours;
import jakarta.transaction.Transactional;

import java.util.UUID;
import java.util.function.UnaryOperator;

/** What an owner does with their own shop. The shop always comes from the owner, never from an ID in the request. */
public class ShopManagement {

    private final BarbershopRepository shops;

    public ShopManagement(BarbershopRepository shops) {
        this.shops = shops;
    }

    public Barbershop get(UUID ownerId) {
        return shops.findByOwner(ownerId).orElseThrow(ShopManagement::noShop);
    }

    /** Opens the shop the first time and changes its profile afterwards. */
    @Transactional
    public Barbershop saveProfile(UUID ownerId, Barbershop.Profile profile) {
        var current = shops.findByOwnerForUpdate(ownerId);
        if (current.isEmpty()) {
            Barbershop opened = Barbershop.open(ownerId, profile);
            shops.add(opened);
            return opened;
        }
        Barbershop changed = current.get().withProfile(profile);
        shops.update(changed);
        return changed;
    }

    @Transactional
    public Barbershop changeHours(UUID ownerId, WeeklyHours hours) {
        return change(ownerId, shop -> shop.withHours(hours));
    }

    @Transactional
    public Barbershop addService(UUID ownerId, String name, int durationMinutes, int priceCents) {
        var service = new OfferedService(UUID.randomUUID(), name, durationMinutes, priceCents);
        return change(ownerId, shop -> shop.offering(service));
    }

    @Transactional
    public Barbershop removeService(UUID ownerId, UUID serviceId) {
        return change(ownerId, shop -> shop.withoutService(serviceId));
    }

    private Barbershop change(UUID ownerId, UnaryOperator<Barbershop> change) {
        Barbershop changed = change.apply(shops.findByOwnerForUpdate(ownerId).orElseThrow(ShopManagement::noShop));
        shops.update(changed);
        return changed;
    }

    private static DomainException noShop() {
        return DomainException.notFound("SHOP_NOT_FOUND", "this owner has no shop yet");
    }
}
