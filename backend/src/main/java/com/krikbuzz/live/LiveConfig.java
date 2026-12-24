package com.krikbuzz.live;

import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.PatternTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class LiveConfig implements WebSocketConfigurer {
    private final LiveHub hub;
    private final String[] origins;

    public LiveConfig(LiveHub hub, @Value("${app.allowed-origins}") String origins) {
        this.hub = hub;
        this.origins = Arrays.stream(origins.split(",")).map(String::trim).toArray(String[]::new);
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(hub, "/ws").setAllowedOriginPatterns(origins);
    }

    @Bean
    RedisMessageListenerContainer ballListener(RedisConnectionFactory factory) {
        var container = new RedisMessageListenerContainer();
        container.setConnectionFactory(factory);
        container.addMessageListener(hub, new PatternTopic(LiveHub.CHANNEL + "*"));
        container.addMessageListener(hub, new PatternTopic(LiveHub.CHAT_CHANNEL + "*"));
        return container;
    }
}