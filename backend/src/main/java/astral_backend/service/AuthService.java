package astral_backend.service;

import astral_backend.dto.AuthDto;
import astral_backend.dto.UserDto;
import astral_backend.entity.User;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.exception.UnauthorizedException;
import astral_backend.repository.UserRepository;
import astral_backend.security.CurrentUser;
import astral_backend.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    @Transactional
    public AuthDto.TokenResponse login(AuthDto.LoginRequest request) {
        String username = request.username().trim();
        User user = userRepository.findByUsername(username).orElse(null);
        boolean valid = user != null && user.isActive() && passwordEncoder.matches(request.password(), user.getPassword());
        if (!valid) {
            auditService.logAs(username, "LOGIN_FAILED", "User", null, "Échec d'authentification");
            // Message volontairement générique : on ne révèle ni l'existence du compte ni son état.
            throw new UnauthorizedException("Nom d'utilisateur ou mot de passe incorrect");
        }
        auditService.logAs(user.getUsername(), "LOGIN", "User", user.getId(), "Connexion réussie");
        return new AuthDto.TokenResponse(jwtService.generateToken(user), "Bearer",
                jwtService.expiresInSeconds(), UserDto.Response.from(user));
    }

    @Transactional(readOnly = true)
    public UserDto.Response currentUser() {
        String username = CurrentUser.username();
        return userRepository.findByUsername(username)
                .map(UserDto.Response::from)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable : " + username));
    }

    @Transactional
    public void logout() {
        // JWT stateless : le client supprime son jeton ; on conserve seulement la trace de la déconnexion.
        auditService.log("LOGOUT", "User", null, "Déconnexion");
    }
}
