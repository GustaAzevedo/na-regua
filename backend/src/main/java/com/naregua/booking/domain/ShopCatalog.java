package com.naregua.booking.domain;

import java.util.UUID;

/** How booking asks about shops. The shop context answers it through an adapter. */
public interface ShopCatalog {

    BookableShop bySlug(String slug);

    BookableShop ownedBy(UUID ownerId);
}
