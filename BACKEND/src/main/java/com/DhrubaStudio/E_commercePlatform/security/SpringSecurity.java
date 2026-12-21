package com.DhrubaStudio.E_commercePlatform.security;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SpringSecurity {

    private final JwtFilter jwtFilter;
    private final HandlerExceptionResolver handlerExceptionResolver;
    private final List<String> allowedOrigins;
    private final boolean swaggerEnabled;

    public SpringSecurity(
            JwtFilter jwtFilter,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver handlerExceptionResolver,
            @Value("${app.cors.allowed-origins:http://localhost:3000}") List<String> allowedOrigins,
            @Value("${app.swagger.enabled:false}") boolean swaggerEnabled) {
        this.jwtFilter = jwtFilter;
        this.handlerExceptionResolver = handlerExceptionResolver;
        this.allowedOrigins = allowedOrigins.stream()
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList();
        this.swaggerEnabled = swaggerEnabled;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(request -> {
                    request.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll();
                    if (swaggerEnabled) {
                        request.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll();
                    }
                    request
                            .requestMatchers("/users/register", "/users/login").permitAll()
                            .requestMatchers(HttpMethod.POST, "/webhooks/razorpay").permitAll()
                            .requestMatchers(HttpMethod.GET, "/inventory/products/**", "/inventory/categories/**").permitAll()

                            .requestMatchers("/inventory/admin/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.POST, "/inventory/categories/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.PUT, "/inventory/categories/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.DELETE, "/inventory/categories/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.POST, "/inventory/products/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.PUT, "/inventory/products/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.DELETE, "/inventory/products/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.PATCH, "/inventory/categories/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.PATCH, "/inventory/products/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.GET, "/orders/admin/**").hasRole("ADMINISTRATOR")
                            .requestMatchers(HttpMethod.PUT, "/orders/*/status").hasRole("ADMINISTRATOR")

                            .anyRequest().authenticated();
                })
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            Object jwtError = request.getAttribute(JwtFilter.JWT_ERROR_ATTRIBUTE);
                            Exception resolved = (jwtError instanceof Exception e) ? e : authException;
                            handlerExceptionResolver.resolveException(request, response, null, resolved);
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) ->
                                handlerExceptionResolver.resolveException(request, response, null, accessDeniedException))
                )
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }
}
