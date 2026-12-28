package com.naregua.shop.application;

import com.naregua.shared.DomainException;
import com.naregua.shop.domain.Barbershop;
import com.naregua.shop.domain.BarbershopRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What anyone can see about the shops. Other contexts read shops through here too. */
public class ShopDirectory {

    private static final int PAGE = 50;

    private final BarbershopRepository shops;

    public ShopDirectory(BarbershopRepository shops) {
        this.shops = shops;
    }

    public List<Barbershop.Profile> search(String text) {
        return shops.search(text == null ? "" : text.replaceAll("\\p{Cntrl}", "").strip(), PAGE);
    }

    public Barbershop get(String slug) {
        return shops.findBySlug(slug)
                .orElseThrow(() -> DomainException.notFound("SHOP_NOT_FOUND", "shop not found"));
    }

    public Optional<Barbershop> ownedBy(UUID ownerId) {
        return shops.findByOwner(ownerId);
    }
}
