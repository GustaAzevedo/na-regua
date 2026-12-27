package com.naregua.shop.adapter;

import com.naregua.shop.application.ShopDirectory;
import com.naregua.shop.application.ShopManagement;
import com.naregua.shop.domain.BarbershopRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class ShopConfig {

    @Bean
    ShopManagement shopManagement(BarbershopRepository shops) {
        return new ShopManagement(shops);
    }

    @Bean
    ShopDirectory shopDirectory(BarbershopRepository shops) {
        return new ShopDirectory(shops);
    }
}
