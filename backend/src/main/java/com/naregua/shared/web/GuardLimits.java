package com.naregua.shared.web;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** How much one visitor can ask for before the guard steps in. */
@ConfigurationProperties("naregua.guard")
public record GuardLimits(
        @DefaultValue("300") int readsPerMinute,
        @DefaultValue("60") int writesPerMinute,
        @DefaultValue("10") int sensitivePerMinute,
        @DefaultValue("20") int strikesToBlock,
        @DefaultValue("5") int loginFailuresPerVisitor,
        @DefaultValue("50") int loginFailuresPerAccount) {
}
