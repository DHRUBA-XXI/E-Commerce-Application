package com.DhrubaStudio.E_commercePlatform.notifications;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Slf4j
@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromEmail;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${spring.mail.username}") String fromEmail) {
        this.mailSender = mailSender;
        this.fromEmail = fromEmail;
    }

    @Async
    public void sendOrderConfirmationMail(String toEmail, Long orderId, BigDecimal totalAmount, String shippingAddress) {
        if (toEmail == null || toEmail.isBlank()) {
            log.warn("Skipping order confirmation email for Order ID #{}: recipient email is blank.", orderId);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();

            String mailContent = "Thank you for the order! Your total amount: Rs " + totalAmount +
                    "\nShipping address: " + shippingAddress +
                    "\nKeep shopping with Maitra Store!";

            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject("Order Confirmation for #" + orderId);
            message.setText(mailContent);
            mailSender.send(message);

            log.info("Order confirmation email sent to {} for Order ID #{}", toEmail, orderId);
        } catch (Exception e) {
            log.error("Exception occurred while sending Order confirmation email for Order ID-{} : ", orderId, e);
        }
    }

}
