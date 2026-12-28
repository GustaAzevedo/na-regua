package com.naregua.identity.adapter;

import com.naregua.identity.application.OwnerAccounts;
import com.naregua.identity.domain.Owner;
import com.naregua.shared.DomainException;
import com.naregua.shared.web.Bots;
import com.naregua.shared.web.LoginAttempts;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.UUID;

@RestController
class IdentityController {

    /** Only a bot fills in the website, which the screens hide. */
    record Credentials(String email, String password, String website) {
        /** Keeps the password out of logs, which printed it in the 2022 version. */
        @Override
        public String toString() {
            return "Credentials[email=" + email + "]";
        }
    }

    record SignedIn(UUID ownerId, String email) {
    }

    private final OwnerAccounts accounts;
    private final SecurityContextRepository contexts;
    private final LoginAttempts attempts;

    IdentityController(OwnerAccounts accounts, SecurityContextRepository contexts, LoginAttempts attempts) {
        this.accounts = accounts;
        this.contexts = contexts;
        this.attempts = attempts;
    }

    @PostMapping("/owners")
    @ResponseStatus(HttpStatus.CREATED)
    SignedIn register(@RequestBody Credentials body, HttpServletRequest request, HttpServletResponse response) {
        Bots.refuse(body.website(), request);
        return signIn(accounts.register(body.email(), body.password()), request, response);
    }

    @PostMapping("/session")
    SignedIn login(@RequestBody Credentials body, HttpServletRequest request, HttpServletResponse response) {
        attempts.check(body.email(), request);
        Owner owner;
        try {
            owner = accounts.authenticate(body.email(), body.password());
        } catch (DomainException ex) {
            attempts.failed(body.email(), request);
            throw ex;
        }
        attempts.succeeded(body.email(), request);
        return signIn(owner, request, response);
    }

    @GetMapping("/session")
    SignedIn current(Principal principal) {
        if (principal == null) {
            throw DomainException.unauthenticated("NOT_SIGNED_IN", "sign in to continue");
        }
        Owner owner = accounts.get(UUID.fromString(principal.getName()));
        return new SignedIn(owner.id(), owner.email());
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        var session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    private SignedIn signIn(Owner owner, HttpServletRequest request, HttpServletResponse response) {
        // A new session ID stops someone from fixing the ID before the login.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(owner.id().toString(), null,
                AuthorityUtils.createAuthorityList("ROLE_OWNER")));
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return new SignedIn(owner.id(), owner.email());
    }
}
