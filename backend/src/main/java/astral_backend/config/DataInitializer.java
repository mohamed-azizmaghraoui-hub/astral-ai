package astral_backend.config;

import astral_backend.entity.MaterialConsumption;
import astral_backend.entity.MovementType;
import astral_backend.entity.Product;
import astral_backend.entity.ProductDocument;
import astral_backend.entity.DocumentType;
import astral_backend.entity.ProductionBatch;
import astral_backend.entity.ProductionOrder;
import astral_backend.entity.ProductionStatus;
import astral_backend.entity.RawMaterial;
import astral_backend.entity.Role;
import astral_backend.entity.Stock;
import astral_backend.entity.StockMovement;
import astral_backend.entity.User;
import astral_backend.repository.MaterialConsumptionRepository;
import astral_backend.repository.ProductDocumentRepository;
import astral_backend.repository.ProductRepository;
import astral_backend.repository.ProductionBatchRepository;
import astral_backend.repository.ProductionOrderRepository;
import astral_backend.repository.RawMaterialRepository;
import astral_backend.repository.StockMovementRepository;
import astral_backend.repository.StockRepository;
import astral_backend.repository.UserRepository;
import astral_backend.service.StockService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Données de démonstration (fictives, plan §6.2) : comptes, produits PNT001-PNT005, matières premières,
 * stocks et 3 mois d'historique de production pour alimenter les dashboards BI.
 * Désactivable via astral.seed.enabled / demo-users / demo-data.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private static final BigDecimal[] RATIOS = {
            new BigDecimal("0.35"), new BigDecimal("0.15"), new BigDecimal("0.20"),
            new BigDecimal("0.01"), new BigDecimal("0.30")};

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final RawMaterialRepository materialRepository;
    private final ProductDocumentRepository documentRepository;
    private final StockRepository stockRepository;
    private final StockMovementRepository movementRepository;
    private final ProductionOrderRepository orderRepository;
    private final ProductionBatchRepository batchRepository;
    private final MaterialConsumptionRepository consumptionRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${astral.seed.enabled:true}")
    private boolean enabled;
    @Value("${astral.seed.demo-users:true}")
    private boolean demoUsers;
    @Value("${astral.seed.demo-data:true}")
    private boolean demoData;
    @Value("${astral.seed.admin-username:admin}")
    private String adminUsername;
    @Value("${astral.seed.admin-password:Admin@123}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        if (!enabled) {
            return;
        }
        seedUsers();
        if (demoData && productRepository.count() == 0 && materialRepository.count() == 0) {
            seedDemoData();
        }
    }

    // ------------------------------------------------------------------ utilisateurs

    private void seedUsers() {
        if (!userRepository.existsByUsername(adminUsername)) {
            createUser(adminUsername, "admin@astral.local", adminPassword, Role.ADMIN);
            log.warn("Compte administrateur '{}' créé : changer son mot de passe en dehors d'un environnement de démonstration.", adminUsername);
        }
        if (demoUsers) {
            if (!userRepository.existsByUsername("stock.manager")) {
                createUser("stock.manager", "stock@astral.local", "Stock@123", Role.STOCK_MANAGER);
            }
            if (!userRepository.existsByUsername("prod.manager")) {
                createUser("prod.manager", "prod@astral.local", "Prod@123", Role.PRODUCTION_MANAGER);
            }
        }
    }

    private void createUser(String username, String email, String rawPassword, Role role) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setRole(role);
        user.setActive(true);
        userRepository.save(user);
    }

    // ------------------------------------------------------------------ catalogue, stocks, historique

    private void seedDemoData() {
        LocalDate today = LocalDate.now();

        List<Product> products = new ArrayList<>();
        products.add(product("PNT001", "Peinture intérieure", "Intérieur", "Peinture murale mate pour intérieur."));
        products.add(product("PNT002", "Peinture extérieure", "Extérieur", "Peinture façade résistante aux intempéries."));
        products.add(product("PNT003", "Peinture acrylique", "Acrylique", "Peinture acrylique à base d'eau."));
        products.add(product("PNT004", "Peinture antirouille", "Métal", "Protection anticorrosion pour surfaces métalliques."));
        products.add(product("PNT005", "Peinture bois", "Bois", "Finition pour boiseries intérieures et extérieures."));
        for (Product p : products) {
            document(p);
        }

        List<RawMaterial> materials = new ArrayList<>();
        materials.add(material("MP001", "Résine acrylique", "Liant principal", "kg"));
        materials.add(material("MP002", "Pigment dioxyde de titane", "Pigment blanc", "kg"));
        materials.add(material("MP003", "Solvant", "Solvant de dilution", "L"));
        materials.add(material("MP004", "Additif anti-mousse", "Additif de formulation", "kg"));
        materials.add(material("MP005", "Charge minérale (carbonate de calcium)", "Charge de remplissage", "kg"));

        // Stocks initiaux (entrées dans le passé). PNT004, PNT005 et MP004 sont volontairement sous le seuil.
        LocalDateTime opening = today.minusMonths(4).withDayOfMonth(1).atTime(8, 0);
        int[] productInitial = {100, 100, 100, 50, 30};
        int[] productMinimum = {150, 150, 150, 80, 60};
        for (int i = 0; i < products.size(); i++) {
            Stock stock = stockOf(products.get(i), null, productMinimum[i]);
            move(stock, MovementType.IN, BigDecimal.valueOf(productInitial[i]), opening, "Stock initial");
        }
        int[] materialInitial = {6000, 3000, 4000, 140, 4000};
        int[] materialMinimum = {1500, 800, 1000, 120, 1000};
        for (int i = 0; i < materials.size(); i++) {
            Stock stock = stockOf(null, materials.get(i), materialMinimum[i]);
            move(stock, MovementType.IN, BigDecimal.valueOf(materialInitial[i]), opening, "Stock initial");
        }

        // Trois mois d'ordres terminés (production proche de 95 % du planifié).
        for (int m = 3; m >= 1; m--) {
            LocalDate base = today.minusMonths(m).withDayOfMonth(5);
            for (int i = 0; i < 3; i++) {
                LocalDate start = base.plusDays(i * 3L);
                BigDecimal planned = BigDecimal.valueOf(400L + 100L * i + 20L * (3 - m));
                ProductionOrder order = order(products.get(i), planned, start, ProductionStatus.COMPLETED);
                batch(order, planned.multiply(new BigDecimal("0.55")), start.plusDays(4), 1, materials);
                batch(order, planned.multiply(new BigDecimal("0.40")), start.plusDays(8), 2, materials);
                order.setEndDate(start.plusDays(9));
            }
        }

        // Mois courant : un ordre en cours (un lot déjà produit) et un ordre planifié.
        LocalDate monthStart = today.withDayOfMonth(1);
        ProductionOrder running = order(products.get(0), new BigDecimal("600"), monthStart, ProductionStatus.IN_PROGRESS);
        batch(running, new BigDecimal("250"), monthStart, 1, materials);
        order(products.get(1), new BigDecimal("500"), today.plusDays(3), ProductionStatus.PLANNED);

        log.info("Données de démonstration chargées : {} produits, {} matières premières.", products.size(), materials.size());
    }

    private Product product(String reference, String name, String category, String description) {
        Product p = new Product();
        p.setReference(reference);
        p.setName(name);
        p.setCategory(category);
        p.setDescription(description);
        p.setUnit("L");
        p.setActive(true);
        return productRepository.save(p);
    }

    private void document(Product product) {
        ProductDocument d = new ProductDocument();
        d.setProduct(product);
        d.setTitle("Fiche technique " + product.getReference());
        d.setFilePath("documents/product-datasheets/" + product.getReference() + ".pdf");
        d.setDocumentType(DocumentType.DATASHEET);
        documentRepository.save(d);
    }

    private RawMaterial material(String reference, String name, String description, String unit) {
        RawMaterial m = new RawMaterial();
        m.setReference(reference);
        m.setName(name);
        m.setDescription(description);
        m.setUnit(unit);
        return materialRepository.save(m);
    }

    private Stock stockOf(Product product, RawMaterial material, int minimum) {
        Stock s = new Stock();
        s.setProduct(product);
        s.setRawMaterial(material);
        s.setMinimumQuantity(BigDecimal.valueOf(minimum).setScale(3, RoundingMode.HALF_UP));
        s.setLocation(StockService.DEFAULT_LOCATION);
        return stockRepository.save(s);
    }

    private ProductionOrder order(Product product, BigDecimal planned, LocalDate start, ProductionStatus status) {
        ProductionOrder o = new ProductionOrder();
        o.setOrderNumber("TMP-" + System.nanoTime());
        o.setProduct(product);
        o.setPlannedQuantity(planned.setScale(3, RoundingMode.HALF_UP));
        o.setStatus(status);
        o.setStartDate(start);
        ProductionOrder saved = orderRepository.saveAndFlush(o);
        saved.setOrderNumber(String.format("AST-ORD-%d-%03d", start.getYear(), saved.getId()));
        return saved;
    }

    /** Lot + entrée du produit fini + consommations proportionnelles des 5 matières (sorties de stock). */
    private void batch(ProductionOrder order, BigDecimal quantity, LocalDate date, int index, List<RawMaterial> materials) {
        BigDecimal produced = quantity.setScale(3, RoundingMode.HALF_UP);
        ProductionBatch b = new ProductionBatch();
        b.setProductionOrder(order);
        b.setBatchNumber(order.getOrderNumber() + "-L" + String.format("%02d", index));
        b.setProducedQuantity(produced);
        b.setProductionDate(date);
        ProductionBatch saved = batchRepository.save(b);

        LocalDateTime when = date.atTime(15, 0);
        Stock productStock = stockRepository.findByProductId(order.getProduct().getId()).orElseThrow();
        move(productStock, MovementType.IN, produced, when, "Production lot " + saved.getBatchNumber());

        for (int i = 0; i < materials.size(); i++) {
            RawMaterial material = materials.get(i);
            BigDecimal consumed = produced.multiply(RATIOS[i]).setScale(3, RoundingMode.HALF_UP);
            MaterialConsumption c = new MaterialConsumption();
            c.setBatch(saved);
            c.setRawMaterial(material);
            c.setQuantityConsumed(consumed);
            consumptionRepository.save(c);
            Stock materialStock = stockRepository.findByRawMaterialId(material.getId()).orElseThrow();
            move(materialStock, MovementType.OUT, consumed, when, "Consommation lot " + saved.getBatchNumber());
        }
    }

    private void move(Stock stock, MovementType type, BigDecimal quantity, LocalDateTime when, String description) {
        BigDecimal qty = quantity.setScale(3, RoundingMode.HALF_UP);
        stock.setQuantity(type == MovementType.IN ? stock.getQuantity().add(qty) : stock.getQuantity().subtract(qty));
        stockRepository.save(stock);
        StockMovement m = new StockMovement();
        m.setStock(stock);
        m.setMovementType(type);
        m.setQuantity(qty);
        m.setMovementDate(when);
        m.setDescription(description);
        movementRepository.save(m);
    }
}
