package com.naregua.identity.domain;

import java.util.Optional;
import java.util.UUID;

public interface OwnerRepository {

    /** Rejects an email that is already registered. */
    void add(Owner owner);

    Optional<Owner> findByEmail(String email);

    Optional<Owner> findById(UUID id);
}
