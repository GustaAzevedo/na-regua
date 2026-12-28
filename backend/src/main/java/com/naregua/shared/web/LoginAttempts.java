package com.naregua.shared.web;

import com.github.benmanes.caffeine.cache.Cache;
import com.naregua.shared.DomainException;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Counts wrong passwords. The low limit is for one visitor on one account, so nobody easily locks an owner out from afar.
 * The high one is for the account as a whole, against guesses spread over many addresses.
 */
@Component
public class LoginAttempts {

    private static final Logger security = LoggerFactory.getLogger("security");
    private static final Duration MEMORY = Duration.ofMinutes(15);

    private final GuardLimits limits;
    private final Cache<String, AtomicInteger> failures = RequestGuard.counters(MEMORY);

    LoginAttempts(GuardLimits limits) {
        this.limits = limits;
    }

    public void check(String account, HttpServletRequest request) {
        if (failuresOf(perVisitor(account, request)) >= limits.loginFailuresPerVisitor()
                || failuresOf(key(account)) >= limits.loginFailuresPerAccount()) {
            Visitor.suspect(request);
            throw DomainException.tooMany("TOO_MANY_REQUESTS", "too many attempts, wait 15 minutes");
        }
    }

    public void failed(String account, HttpServletRequest request) {
        RequestGuard.count(failures, perVisitor(account, request));
        RequestGuard.count(failures, key(account));
        Visitor.suspect(request);
        security.warn("event=login-failed address={}", Visitor.address(request));
    }

    public void succeeded(String account, HttpServletRequest request) {
        failures.invalidate(perVisitor(account, request));
    }

    private int failuresOf(String key) {
        var count = failures.getIfPresent(key);
        return count == null ? 0 : count.get();
    }

    private static String perVisitor(String account, HttpServletRequest request) {
        return Visitor.address(request) + " " + key(account);
    }

    private static String key(String account) {
        String text = account == null ? "" : account.strip().toLowerCase(Locale.ROOT);
        // No account is longer than this, and the visitor doesn't choose how much memory a key takes.
        return text.substring(0, Math.min(text.length(), 254));
    }
}
