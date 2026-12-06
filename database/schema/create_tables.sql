-- ============================================================
-- Astral AI - Schéma relationnel (J4)  |  Base : astral_ai_db
-- PostgreSQL 14+
-- ============================================================

-- ---------- Utilisateurs ----------
CREATE TABLE users (
    id          BIGSERIAL PRIMARY KEY,
    username    VARCHAR(50)  NOT NULL UNIQUE,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,              -- hash BCrypt, jamais en clair
    role        VARCHAR(30)  NOT NULL
                CHECK (role IN ('ADMIN', 'STOCK_MANAGER', 'PRODUCTION_MANAGER')),
    active      BOOLEAN      NOT NULL DEFAULT TRUE, -- "compte actif" (séquence 1)
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------- Produits et matières premières ----------
CREATE TABLE products (
    id          BIGSERIAL PRIMARY KEY,
    reference   VARCHAR(30)  NOT NULL UNIQUE,
    name        VARCHAR(150) NOT NULL,
    category    VARCHAR(80),
    description TEXT,
    unit        VARCHAR(20)  NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE raw_materials (
    id          BIGSERIAL PRIMARY KEY,
    reference   VARCHAR(30)  NOT NULL UNIQUE,
    name        VARCHAR(150) NOT NULL,
    description TEXT,
    unit        VARCHAR(20)  NOT NULL
);

CREATE TABLE product_documents (
    id            BIGSERIAL PRIMARY KEY,
    product_id    BIGINT       NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    title         VARCHAR(200) NOT NULL,
    file_path     VARCHAR(500) NOT NULL,
    document_type VARCHAR(20)  NOT NULL DEFAULT 'OTHER'
                  CHECK (document_type IN ('DATASHEET', 'OTHER'))
);

-- ---------- Stocks ----------
-- Un stock est rattaché à un produit OU à une matière première, jamais aux deux.
CREATE TABLE stocks (
    id               BIGSERIAL PRIMARY KEY,
    product_id       BIGINT REFERENCES products(id),
    raw_material_id  BIGINT REFERENCES raw_materials(id),
    quantity         NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    minimum_quantity NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (minimum_quantity >= 0),
    location         VARCHAR(100),
    CONSTRAINT chk_stock_target
        CHECK (num_nonnulls(product_id, raw_material_id) = 1),
    CONSTRAINT uq_stock_product      UNIQUE (product_id),       -- 1 stock par produit
    CONSTRAINT uq_stock_raw_material UNIQUE (raw_material_id)   -- 1 stock par matière
);

CREATE TABLE stock_movements (
    id             BIGSERIAL PRIMARY KEY,
    stock_id       BIGINT        NOT NULL REFERENCES stocks(id),
    movement_type  VARCHAR(3)    NOT NULL CHECK (movement_type IN ('IN', 'OUT')),
    quantity       NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    movement_date  TIMESTAMP     NOT NULL DEFAULT NOW(),
    description    VARCHAR(255),
    created_by     BIGINT        REFERENCES users(id)           -- traçabilité (activité)
);

-- ---------- Production ----------
CREATE TABLE production_orders (
    id               BIGSERIAL PRIMARY KEY,
    order_number     VARCHAR(30)   NOT NULL UNIQUE,
    product_id       BIGINT        NOT NULL REFERENCES products(id),
    planned_quantity NUMERIC(14,3) NOT NULL CHECK (planned_quantity > 0),
    status           VARCHAR(20)   NOT NULL DEFAULT 'PLANNED'
                     CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    start_date       DATE,
    end_date         DATE,
    CONSTRAINT chk_order_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE production_batches (
    id                  BIGSERIAL PRIMARY KEY,
    batch_number        VARCHAR(30)   NOT NULL UNIQUE,
    production_order_id BIGINT        NOT NULL REFERENCES production_orders(id),
    produced_quantity   NUMERIC(14,3) NOT NULL CHECK (produced_quantity > 0),
    production_date     DATE          NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE material_consumptions (
    id                BIGSERIAL PRIMARY KEY,
    batch_id          BIGINT        NOT NULL REFERENCES production_batches(id) ON DELETE CASCADE,
    raw_material_id   BIGINT        NOT NULL REFERENCES raw_materials(id),
    quantity_consumed NUMERIC(14,3) NOT NULL CHECK (quantity_consumed > 0),
    CONSTRAINT uq_consumption UNIQUE (batch_id, raw_material_id)
);

-- ---------- Chatbot ----------
CREATE TABLE chat_conversations (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT    NOT NULL REFERENCES users(id),
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE chat_messages (
    id               BIGSERIAL PRIMARY KEY,
    conversation_id  BIGINT      NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    sender           VARCHAR(10) NOT NULL CHECK (sender IN ('USER', 'ASSISTANT')),
    content          TEXT        NOT NULL,
    sent_at          TIMESTAMP   NOT NULL DEFAULT NOW()
);

-- ---------- Index (clés étrangères et filtres fréquents) ----------
CREATE INDEX idx_movements_stock_date ON stock_movements (stock_id, movement_date DESC);
CREATE INDEX idx_orders_product       ON production_orders (product_id);
CREATE INDEX idx_orders_status        ON production_orders (status);
CREATE INDEX idx_batches_order        ON production_batches (production_order_id);
CREATE INDEX idx_consumptions_material ON material_consumptions (raw_material_id);
CREATE INDEX idx_documents_product    ON product_documents (product_id);
CREATE INDEX idx_conversations_user   ON chat_conversations (user_id);
CREATE INDEX idx_messages_conversation ON chat_messages (conversation_id, sent_at);

-- ---------- Vue pour le KPI "produits en alerte" (BI / chatbot) ----------
CREATE VIEW v_low_stock AS
SELECT s.id AS stock_id,
       COALESCE(p.reference, r.reference) AS reference,
       COALESCE(p.name, r.name)           AS name,
       s.quantity, s.minimum_quantity
FROM stocks s
LEFT JOIN products p       ON p.id = s.product_id
LEFT JOIN raw_materials r  ON r.id = s.raw_material_id
WHERE s.quantity <= s.minimum_quantity;