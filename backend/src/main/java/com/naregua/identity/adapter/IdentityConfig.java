package com.naregua.identity.adapter;

import com.naregua.identity.application.OwnerAccounts;
import com.naregua.identity.domain.OwnerRepository;
import com.naregua.identity.domain.PasswordHasher;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@Configuration
class IdentityConfig {

    @Bean
    OwnerAccounts ownerAccounts(OwnerRepository owners, PasswordHasher passwords) {
        return new OwnerAccounts(owners, passwords);
    }

    @Bean
    PasswordHasher passwordHasher() {
        var encoder = new BCryptPasswordEncoder(12);
        return new PasswordHasher() {
            @Override
            public String hash(String password) {
                return encoder.encode(password);
            }

            @Override
            public boolean matches(String password, String hash) {
                return encoder.matches(password, hash);
            }
        };
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, SecurityContextRepository contexts,
                                 @Value("${springdoc.api-docs.enabled:false}") boolean docs) throws Exception {
        var csrf = new CsrfTokenRequestAttributeHandler();
        // Loads the token on every request, so the first GET already gives the browser its cookie.
        csrf.setCsrfRequestAttributeName(null);
        var tokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        // The screens live at "/" and the API at "/api". Without this, they couldn't read the cookie.
        tokens.setCookiePath("/");
        return http
                .securityContext(context -> context.securityContextRepository(contexts))
                .csrf(config -> config
                        .csrfTokenRepository(tokens)
                        .csrfTokenRequestHandler(csrf))
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers(HttpMethod.GET, "/shops", "/shops/**", "/session").permitAll()
                        .requestMatchers(HttpMethod.POST, "/owners", "/session",
                                "/shops/*/appointments", "/appointments/*/cancellation").permitAll()
                        // Error answers go out, but nobody opens the error page as a route.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/actuator/health/**").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**").access((who, what) -> new AuthorizationDecision(docs))
                        .requestMatchers("/my/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.DELETE, "/session").hasRole("OWNER")
                        // A route added later stays closed until someone decides who can use it.
                        .anyRequest().denyAll())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .build();
    }
}
