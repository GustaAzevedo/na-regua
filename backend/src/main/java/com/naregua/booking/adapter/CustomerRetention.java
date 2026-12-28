package com.naregua.booking.adapter;

import com.naregua.booking.domain.AppointmentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;

/** Personal data has an expiry date. The appointment stays, so the shop keeps its history, but the person is gone. */
@Component
class CustomerRetention {

    private static final Logger logger = LoggerFactory.getLogger(CustomerRetention.class);

    private final AppointmentRepository appointments;
    private final Clock clock;
    private final int days;

    CustomerRetention(AppointmentRepository appointments, Clock clock,
                      @Value("${naregua.keep-customers-for-days:180}") int days) {
        this.appointments = appointments;
        this.clock = clock;
        this.days = days;
    }

    @Scheduled(cron = "0 30 4 * * *")
    void run() {
        int forgotten = appointments.forgetCustomersBefore(clock.instant().minus(Duration.ofDays(days)));
        logger.info("Old customers forgotten: {}", forgotten);
    }
}
