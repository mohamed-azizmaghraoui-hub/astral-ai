
-- ============================================================
-- ASTRAL AI
-- Jeu de données de démonstration
-- Société Tunisienne des Peintures ASTRAL
-- PostgreSQL 17
--
-- IMPORTANT :
-- A exécuter sur des tables vides.
-- Toutes les quantités sont fictives.
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- 1. UTILISATEURS
-- Mot de passe de démonstration : Demo@1234
-- Hash BCrypt compatible avec pgcrypto
-- ============================================================

INSERT INTO users
(id, username, email, password, role, active, created_at)
VALUES
(1, 'admin', 'admin@astral-ai.tn',
 crypt('Demo@1234', gen_salt('bf', 12)),
 'ADMIN', TRUE, '2026-01-05 09:00:00'),

(2, 'stock_manager', 'stock@astral-ai.tn',
 crypt('Demo@1234', gen_salt('bf', 12)),
 'STOCK_MANAGER', TRUE, '2026-01-06 09:00:00'),

(3, 'production_manager', 'production@astral-ai.tn',
 crypt('Demo@1234', gen_salt('bf', 12)),
 'PRODUCTION_MANAGER', TRUE, '2026-01-07 09:00:00');


-- ============================================================
-- 2. PRODUITS FINIS
-- Produits commerciaux Astral
-- Unité : seau
-- ============================================================

INSERT INTO products
(id, reference, name, category, description, unit, active)
VALUES
(1, 'AST-AQU-MAT', 'Aquastral Mat',
 'Peinture intérieure',
 'Peinture mate pour décoration intérieure',
 'seau', TRUE),

(2, 'AST-AQU-SAT', 'Aquastral Satin',
 'Peinture intérieure',
 'Peinture satinée à film élastique',
 'seau', TRUE),

(3, 'AST-EXT-001', 'Astralatex Extérieur',
 'Peinture extérieure',
 'Peinture extérieure mate à base d eau',
 'seau', TRUE),

(4, 'AST-LAK-001', 'Lakalo',
 'Peinture laquée',
 'Peinture laque à base d eau',
 'seau', TRUE),

(5, 'AST-REX-001', 'Rexomat',
 'Peinture décorative',
 'Peinture laquée mate à base de solvant',
 'seau', TRUE),

(6, 'AST-CEL-001', 'Celluc',
 'Peinture laquée',
 'Peinture laquée brillante',
 'seau', TRUE);


-- ============================================================
-- 3. MATIERES PREMIERES
-- Matières génériques de simulation
-- ============================================================

INSERT INTO raw_materials
(id, reference, name, description, unit)
VALUES
(1, 'MP-RES-001', 'Résine acrylique',
 'Liant utilisé dans des peintures en phase aqueuse',
 'kg'),

(2, 'MP-PIG-001', 'Pigment blanc',
 'Pigment pour coloration et opacité',
 'kg'),

(3, 'MP-CAR-001', 'Carbonate de calcium',
 'Charge minérale de formulation',
 'kg'),

(4, 'MP-EAU-001', 'Eau industrielle',
 'Eau utilisée dans les procédés de fabrication',
 'litre'),

(5, 'MP-ADD-001', 'Additifs',
 'Additifs génériques de formulation',
 'kg'),

(6, 'MP-SOL-001', 'Solvant',
 'Solvant pour produits concernés',
 'litre'),

(7, 'MP-EMB-001', 'Seau plastique',
 'Emballage pour peinture',
 'unite'),

(8, 'MP-COU-001', 'Couvercle plastique',
 'Couvercle des seaux de peinture',
 'unite'),

(9, 'MP-ETI-001', 'Etiquette',
 'Etiquette commerciale des produits',
 'unite');


-- ============================================================
-- 4. DOCUMENTS PRODUITS
-- Chemins fictifs : ajouter les vrais fichiers si disponibles
-- ============================================================

INSERT INTO product_documents
(id, product_id, title, file_path, document_type)
VALUES
(1, 1, 'Fiche technique Aquastral Mat',
 'documents/fiches/Aquastral_Mat.pdf', 'DATASHEET'),

(2, 2, 'Fiche technique Aquastral Satin',
 'documents/fiches/Aquastral_Satin.pdf', 'DATASHEET'),

(3, 3, 'Fiche technique Astralatex Exterieur',
 'documents/fiches/Astralatex_Exterieur.pdf', 'DATASHEET'),

(4, 4, 'Fiche technique Lakalo',
 'documents/fiches/Lakalo.pdf', 'DATASHEET'),

(5, 5, 'Fiche technique Rexomat',
 'documents/fiches/Rexomat.pdf', 'DATASHEET'),

(6, 6, 'Fiche technique Celluc',
 'documents/fiches/Celluc.pdf', 'DATASHEET');


-- ============================================================
-- 5. STOCKS
-- Produits finis + matières premières
-- Valeurs fictives au 06/12/2026
-- ============================================================

INSERT INTO stocks
(id, product_id, raw_material_id, quantity, minimum_quantity, location)
VALUES

-- Stocks produits finis
(1, 1, NULL, 450, 100, 'Entrepot produits finis A'),
(2, 2, NULL, 85, 100, 'Entrepot produits finis A'),
(3, 3, NULL, 220, 80, 'Entrepot produits finis B'),
(4, 4, NULL, 60, 75, 'Entrepot produits finis B'),
(5, 5, NULL, 140, 50, 'Entrepot produits finis C'),
(6, 6, NULL, 35, 50, 'Entrepot produits finis C'),

-- Stocks matières premières
(7, NULL, 1, 2500, 500, 'Magasin matieres premieres A'),
(8, NULL, 2, 800, 200, 'Magasin matieres premieres A'),
(9, NULL, 3, 3500, 1000, 'Magasin matieres premieres B'),
(10, NULL, 4, 1200, 300, 'Magasin matieres premieres B'),
(11, NULL, 5, 180, 200, 'Magasin additifs'),
(12, NULL, 6, 600, 150, 'Magasin solvants'),
(13, NULL, 7, 900, 200, 'Magasin emballages'),
(14, NULL, 8, 850, 200, 'Magasin emballages'),
(15, NULL, 9, 120, 150, 'Magasin emballages');


-- ============================================================
-- 6. MOUVEMENTS DE STOCK
-- IN = Entrée
-- OUT = Sortie
-- ============================================================

INSERT INTO stock_movements
(id, stock_id, movement_type, quantity, movement_date, description, created_by)
VALUES

-- Entrées de produits finis
(1, 1, 'IN', 200, '2026-10-01 09:00:00',
 'Réception production Aquastral Mat', 2),

(2, 3, 'IN', 100, '2026-10-03 10:00:00',
 'Réception production Astralatex Extérieur', 2),

(3, 5, 'IN', 80, '2026-10-05 11:00:00',
 'Réception production Rexomat', 2),

-- Sorties de produits finis
(4, 1, 'OUT', 50, '2026-10-08 14:00:00',
 'Expédition client Aquastral Mat', 2),

(5, 2, 'OUT', 40, '2026-10-10 09:30:00',
 'Expédition client Aquastral Satin', 2),

(6, 4, 'OUT', 25, '2026-10-12 13:00:00',
 'Commande distributeur Lakalo', 2),

-- Entrées matières premières
(7, 7, 'IN', 1000, '2026-10-15 08:30:00',
 'Réception fournisseur résine', 2),

(8, 8, 'IN', 500, '2026-10-17 10:00:00',
 'Réception fournisseur pigments', 2),

(9, 13, 'IN', 500, '2026-10-19 11:00:00',
 'Réception emballages plastiques', 2),

-- Sorties matières premières
(10, 9, 'OUT', 300, '2026-10-20 09:00:00',
 'Consommation pour production', 3),

(11, 10, 'OUT', 150, '2026-10-22 14:00:00',
 'Consommation eau industrielle', 3),

(12, 11, 'OUT', 40, '2026-10-25 15:00:00',
 'Consommation additifs', 3),

(13, 6, 'OUT', 50, '2026-11-02 10:00:00',
 'Consommation solvant', 3),

(14, 15, 'OUT', 30, '2026-11-04 11:00:00',
 'Consommation etiquettes', 3);


-- ============================================================
-- 7. ORDRES DE PRODUCTION
-- ============================================================

INSERT INTO production_orders
(id, order_number, product_id, planned_quantity, status, start_date, end_date)
VALUES

(1, 'AST-ORD-2026-001', 1, 500,
 'COMPLETED', '2026-10-01', '2026-10-08'),

(2, 'AST-ORD-2026-002', 2, 300,
 'IN_PROGRESS', '2026-11-01', NULL),

(3, 'AST-ORD-2026-003', 3, 400,
 'PLANNED', NULL, NULL),

(4, 'AST-ORD-2026-004', 4, 250,
 'COMPLETED', '2026-10-10', '2026-10-20'),

(5, 'AST-ORD-2026-005', 5, 200,
 'IN_PROGRESS', '2026-11-10', NULL),

(6, 'AST-ORD-2026-006', 6, 150,
 'PLANNED', NULL, NULL);


-- ============================================================
-- 8. LOTS DE PRODUCTION
-- ============================================================

INSERT INTO production_batches
(id, batch_number, production_order_id, produced_quantity, production_date)
VALUES

(1, 'AST-LOT-2026-001', 1, 200, '2026-10-05'),

(2, 'AST-LOT-2026-002', 1, 300, '2026-10-08'),

(3, 'AST-LOT-2026-003', 2, 85, '2026-11-10'),

(4, 'AST-LOT-2026-004', 4, 250, '2026-10-20'),

(5, 'AST-LOT-2026-005', 5, 100, '2026-11-20');


-- ============================================================
-- 9. CONSOMMATION DES MATIERES PREMIERES
-- Valeurs fictives de simulation, pas des recettes Astral.
-- ============================================================

INSERT INTO material_consumptions
(id, batch_id, raw_material_id, quantity_consumed)
VALUES

-- Lot Aquastral Mat
(1, 1, 1, 250),
(2, 1, 2, 80),
(3, 1, 3, 350),
(4, 1, 4, 120),
(5, 1, 5, 15),
(6, 1, 7, 200),
(7, 1, 8, 200),
(8, 1, 9, 200),

-- Deuxième lot Aquastral Mat
(9, 2, 1, 350),
(10, 2, 2, 100),
(11, 2, 3, 450),
(12, 2, 4, 180),

-- Lot Aquastral Satin
(13, 3, 1, 150),
(14, 3, 2, 50),
(15, 3, 3, 200),
(16, 3, 5, 10),

-- Lot Lakalo
(17, 4, 1, 200),
(18, 4, 2, 75),
(19, 4, 6, 50),
(20, 4, 7, 250),

-- Lot Rexomat
(21, 5, 1, 100),
(22, 5, 2, 40),
(23, 5, 6, 30);


-- ============================================================
-- 10. CONVERSATIONS ASTRAL AI
-- ============================================================

INSERT INTO chat_conversations
(id, user_id, created_at)
VALUES

(1, 2, '2026-11-20 09:00:00'),

(2, 3, '2026-11-21 10:00:00'),

(3, 1, '2026-11-22 14:00:00');


-- ============================================================
-- 11. MESSAGES ASTRAL AI
-- ============================================================

INSERT INTO chat_messages
(id, conversation_id, sender, content, sent_at)
VALUES

(1, 1, 'USER',
 'Quels produits sont sous le seuil minimum ?',
 '2026-11-20 09:01:00'),

(2, 1, 'ASSISTANT',
 'Aquastral Satin, Lakalo et Celluc sont sous leur seuil minimum dans les données de démonstration.',
 '2026-11-20 09:01:10'),

(3, 2, 'USER',
 'Combien de lots de production sont enregistrés ?',
 '2026-11-21 10:05:00'),

(4, 2, 'ASSISTANT',
 'Cinq lots de production sont enregistrés dans la base de démonstration.',
 '2026-11-21 10:05:10'),

(5, 3, 'USER',
 'Quels sont les mouvements de stock les plus récents ?',
 '2026-11-22 14:00:00'),

(6, 3, 'ASSISTANT',
 'Consultez la table stock_movements pour analyser les dernières entrées et sorties.',
 '2026-11-22 14:00:10');


-- ============================================================
-- 12. SYNCHRONISATION DES SEQUENCES BIGSERIAL
-- Important après insertion avec des IDs explicites
-- ============================================================

SELECT setval(pg_get_serial_sequence('users', 'id'),
              (SELECT MAX(id) FROM users), TRUE);

SELECT setval(pg_get_serial_sequence('products', 'id'),
              (SELECT MAX(id) FROM products), TRUE);

SELECT setval(pg_get_serial_sequence('raw_materials', 'id'),
              (SELECT MAX(id) FROM raw_materials), TRUE);

SELECT setval(pg_get_serial_sequence('product_documents', 'id'),
              (SELECT MAX(id) FROM product_documents), TRUE);

SELECT setval(pg_get_serial_sequence('stocks', 'id'),
              (SELECT MAX(id) FROM stocks), TRUE);

SELECT setval(pg_get_serial_sequence('stock_movements', 'id'),
              (SELECT MAX(id) FROM stock_movements), TRUE);

SELECT setval(pg_get_serial_sequence('production_orders', 'id'),
              (SELECT MAX(id) FROM production_orders), TRUE);

SELECT setval(pg_get_serial_sequence('production_batches', 'id'),
              (SELECT MAX(id) FROM production_batches), TRUE);

SELECT setval(pg_get_serial_sequence('material_consumptions', 'id'),
              (SELECT MAX(id) FROM material_consumptions), TRUE);

SELECT setval(pg_get_serial_sequence('chat_conversations', 'id'),
              (SELECT MAX(id) FROM chat_conversations), TRUE);

SELECT setval(pg_get_serial_sequence('chat_messages', 'id'),
              (SELECT MAX(id) FROM chat_messages), TRUE);

COMMIT;
