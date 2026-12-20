package com.DhrubaStudio.E_commercePlatform.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.MalformedJwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtFilter extends OncePerRequestFilter {

    public static final String JWT_ERROR_ATTRIBUTE = "jwt_authentication_error";

    private final JwtUtilities jwtUtilities;
    private final CustomUserDetailsService userDetailsService;

    public JwtFilter(JwtUtilities jwtUtilities, CustomUserDetailsService userDetailsService) {
        this.jwtUtilities = jwtUtilities;
        this.userDetailsService = userDetailsService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String authorization = request.getHeader("Authorization");

        if (authorization != null && authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String jwt = authorization.substring(7).trim();

            if (!jwt.isEmpty()) {
                try {
                    String email = jwtUtilities.extractUsername(jwt);

                    if (email != null && !email.isBlank()
                            && SecurityContextHolder.getContext().getAuthentication() == null) {
                        UserDetails userDetails = userDetailsService.loadUserByUsername(email);

                        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                                userDetails,
                                null,
                                userDetails.getAuthorities());
                        auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                } catch (JwtException | UsernameNotFoundException ex) {
                    SecurityContextHolder.clearContext();
                    request.setAttribute(JWT_ERROR_ATTRIBUTE, ex);
                } catch (IllegalArgumentException ex) {
                    SecurityContextHolder.clearContext();
                    request.setAttribute(JWT_ERROR_ATTRIBUTE, new MalformedJwtException("Malformed JWT token."));
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
