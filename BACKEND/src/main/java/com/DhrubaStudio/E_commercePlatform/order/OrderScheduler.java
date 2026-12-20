package com.DhrubaStudio.E_commercePlatform.order;

import jakarta.persistence.OptimisticLockException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Slf4j
@Component
public class OrderScheduler {

    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final long pendingTimeoutMinutes;

    public OrderScheduler(OrderRepository orderRepository,
                          OrderService orderService,
                          @Value("${app.orders.pending-timeout-minutes:10}") long pendingTimeoutMinutes) {
        if (pendingTimeoutMinutes <= 0) {
            throw new IllegalStateException("app.orders.pending-timeout-minutes must be greater than 0.");
        }
        this.orderRepository = orderRepository;
        this.orderService = orderService;
        this.pendingTimeoutMinutes = pendingTimeoutMinutes;
    }

    @Scheduled(fixedDelay = 60000)
    public void cancelUnpaidOrders() {
        log.debug("Running scheduled task: cancelUnpaidOrders...");

        Instant cutoffTime = Instant.now().minus(Duration.ofMinutes(pendingTimeoutMinutes));
        List<Long> expiredOrderIds = orderRepository.findExpiredOrderIds(
                Order.OrderStatus.PENDING, cutoffTime);

        if (expiredOrderIds.isEmpty()) {
            return;
        }

        log.info("Found {} expired pending order(s). Processing cancellations...", expiredOrderIds.size());
        for (Long orderId : expiredOrderIds) {
            try {
                if (orderService.cancelExpiredOrder(orderId)) {
                    log.info("Order ID {} cancelled due to payment timeout and stock restored.", orderId);
                }
            } catch (ObjectOptimisticLockingFailureException | OptimisticLockException e) {
                log.info("Skipping expired Order ID {} because it was updated concurrently.", orderId);
            } catch (Exception e) {
                log.error("Failed to cancel expired Order ID {}. Will retry on next cycle.", orderId, e);
            }
        }
    }
}
