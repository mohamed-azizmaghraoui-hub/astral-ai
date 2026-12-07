package astral_backend.controller;

import astral_backend.dto.UserDto;
import astral_backend.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Administration des utilisateurs et des rôles (plan §4.7) : réservé à l'ADMIN. */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private final UserService userService;

    @GetMapping
    public List<UserDto.Response> list() {
        return userService.list();
    }

    @GetMapping("/{id}")
    public UserDto.Response get(@PathVariable("id") Long id) {
        return userService.get(id);
    }

    @PostMapping
    public ResponseEntity<UserDto.Response> create(@Valid @RequestBody UserDto.CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.create(request));
    }

    @PutMapping("/{id}")
    public UserDto.Response update(@PathVariable("id") Long id, @Valid @RequestBody UserDto.UpdateRequest request) {
        return userService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivate(@PathVariable("id") Long id) {
        userService.deactivate(id);
        return ResponseEntity.noContent().build();
    }
}
