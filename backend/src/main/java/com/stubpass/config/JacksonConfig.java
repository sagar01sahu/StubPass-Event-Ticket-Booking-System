package com.stubpass.config;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.type.LogicalType;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class JacksonConfig {

    /**
     * Strictly reject decimals (e.g. 1.5) and numeric strings (e.g. "2") for Integer fields
     * such as tickets and seats so business rules 2 & 7 are enforced consistently.
     */
    @Bean
    public Jackson2ObjectMapperBuilderCustomizer strictIntegerDeserializerCustomizer() {
        return builder -> builder.postConfigurer(objectMapper -> {
            objectMapper.disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT);
            objectMapper.coercionConfigFor(LogicalType.Integer)
                .setCoercion(CoercionInputShape.String, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail);
        });
    }
}
