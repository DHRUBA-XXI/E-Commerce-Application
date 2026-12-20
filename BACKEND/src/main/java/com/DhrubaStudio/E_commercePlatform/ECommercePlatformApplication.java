package com.DhrubaStudio.E_commercePlatform;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.data.redis.repository.configuration.EnableRedisRepositories;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@EnableAsync
@EnableJpaRepositories(basePackages = {
		"com.DhrubaStudio.E_commercePlatform.user",
		"com.DhrubaStudio.E_commercePlatform.inventory",
		"com.DhrubaStudio.E_commercePlatform.order"
})
@EnableRedisRepositories(basePackages = "com.DhrubaStudio.E_commercePlatform.cart")
public class ECommercePlatformApplication {

	public static void main(String[] args) {
		SpringApplication.run(ECommercePlatformApplication.class, args);
	}
}
