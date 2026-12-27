package com.naregua.booking.adapter;

import com.naregua.booking.application.Booking;
import com.naregua.booking.application.ShopAgenda;
import com.naregua.booking.domain.AppointmentRepository;
import com.naregua.booking.domain.ShopCatalog;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
class BookingConfig {

    @Bean
    Booking booking(ShopCatalog shops, AppointmentRepository appointments, Clock clock) {
        return new Booking(shops, appointments, clock);
    }

    @Bean
    ShopAgenda shopAgenda(ShopCatalog shops, AppointmentRepository appointments, Clock clock) {
        return new ShopAgenda(shops, appointments, clock);
    }
}
