package com.naregua.shop.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BarbershopRepository {

    /** Rejects an address in use and a second shop for the same owner. */
    void add(Barbershop shop);

    void update(Barbershop shop);

    Optional<Barbershop> findBySlug(String slug);

    Optional<Barbershop> findByOwner(UUID ownerId);

    /** Same as findByOwner, and holds other changes to this shop until the transaction ends. */
    Optional<Barbershop> findByOwnerForUpdate(UUID ownerId);

    /** Profiles of shops whose name or city contains the text, in name order. */
    List<Barbershop.Profile> search(String text, int limit);
}
