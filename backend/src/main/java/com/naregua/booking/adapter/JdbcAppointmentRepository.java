package com.naregua.booking.adapter;

import com.naregua.booking.domain.Appointment;
import com.naregua.booking.domain.AppointmentRepository;
import com.naregua.booking.domain.TimeSlot;
import com.naregua.shared.DomainException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
class JdbcAppointmentRepository implements AppointmentRepository {

    private static final String SELECT = """
            select id, shop_id, service_name, price_cents, customer_name, customer_phone,
                   starts_at, ends_at, status, cancel_code_hash
            from booking.appointment\s""";

    private static final RowMapper<Appointment> ROW = (row, index) -> new Appointment(
            row.getObject("id", UUID.class), row.getObject("shop_id", UUID.class),
            row.getString("service_name"), row.getInt("price_cents"),
            new Appointment.Customer(row.getString("customer_name"), row.getString("customer_phone")),
            new TimeSlot(instant(row, "starts_at"), instant(row, "ends_at")),
            Appointment.Status.valueOf(row.getString("status")), row.getString("cancel_code_hash"));

    private final JdbcClient jdbc;

    JdbcAppointmentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(Appointment appointment) {
        refusingOverlap(() -> jdbc.sql("""
                    insert into booking.appointment (id, shop_id, service_name, price_cents, customer_name,
                        customer_phone, starts_at, ends_at, status, cancel_code_hash)
                    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
            .params(appointment.id(), appointment.shopId(), appointment.serviceName(), appointment.priceCents(),
                    appointment.customer().name(), appointment.customer().phone(),
                    utc(appointment.slot().start()), utc(appointment.slot().end()),
                    appointment.status().name(), appointment.cancelCodeHash())
            .update());
    }

    @Override
    public void updateSlot(Appointment appointment) {
        refusingOverlap(() -> jdbc.sql("update booking.appointment set starts_at = ?, ends_at = ? where id = ?")
                .params(utc(appointment.slot().start()), utc(appointment.slot().end()), appointment.id()).update());
    }

    private static void refusingOverlap(Runnable write) {
        try {
            write.run();
        } catch (DataIntegrityViolationException ex) {
            if (String.valueOf(ex.getMessage()).contains("appointment_no_overlap")) {
                throw DomainException.conflict("SLOT_TAKEN", "this time has just been taken");
            }
            throw ex;
        }
    }

    @Override
    public void updateStatus(Appointment appointment) {
        jdbc.sql("update booking.appointment set status = ? where id = ?")
                .params(appointment.status().name(), appointment.id()).update();
    }

    @Override
    public Optional<Appointment> findForUpdate(UUID id) {
        return jdbc.sql(SELECT + "where id = ? for update").param(id).query(ROW).optional();
    }

    @Override
    public List<Appointment> findByShop(UUID shopId, TimeSlot period) {
        return jdbc.sql(SELECT + "where shop_id = ? and starts_at < ? and ends_at > ? order by starts_at, id")
                .params(shopId, utc(period.end()), utc(period.start())).query(ROW).list();
    }

    @Override
    public int countUpcoming(UUID shopId, String phone, Instant now) {
        // Released when the transaction ends.
        jdbc.sql("select pg_advisory_xact_lock(hashtextextended(?, 0))").param(shopId + phone)
                .query((row, index) -> true).list();
        return jdbc.sql("""
                        select count(*) from booking.appointment
                        where shop_id = ? and customer_phone = ? and status = 'BOOKED' and starts_at > ?""")
                .params(shopId, phone, utc(now)).query(Integer.class).single();
    }

    @Override
    public int forgetCustomersBefore(Instant moment) {
        return jdbc.sql("""
                        update booking.appointment set customer_name = '-', customer_phone = '00000000'
                        where ends_at < ? and customer_phone <> '00000000'""")
                .param(utc(moment)).update();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        return row.getObject(column, OffsetDateTime.class).toInstant();
    }
}
