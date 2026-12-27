package com.naregua.shop.adapter;

import com.naregua.shared.DomainException;
import com.naregua.shop.domain.Barbershop;
import com.naregua.shop.domain.BarbershopRepository;
import com.naregua.shop.domain.OfferedService;
import com.naregua.shop.domain.OpeningPeriod;
import com.naregua.shop.domain.WeeklyHours;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
class JdbcBarbershopRepository implements BarbershopRepository {

    private record ShopRow(UUID id, UUID ownerId, Barbershop.Profile profile) {
    }

    private static final String SHOP = "select id, owner_id, slug, name, phone, city, time_zone from shop.barbershop ";

    private static final RowMapper<Barbershop.Profile> PROFILE = (row, index) -> new Barbershop.Profile(
            row.getString("slug"), row.getString("name"), row.getString("phone"),
            row.getString("city"), ZoneId.of(row.getString("time_zone")));

    private static final RowMapper<ShopRow> ROW = (row, index) -> new ShopRow(
            row.getObject("id", UUID.class), row.getObject("owner_id", UUID.class), PROFILE.mapRow(row, index));

    private final JdbcClient jdbc;

    JdbcBarbershopRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(Barbershop shop) {
        var profile = shop.profile();
        unique(() -> jdbc.sql("""
                        insert into shop.barbershop (id, owner_id, slug, name, phone, city, time_zone)
                        values (?, ?, ?, ?, ?, ?, ?)""")
                .params(shop.id(), shop.ownerId(), profile.slug(), profile.name(), profile.phone(),
                        profile.city(), profile.timeZone().getId())
                .update());
        saveChildren(shop);
    }

    @Override
    public void update(Barbershop shop) {
        var profile = shop.profile();
        unique(() -> jdbc.sql("""
                        update shop.barbershop set slug = ?, name = ?, phone = ?, city = ?, time_zone = ?
                        where id = ?""")
                .params(profile.slug(), profile.name(), profile.phone(), profile.city(),
                        profile.timeZone().getId(), shop.id())
                .update());
        jdbc.sql("delete from shop.opening_period where shop_id = ?").param(shop.id()).update();
        jdbc.sql("delete from shop.offered_service where shop_id = ?").param(shop.id()).update();
        saveChildren(shop);
    }

    @Override
    public Optional<Barbershop> findBySlug(String slug) {
        return jdbc.sql(SHOP + "where slug = ?").param(slug).query(ROW).optional().map(this::load);
    }

    @Override
    public Optional<Barbershop> findByOwner(UUID ownerId) {
        return jdbc.sql(SHOP + "where owner_id = ?").param(ownerId).query(ROW).optional().map(this::load);
    }

    @Override
    public Optional<Barbershop> findByOwnerForUpdate(UUID ownerId) {
        return jdbc.sql(SHOP + "where owner_id = ? for update").param(ownerId).query(ROW).optional().map(this::load);
    }

    @Override
    public List<Barbershop.Profile> search(String text, int limit) {
        // strpos treats % and _ as normal characters.
        return jdbc.sql(SHOP + """
                        where strpos(lower(name), lower(:text)) > 0 or strpos(lower(city), lower(:text)) > 0
                        order by name, slug limit :limit""")
                .param("text", text).param("limit", limit).query(PROFILE).list();
    }

    private Barbershop load(ShopRow row) {
        var periods = jdbc.sql("select weekday, opens, closes from shop.opening_period where shop_id = ?")
                .param(row.id())
                .query((period, index) -> new OpeningPeriod(DayOfWeek.of(period.getInt("weekday")),
                        period.getObject("opens", LocalTime.class), period.getObject("closes", LocalTime.class)))
                .list();
        var services = jdbc.sql("""
                        select id, name, duration_minutes, price_cents from shop.offered_service
                        where shop_id = ? order by position""")
                .param(row.id())
                .query((service, index) -> new OfferedService(service.getObject("id", UUID.class),
                        service.getString("name"), service.getInt("duration_minutes"), service.getInt("price_cents")))
                .list();
        return new Barbershop(row.id(), row.ownerId(), row.profile(), new WeeklyHours(periods), services);
    }

    private void saveChildren(Barbershop shop) {
        for (OpeningPeriod period : shop.hours().periods()) {
            jdbc.sql("insert into shop.opening_period (shop_id, weekday, opens, closes) values (?, ?, ?, ?)")
                    .params(shop.id(), period.day().getValue(), period.opens(), period.closes()).update();
        }
        for (int position = 0; position < shop.services().size(); position++) {
            OfferedService service = shop.services().get(position);
            jdbc.sql("""
                            insert into shop.offered_service (id, shop_id, name, duration_minutes, price_cents, position)
                            values (?, ?, ?, ?, ?, ?)""")
                    .params(service.id(), shop.id(), service.name(), service.durationMinutes(),
                            service.priceCents(), position).update();
        }
    }

    private static void unique(Runnable write) {
        try {
            write.run();
        } catch (DuplicateKeyException ex) {
            String detail = String.valueOf(ex.getMessage());
            if (detail.contains("barbershop_owner_unique")) {
                throw DomainException.conflict("SHOP_ALREADY_EXISTS", "this owner already has a shop");
            }
            throw DomainException.conflict("SLUG_IN_USE", "this address is taken");
        }
    }
}
