package astral_backend.dto;

import astral_backend.entity.Role;
import astral_backend.entity.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class UserDto {

    private UserDto() {
    }

    public record CreateRequest(
            @NotBlank(message = "Le nom d'utilisateur est obligatoire")
            @Size(min = 3, max = 50, message = "Le nom d'utilisateur doit contenir entre 3 et 50 caractères")
            String username,
            @NotBlank(message = "L'email est obligatoire")
            @Email(message = "Email invalide")
            @Size(max = 120)
            String email,
            @NotBlank(message = "Le mot de passe est obligatoire")
            @Size(min = 8, max = 100, message = "Le mot de passe doit contenir au moins 8 caractères")
            String password,
            @NotNull(message = "Le rôle est obligatoire")
            Role role
    ) {
    }

    /** Tous les champs sont optionnels : seuls ceux fournis sont modifiés. */
    public record UpdateRequest(
            @Email(message = "Email invalide")
            @Size(max = 120)
            String email,
            Role role,
            Boolean active,
            @Size(min = 8, max = 100, message = "Le mot de passe doit contenir au moins 8 caractères")
            String password
    ) {
    }

    public record Response(
            Long id,
            String username,
            String email,
            Role role,
            boolean active,
            LocalDateTime createdAt
    ) {
        public static Response from(User u) {
            return new Response(u.getId(), u.getUsername(), u.getEmail(), u.getRole(), u.isActive(), u.getCreatedAt());
        }
    }
}
