package astral_backend.service;

import astral_backend.dto.UserDto;
import astral_backend.entity.User;
import astral_backend.exception.BusinessRuleException;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.UserRepository;
import astral_backend.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public List<UserDto.Response> list() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getUsername))
                .map(UserDto.Response::from)
                .toList();
    }

    public UserDto.Response get(Long id) {
        return UserDto.Response.from(find(id));
    }

    @Transactional
    public UserDto.Response create(UserDto.CreateRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByUsername(username)) {
            throw new BusinessRuleException("Ce nom d'utilisateur existe déjà");
        }
        if (userRepository.existsByEmail(email)) {
            throw new BusinessRuleException("Cet email est déjà utilisé");
        }
        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setActive(true);
        User saved = userRepository.save(user);
        auditService.log("USER_CREATED", "User", saved.getId(), "username=" + username + ", role=" + saved.getRole());
        return UserDto.Response.from(saved);
    }

    @Transactional
    public UserDto.Response update(Long id, UserDto.UpdateRequest request) {
        User user = find(id);
        boolean self = user.getUsername().equals(CurrentUser.username());

        if (request.email() != null) {
            String email = request.email().trim().toLowerCase();
            if (!email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
                throw new BusinessRuleException("Cet email est déjà utilisé");
            }
            user.setEmail(email);
        }
        if (request.role() != null && request.role() != user.getRole()) {
            if (self) {
                throw new BusinessRuleException("Vous ne pouvez pas modifier votre propre rôle");
            }
            user.setRole(request.role());
            auditService.log("USER_ROLE_CHANGED", "User", id, "username=" + user.getUsername() + ", role=" + request.role());
        }
        if (request.active() != null && request.active() != user.isActive()) {
            if (self && !request.active()) {
                throw new BusinessRuleException("Vous ne pouvez pas désactiver votre propre compte");
            }
            user.setActive(request.active());
            auditService.log(request.active() ? "USER_ACTIVATED" : "USER_DEACTIVATED", "User", id,
                    "username=" + user.getUsername());
        }
        if (request.password() != null && !request.password().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.password()));
            auditService.log("USER_PASSWORD_RESET", "User", id, "username=" + user.getUsername());
        }
        return UserDto.Response.from(userRepository.save(user));
    }

    /** DELETE désactive le compte (les traces et conversations restent rattachées à l'utilisateur). */
    @Transactional
    public void deactivate(Long id) {
        User user = find(id);
        if (user.getUsername().equals(CurrentUser.username())) {
            throw new BusinessRuleException("Vous ne pouvez pas désactiver votre propre compte");
        }
        user.setActive(false);
        userRepository.save(user);
        auditService.log("USER_DEACTIVATED", "User", id, "username=" + user.getUsername());
    }

    private User find(Long id) {
        return userRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Utilisateur", id));
    }
}
