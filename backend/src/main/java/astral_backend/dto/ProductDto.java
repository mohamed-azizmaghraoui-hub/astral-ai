package astral_backend.dto;

import astral_backend.entity.DocumentType;
import astral_backend.entity.Product;
import astral_backend.entity.ProductDocument;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class ProductDto {

    private ProductDto() {
    }

    public record Request(
            @NotBlank(message = "La référence est obligatoire")
            @Size(max = 50, message = "La référence ne doit pas dépasser 50 caractères")
            String reference,
            @NotBlank(message = "Le nom est obligatoire")
            @Size(max = 150, message = "Le nom ne doit pas dépasser 150 caractères")
            String name,
            @Size(max = 100) String category,
            @Size(max = 1000) String description,
            @NotBlank(message = "L'unité est obligatoire")
            @Size(max = 20) String unit
    ) {
    }

    public record Response(
            Long id,
            String reference,
            String name,
            String category,
            String description,
            String unit,
            boolean active
    ) {
        public static Response from(Product p) {
            return new Response(p.getId(), p.getReference(), p.getName(), p.getCategory(),
                    p.getDescription(), p.getUnit(), p.isActive());
        }
    }

    public record DocumentRequest(
            @NotBlank(message = "Le titre est obligatoire") @Size(max = 200) String title,
            @NotBlank(message = "Le chemin du fichier est obligatoire") @Size(max = 500) String filePath,
            @NotNull(message = "Le type de document est obligatoire") DocumentType documentType
    ) {
    }

    public record DocumentResponse(
            Long id,
            Long productId,
            String title,
            String filePath,
            DocumentType documentType
    ) {
        public static DocumentResponse from(ProductDocument d) {
            return new DocumentResponse(d.getId(), d.getProduct().getId(), d.getTitle(), d.getFilePath(), d.getDocumentType());
        }
    }
}
