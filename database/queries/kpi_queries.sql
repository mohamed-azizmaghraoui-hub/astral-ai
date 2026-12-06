
-- =====================================================
-- Astral AI - Requêtes KPI
-- Base de données : astral_ai_db
-- =====================================================

-- 1. Nombre total de produits
SELECT COUNT(*) AS total_products
FROM products
WHERE active = TRUE;

-- 2. Nombre total de matières premières
SELECT COUNT(*) AS total_raw_materials
FROM raw_materials;

-- 3. Quantité totale en stock
SELECT SUM(quantity) AS total_stock_quantity
FROM stocks;

-- 4. Nombre de stocks en alerte
SELECT COUNT(*) AS low_stock_count
FROM v_low_stock;

-- 5. Liste des produits et matières en alerte
SELECT *
FROM v_low_stock
ORDER BY quantity ASC;

-- 6. Mouvements d'entrée et de sortie
SELECT
    movement_type,
    COUNT(*) AS total_movements,
    SUM(quantity) AS total_quantity
FROM stock_movements
GROUP BY movement_type;

-- 7. Nombre de commandes par statut
SELECT
    status,
    COUNT(*) AS total_orders
FROM production_orders
GROUP BY status;

-- 8. Quantité totale produite
SELECT SUM(produced_quantity) AS total_produced
FROM production_batches;

-- 9. Consommation par matière première
SELECT
    r.name AS raw_material,
    r.unit,
    SUM(mc.quantity_consumed) AS total_consumed
FROM material_consumptions mc
JOIN raw_materials r
    ON r.id = mc.raw_material_id
GROUP BY r.id, r.name, r.unit
ORDER BY total_consumed DESC;

-- 10. Évolution des mouvements par mois
SELECT
    DATE_TRUNC('month', movement_date) AS month,
    movement_type,
    SUM(quantity) AS total_quantity
FROM stock_movements
GROUP BY month, movement_type
ORDER BY month;
