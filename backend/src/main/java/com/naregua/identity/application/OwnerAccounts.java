package com.naregua.identity.application;

import com.naregua.identity.domain.Owner;
import com.naregua.identity.domain.OwnerRepository;
import com.naregua.identity.domain.PasswordHasher;
import com.naregua.shared.DomainException;
import jakarta.transaction.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;

public class OwnerAccounts {

    private static final int MIN_PASSWORD = 10;
    /** bcrypt ignores everything after 72 bytes. */
    private static final int MAX_PASSWORD_BYTES = 72;

    private final OwnerRepository owners;
    private final PasswordHasher passwords;
    private final String unknownOwnerHash;

    public OwnerAccounts(OwnerRepository owners, PasswordHasher passwords) {
        this.owners = owners;
        this.passwords = passwords;
        this.unknownOwnerHash = passwords.hash(UUID.randomUUID().toString());
    }

    @Transactional
    public Owner register(String email, String password) {
        String normalized = Owner.normalizeEmail(email);
        if (password == null || password.length() < MIN_PASSWORD) {
            throw DomainException.invalid("WEAK_PASSWORD", "password needs at least " + MIN_PASSWORD + " characters");
        }
        if (tooLong(password)) {
            throw DomainException.invalid("PASSWORD_TOO_LONG", "password accepts up to " + MAX_PASSWORD_BYTES + " bytes");
        }
        Owner owner = new Owner(UUID.randomUUID(), normalized, passwords.hash(password));
        owners.add(owner);
        return owner;
    }

    /** Same answer and similar time for an unknown email and a wrong password, so it doesn't reveal who has an account. */
    public Owner authenticate(String email, String password) {
        Optional<Owner> owner = email == null || email.indexOf(0) >= 0 ? Optional.empty() : owners.findByEmail(email.strip().toLowerCase(java.util.Locale.ROOT));
        String hash = owner.map(Owner::passwordHash).orElse(unknownOwnerHash);
        boolean matches = password != null && !tooLong(password) && passwords.matches(password, hash);
        return owner.filter(found -> matches)
                .orElseThrow(() -> DomainException.unauthenticated("INVALID_CREDENTIALS", "email or password is wrong"));
    }

    public Owner get(UUID id) {
        return owners.findById(id)
                .orElseThrow(() -> DomainException.unauthenticated("NOT_SIGNED_IN", "sign in to continue"));
    }

    public boolean exists(String email) {
        return owners.findByEmail(Owner.normalizeEmail(email)).isPresent();
    }

    private static boolean tooLong(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES;
    }
}
