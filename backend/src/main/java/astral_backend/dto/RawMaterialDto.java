package astral_backend.dto;

import astral_backend.entity.RawMaterial;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class RawMaterialDto {

    private RawMaterialDto() {
    }

    public record Request(
            @NotBlank(message = "La référence est obligatoire")
            @Size(max = 50, message = "La référence ne doit pas dépasser 50 caractères")
            String reference,
            @NotBlank(message = "Le nom est obligatoire")
            @Size(max = 150, message = "Le nom ne doit pas dépasser 150 caractères")
            String name,
            @Size(max = 1000) String description,
            @NotBlank(message = "L'unité est obligatoire")
            @Size(max = 20) String unit
    ) {
    }

    public record Response(
            Long id,
            String reference,
            String name,
            String description,
            String unit
    ) {
        public static Response from(RawMaterial m) {
            return new Response(m.getId(), m.getReference(), m.getName(), m.getDescription(), m.getUnit());
        }
    }
}
