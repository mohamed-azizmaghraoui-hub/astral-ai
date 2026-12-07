package astral_backend.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * Stock rattaché soit à un produit fini, soit à une matière première (jamais aux deux).
 */
@Entity
@Table(name = "stocks")
@Getter
@Setter
@NoArgsConstructor
public class Stock {

    public static final String TYPE_PRODUCT = "PRODUCT";
    public static final String TYPE_RAW_MATERIAL = "RAW_MATERIAL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", unique = true)
    private Product product;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "raw_material_id", unique = true)
    private RawMaterial rawMaterial;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantity = BigDecimal.ZERO;

    @Column(name = "minimum_quantity", nullable = false, precision = 14, scale = 3)
    private BigDecimal minimumQuantity = BigDecimal.ZERO;

    @Column(length = 100)
    private String location;

    public String getItemType() {
        return product != null ? TYPE_PRODUCT : TYPE_RAW_MATERIAL;
    }

    public Long getItemId() {
        return product != null ? product.getId() : rawMaterial.getId();
    }

    public String getItemReference() {
        return product != null ? product.getReference() : rawMaterial.getReference();
    }

    public String getItemName() {
        return product != null ? product.getName() : rawMaterial.getName();
    }

    public String getItemCategory() {
        return product != null ? product.getCategory() : null;
    }

    public String getItemUnit() {
        return product != null ? product.getUnit() : rawMaterial.getUnit();
    }

    /** Stock faible : quantité inférieure ou égale au seuil minimum (définition des KPI, plan §7). */
    public boolean isLow() {
        return quantity.compareTo(minimumQuantity) <= 0;
    }
}
