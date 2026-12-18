-- CG39 HIGH CONCURRENCY ATOMIC ORDER CREATION
-- Safe, idempotent SQL script to create the atomic order creation function.
-- Run this in Supabase Dashboard SQL Editor: https://supabase.com/dashboard/project/_/sql

CREATE OR REPLACE FUNCTION create_order_atomic(
  p_user_id UUID,
  p_billing_name TEXT,
  p_billing_email TEXT,
  p_billing_phone TEXT,
  p_billing_address TEXT,
  p_billing_city TEXT,
  p_billing_zip TEXT,
  p_idempotency_key UUID,
  p_items JSONB
) RETURNS JSONB AS $$
DECLARE
  v_order_id UUID;
  v_total_price NUMERIC(10, 2) := 0;
  v_game_id UUID;
  v_qty INT;
  v_game_price NUMERIC(10, 2);
  v_in_stock BOOLEAN;
  v_game_title VARCHAR(255);
  v_item RECORD;
  v_result JSONB;
BEGIN
  -- 1. Check idempotency first
  IF p_idempotency_key IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', o.id,
      'user_id', o.user_id,
      'billing_name', o.billing_name,
      'billing_email', o.billing_email,
      'billing_phone', o.billing_phone,
      'billing_address', o.billing_address,
      'billing_city', o.billing_city,
      'billing_zip', o.billing_zip,
      'total_price', o.total_price,
      'status', o.status,
      'idempotency_key', o.idempotency_key,
      'created_at', o.created_at,
      'order_items', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', oi.id,
            'order_id', oi.order_id,
            'game_id', oi.game_id,
            'quantity', oi.quantity,
            'price', oi.price,
            'games', jsonb_build_object(
              'id', g.id,
              'title', g.title,
              'price', g.price,
              'image_url', g.image_url
            )
          )
        )
        FROM order_items oi
        JOIN games g ON g.id = oi.game_id
        WHERE oi.order_id = o.id
      )
    ) INTO v_result
    FROM orders o
    WHERE o.idempotency_key = p_idempotency_key
      AND o.user_id = p_user_id;

    IF v_result IS NOT NULL THEN
      RETURN v_result;
    END IF;
  END IF;

  -- 2. Validate input variables
  IF p_billing_name IS NULL OR length(trim(p_billing_name)) < 2 THEN
    RAISE EXCEPTION 'Invalid billing name';
  END IF;
  IF p_billing_email IS NULL OR p_billing_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Invalid billing email';
  END IF;
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- 3. Calculate total and check validity of items
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(game_id UUID, quantity INT) LOOP
    IF v_item.game_id IS NULL THEN
      RAISE EXCEPTION 'Invalid game ID in order';
    END IF;
    IF v_item.quantity IS NULL OR v_item.quantity < 1 OR v_item.quantity > 5 THEN
      RAISE EXCEPTION 'Quantity must be between 1 and 5';
    END IF;

    -- Fetch price & stock status from database with locking to prevent concurrency changes during transaction
    SELECT price, in_stock, title INTO v_game_price, v_in_stock, v_game_title
    FROM games
    WHERE id = v_item.game_id
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Game not found: %', v_item.game_id;
    END IF;
    IF v_in_stock = FALSE THEN
      RAISE EXCEPTION 'Game is out of stock: %', v_game_title;
    END IF;
    IF v_game_price IS NULL OR v_game_price <= 0 THEN
      RAISE EXCEPTION 'Invalid price for game: %', v_game_title;
    END IF;

    v_total_price := v_total_price + (v_game_price * v_item.quantity);
  END LOOP;

  -- Round total price to 2 decimal places
  v_total_price := round(v_total_price, 2);

  -- 4. Create the order
  INSERT INTO orders (
    user_id,
    billing_name,
    billing_email,
    billing_phone,
    billing_address,
    billing_city,
    billing_zip,
    total_price,
    status,
    idempotency_key
  ) VALUES (
    p_user_id,
    trim(p_billing_name),
    trim(lower(p_billing_email)),
    trim(p_billing_phone),
    trim(p_billing_address),
    trim(p_billing_city),
    trim(p_billing_zip),
    v_total_price,
    'created',
    p_idempotency_key
  ) RETURNING id INTO v_order_id;

  -- 5. Insert order items
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(game_id UUID, quantity INT) LOOP
    SELECT price INTO v_game_price FROM games WHERE id = v_item.game_id;
    INSERT INTO order_items (
      order_id,
      game_id,
      quantity,
      price
    ) VALUES (
      v_order_id,
      v_item.game_id,
      v_item.quantity,
      v_game_price
    );
  END LOOP;

  -- 6. Fetch full created order structure to return
  SELECT jsonb_build_object(
    'id', o.id,
    'user_id', o.user_id,
    'billing_name', o.billing_name,
    'billing_email', o.billing_email,
    'billing_phone', o.billing_phone,
    'billing_address', o.billing_address,
    'billing_city', o.billing_city,
    'billing_zip', o.billing_zip,
    'total_price', o.total_price,
    'status', o.status,
    'idempotency_key', o.idempotency_key,
    'created_at', o.created_at,
    'order_items', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', oi.id,
          'order_id', oi.order_id,
          'game_id', oi.game_id,
          'quantity', oi.quantity,
          'price', oi.price,
          'games', jsonb_build_object(
            'id', g.id,
            'title', g.title,
            'price', g.price,
            'image_url', g.image_url
          )
        )
      )
      FROM order_items oi
      JOIN games g ON g.id = oi.game_id
      WHERE oi.order_id = o.id
    )
  ) INTO v_result
  FROM orders o
  WHERE o.id = v_order_id;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
