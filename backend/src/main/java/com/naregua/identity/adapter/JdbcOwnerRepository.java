package com.naregua.identity.adapter;

import com.naregua.identity.domain.Owner;
import com.naregua.identity.domain.OwnerRepository;
import com.naregua.shared.DomainException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
class JdbcOwnerRepository implements OwnerRepository {

    private final JdbcClient jdbc;

    JdbcOwnerRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(Owner owner) {
        try {
            jdbc.sql("insert into identity.owner (id, email, password_hash) values (?, ?, ?)")
                    .params(owner.id(), owner.email(), owner.passwordHash())
                    .update();
        } catch (DuplicateKeyException ex) {
            throw DomainException.conflict("EMAIL_IN_USE", "this email already has an account");
        }
    }

    @Override
    public Optional<Owner> findByEmail(String email) {
        return jdbc.sql("select id, email, password_hash from identity.owner where email = ?")
                .param(email).query(Owner.class).optional();
    }

    @Override
    public Optional<Owner> findById(UUID id) {
        return jdbc.sql("select id, email, password_hash from identity.owner where id = ?")
                .param(id).query(Owner.class).optional();
    }
}
