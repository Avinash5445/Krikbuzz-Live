package com.krikbuzz.ai;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class GeminiClient {
    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);
    private final String key;
    private final String model;
    private final RestClient http;

    public GeminiClient(@Value("${app.gemini-api-key}") String key, @Value("${app.gemini-model}") String model) {
        this.key = key;
        this.model = model;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(8));
        this.http = RestClient.builder().requestFactory(factory)
                .baseUrl("https://generativelanguage.googleapis.com").build();
    }

    /** Empty when there is no key or the call fails; callers must have a fallback. */
    public Optional<String> generate(String system, String user) {
        if (key.isBlank()) return Optional.empty();
        var body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", system))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", user)))));
        try {
            JsonNode res = http.post().uri("/v1beta/models/{model}:generateContent", model)
                    .header("x-goog-api-key", key).body(body).retrieve().body(JsonNode.class);
            StringBuilder out = new StringBuilder();
            if (res != null) {
                res.path("candidates").path(0).path("content").path("parts")
                        .forEach(p -> out.append(p.path("text").asText()));
            }
            return Optional.of(out.toString().trim()).filter(s -> !s.isEmpty());
        } catch (RuntimeException e) {
            log.warn("Gemini call failed: {}", e.getMessage());
            return Optional.empty();
        }
    }
}