package com.naregua.booking.adapter;

import com.naregua.booking.domain.BookableShop;
import com.naregua.booking.domain.ShopCatalog;
import com.naregua.shared.DomainException;
import com.naregua.shop.application.ShopDirectory;
import com.naregua.shop.domain.Barbershop;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/** The only place where booking touches the shop context. It translates one model into the other. */
@Component
class ShopContextCatalog implements ShopCatalog {

    private final ShopDirectory directory;

    ShopContextCatalog(ShopDirectory directory) {
        this.directory = directory;
    }

    @Override
    public BookableShop bySlug(String slug) {
        return translate(directory.get(slug));
    }

    @Override
    public BookableShop ownedBy(UUID ownerId) {
        return directory.ownedBy(ownerId).map(ShopContextCatalog::translate)
                .orElseThrow(() -> DomainException.notFound("SHOP_NOT_FOUND", "this owner has no shop yet"));
    }

    private static BookableShop translate(Barbershop shop) {
        return new BookableShop(shop.id(), shop.profile().name(), shop.profile().timeZone(),
                shop.services().stream()
                        .map(service -> new BookableShop.Service(service.id(), service.name(),
                                Duration.ofMinutes(service.durationMinutes()), service.priceCents()))
                        .toList(),
                shop.hours().periods().stream()
                        .map(period -> new BookableShop.OpenPeriod(period.day(), period.opens(), period.closes()))
                        .toList());
    }
}
