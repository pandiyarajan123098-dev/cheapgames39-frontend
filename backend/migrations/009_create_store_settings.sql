-- Create store_settings table
CREATE TABLE IF NOT EXISTS store_settings (
    id INTEGER PRIMARY KEY,
    store_name VARCHAR(255) DEFAULT 'CG39 Game Store',
    whatsapp_support VARCHAR(100) DEFAULT '+91 6379490178',
    upi_id VARCHAR(255) DEFAULT 'pandiyarajan39@ptyes',
    upi_qr_url TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed default settings
INSERT INTO store_settings (id, store_name, whatsapp_support, upi_id, upi_qr_url)
VALUES (1, 'CG39 Game Store', '+91 6379490178', 'pandiyarajan39@ptyes', NULL)
ON CONFLICT (id) DO NOTHING;
