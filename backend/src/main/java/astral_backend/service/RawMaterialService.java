package astral_backend.service;

import astral_backend.dto.RawMaterialDto;
import astral_backend.entity.RawMaterial;
import astral_backend.exception.BusinessRuleException;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.MaterialConsumptionRepository;
import astral_backend.repository.RawMaterialRepository;
import astral_backend.repository.StockMovementRepository;
import astral_backend.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RawMaterialService {

    private final RawMaterialRepository materialRepository;
    private final StockRepository stockRepository;
    private final StockMovementRepository movementRepository;
    private final MaterialConsumptionRepository consumptionRepository;
    private final StockService stockService;
    private final AuditService auditService;

    public List<RawMaterialDto.Response> list(String search) {
        String needle = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return materialRepository.findAll().stream()
                .filter(m -> needle.isEmpty()
                        || m.getReference().toLowerCase(Locale.ROOT).contains(needle)
                        || m.getName().toLowerCase(Locale.ROOT).contains(needle))
                .sorted(Comparator.comparing(RawMaterial::getReference))
                .map(RawMaterialDto.Response::from)
                .toList();
    }

    public RawMaterialDto.Response get(Long id) {
        return RawMaterialDto.Response.from(find(id));
    }

    @Transactional
    public RawMaterialDto.Response create(RawMaterialDto.Request request) {
        String reference = request.reference().trim().toUpperCase(Locale.ROOT);
        if (materialRepository.existsByReference(reference)) {
            throw new BusinessRuleException("La référence matière première " + reference + " existe déjà");
        }
        RawMaterial material = new RawMaterial();
        apply(material, request, reference);
        RawMaterial saved = materialRepository.save(material);
        stockService.createForRawMaterial(saved);
        auditService.log("RAW_MATERIAL_CREATED", "RawMaterial", saved.getId(), saved.getReference() + " - " + saved.getName());
        return RawMaterialDto.Response.from(saved);
    }

    @Transactional
    public RawMaterialDto.Response update(Long id, RawMaterialDto.Request request) {
        RawMaterial material = find(id);
        String reference = request.reference().trim().toUpperCase(Locale.ROOT);
        if (!reference.equals(material.getReference()) && materialRepository.existsByReference(reference)) {
            throw new BusinessRuleException("La référence matière première " + reference + " existe déjà");
        }
        apply(material, request, reference);
        RawMaterial saved = materialRepository.save(material);
        auditService.log("RAW_MATERIAL_UPDATED", "RawMaterial", id, saved.getReference());
        return RawMaterialDto.Response.from(saved);
    }

    /** Suppression refusée dès que la matière a un historique (consommation ou mouvement de stock). */
    @Transactional
    public void delete(Long id) {
        RawMaterial material = find(id);
        if (consumptionRepository.existsByRawMaterialId(id)) {
            throw new BusinessRuleException("Suppression impossible : la matière " + material.getReference()
                    + " est utilisée dans des consommations de production");
        }
        stockRepository.findByRawMaterialId(id).ifPresent(stock -> {
            if (movementRepository.existsByStockId(stock.getId())) {
                throw new BusinessRuleException("Suppression impossible : la matière " + material.getReference()
                        + " possède un historique de mouvements de stock");
            }
            stockRepository.delete(stock);
        });
        materialRepository.delete(material);
        auditService.log("RAW_MATERIAL_DELETED", "RawMaterial", id, material.getReference());
    }

    private RawMaterial find(Long id) {
        return materialRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Matière première", id));
    }

    private static void apply(RawMaterial material, RawMaterialDto.Request r, String reference) {
        material.setReference(reference);
        material.setName(r.name().trim());
        material.setDescription(r.description() == null || r.description().isBlank() ? null : r.description().trim());
        material.setUnit(r.unit().trim());
    }
}
