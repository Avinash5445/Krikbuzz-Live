package com.krikbuzz.chat;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.auth.User;
import com.krikbuzz.auth.UserRepository;
import com.krikbuzz.live.LiveHub;
import com.krikbuzz.match.MatchRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ChatController {
    public record ChatRequest(@NotBlank @Size(max = 280) String text) {}
    public record ChatMessage(String type, String id, long userId, String name, String text, String sentAt) {}

    private final MatchRepository matches;
    private final UserRepository users;
    private final RateLimiter limiter;
    private final Moderator moderator;
    private final StringRedisTemplate redis;
    private final ObjectMapper json;

    public ChatController(MatchRepository matches, UserRepository users, RateLimiter limiter,
                          Moderator moderator, StringRedisTemplate redis, ObjectMapper json) {
        this.matches = matches;
        this.users = users;
        this.limiter = limiter;
        this.moderator = moderator;
        this.redis = redis;
        this.json = json;
    }

    @PostMapping("/api/matches/{id}/chat")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessage send(@PathVariable String id, @Valid @RequestBody ChatRequest req, Principal who)
            throws JsonProcessingException {
        if (!matches.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        User user = users.findById(Long.parseLong(who.getName()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again"));
        if (!limiter.allow(who.getName())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Slow down: 5 messages per 10 seconds");
        }
        String text = req.text().trim();
        if (moderator.isAbusive(text)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Message blocked by moderation");
        }
        var message = new ChatMessage("chat", UUID.randomUUID().toString(), user.getId(), user.getName(),
                text, Instant.now().toString());
        redis.convertAndSend(LiveHub.CHAT_CHANNEL + id, json.writeValueAsString(message));
        return message;
    }
}