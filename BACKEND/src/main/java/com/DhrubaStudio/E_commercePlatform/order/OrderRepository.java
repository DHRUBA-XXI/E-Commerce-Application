package com.DhrubaStudio.E_commercePlatform.order;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    boolean existsByUserEmailAndStatus(String email, Order.OrderStatus status);

    Optional<Order> findByUserEmailAndStatus(String email, Order.OrderStatus status);

    @Query("SELECT o.id FROM Order o")
    Page<Long> findAllOrderIds(Pageable pageable);

    @Query("SELECT o.id FROM Order o WHERE o.status = :status")
    Page<Long> findOrderIdsByStatus(@Param("status") Order.OrderStatus status, Pageable pageable);

    @Query("SELECT DISTINCT o FROM Order o " +
            "JOIN FETCH o.user " +
            "JOIN FETCH o.orderItems oi " +
            "JOIN FETCH oi.product " +
            "WHERE o.user.email = :email " +
            "ORDER BY o.orderDate DESC, o.id DESC")
    List<Order> findCompleteOrderHistoryByEmail(@Param("email") String email);

    @Query("SELECT DISTINCT o FROM Order o " +
            "JOIN FETCH o.user " +
            "JOIN FETCH o.orderItems oi " +
            "JOIN FETCH oi.product " +
            "WHERE o.id IN :ids " +
            "ORDER BY o.orderDate DESC, o.id DESC")
    List<Order> findAllWithDetailsByIdIn(@Param("ids") List<Long> ids);

    @Query("SELECT DISTINCT o FROM Order o " +
            "LEFT JOIN FETCH o.orderItems " +
            "WHERE o.id = :id")
    Optional<Order> findWithItemsById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"user", "orderItems", "orderItems.product"})
    Optional<Order> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"user", "orderItems", "orderItems.product"})
    Optional<Order> findByRazorpayOrderId(String razorpayOrderId);

    @Query("SELECT o.id FROM Order o WHERE o.status = :status AND o.orderDate < :cutoffTime")
    List<Long> findExpiredOrderIds(
            @Param("status") Order.OrderStatus status,
            @Param("cutoffTime") Instant cutoffTime);


}
