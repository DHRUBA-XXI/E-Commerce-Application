package com.DhrubaStudio.E_commercePlatform.order;

import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RazorpayConfig {

    @Bean
    public RazorpayClient razorpayClient(
            @Value("${razorpay.key-id}") String keyId,
            @Value("${razorpay.key-secret}") String keySecret) throws RazorpayException {
        if (keyId == null || keyId.isBlank()) {
            throw new IllegalStateException("razorpay.key-id must not be blank.");
        }
        if (keySecret == null || keySecret.isBlank()) {
            throw new IllegalStateException("razorpay.key-secret must not be blank.");
        }
        return new RazorpayClient(keyId, keySecret);
    }
}
