package astral_backend.dto;

import jakarta.validation.constraints.NotBlank;

public final class AuthDto {

    private AuthDto() {
    }

    public record LoginRequest(
            @NotBlank(message = "Le nom d'utilisateur est obligatoire") String username,
            @NotBlank(message = "Le mot de passe est obligatoire") String password
    ) {
    }

    public record TokenResponse(
            String accessToken,
            String tokenType,
            long expiresInSeconds,
            UserDto.Response user
    ) {
    }
}
