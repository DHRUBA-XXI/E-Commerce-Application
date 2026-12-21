package com.DhrubaStudio.E_commercePlatform;

import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
@Disabled("Integration smoke test: requires live PostgreSQL, Redis, and local dev credentials")
class ECommercePlatformApplicationTests {

	@Test
	void contextLoads() {
	}
}
