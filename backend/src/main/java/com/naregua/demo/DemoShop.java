package com.naregua.demo;

import com.naregua.identity.application.OwnerAccounts;
import com.naregua.shop.application.ShopManagement;
import com.naregua.shop.domain.Barbershop;
import com.naregua.shop.domain.OpeningPeriod;
import com.naregua.shop.domain.WeeklyHours;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

/** A sample shop, so the system isn't empty the first time. It exists only when the start script sets a password. */
@Component
@ConditionalOnExpression("!'${naregua.demo-password:}'.isEmpty()")
class DemoShop implements ApplicationRunner {

    static final String EMAIL = "demo@naregua.local";

    private final OwnerAccounts accounts;
    private final ShopManagement shops;
    private final String password;

    DemoShop(OwnerAccounts accounts, ShopManagement shops, Environment environment) {
        this.accounts = accounts;
        this.shops = shops;
        this.password = environment.getRequiredProperty("naregua.demo-password");
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (accounts.exists(EMAIL)) {
            return;
        }
        UUID owner = accounts.register(EMAIL, password).id();
        shops.saveProfile(owner, new Barbershop.Profile("sample-barbershop", "Sample Barbershop", "4800000000",
                "Florianópolis", ZoneId.of("America/Sao_Paulo")));
        shops.addService(owner, "Haircut", 45, 5000);
        shops.addService(owner, "Beard trim", 30, 3500);
        shops.addService(owner, "Haircut and beard", 75, 8000);
        List<OpeningPeriod> periods = new ArrayList<>();
        for (DayOfWeek day : EnumSet.range(DayOfWeek.TUESDAY, DayOfWeek.SATURDAY)) {
            periods.add(new OpeningPeriod(day, LocalTime.of(9, 0), LocalTime.of(12, 0)));
            periods.add(new OpeningPeriod(day, LocalTime.of(13, 30), LocalTime.of(19, 0)));
        }
        shops.changeHours(owner, new WeeklyHours(periods));
    }
}
