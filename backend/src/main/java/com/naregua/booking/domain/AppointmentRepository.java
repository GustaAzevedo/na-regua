package com.naregua.booking.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppointmentRepository {

    /** Rejects a slot that overlaps another active appointment, even when both arrive at the same moment. */
    void add(Appointment appointment);

    void updateStatus(Appointment appointment);

    /** Holds other changes to this appointment until the transaction ends. */
    Optional<Appointment> findForUpdate(UUID id);

    /** Every appointment that touches the period, in time order, canceled ones included. */
    List<Appointment> findByShop(UUID shopId, TimeSlot period);
}
