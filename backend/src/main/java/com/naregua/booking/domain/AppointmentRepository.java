package com.naregua.booking.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppointmentRepository {

    /** Rejects a slot that overlaps another active appointment, even when both arrive at the same moment. */
    void add(Appointment appointment);

    /** Rejects an overlap in the same way. */
    void updateSlot(Appointment appointment);

    void updateStatus(Appointment appointment);

    /** Holds other changes to this appointment until the transaction ends. */
    Optional<Appointment> findForUpdate(UUID id);

    /** Appointments still to come for a phone. Bookings of the same phone at the same moment wait for each other here. */
    int countUpcoming(UUID shopId, String phone, Instant now);

    /** Erases who the customers were in appointments that ended before a moment. Returns how many changed. */
    int forgetCustomersBefore(Instant moment);

    /** Every appointment that touches the period, in time order, canceled ones included. */
    List<Appointment> findByShop(UUID shopId, TimeSlot period);
}
