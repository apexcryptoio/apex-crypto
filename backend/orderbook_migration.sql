-- Aggregated customer order book. Only public price/quantity levels are returned.
CREATE OR REPLACE FUNCTION public.get_order_book(p_symbol text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_asks jsonb;
  v_bids jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.markets WHERE symbol = p_symbol AND active = true) THEN
    RAISE EXCEPTION 'Unsupported market';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('price', levels.price, 'quantity', levels.quantity) ORDER BY levels.price ASC), '[]'::jsonb)
    INTO v_asks
  FROM (
    SELECT limit_price AS price, SUM(quantity - filled_quantity) AS quantity
    FROM public.orders
    WHERE symbol = p_symbol AND side = 'sell' AND status = 'open' AND quantity > filled_quantity
    GROUP BY limit_price ORDER BY limit_price ASC LIMIT 20
  ) AS levels;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('price', levels.price, 'quantity', levels.quantity) ORDER BY levels.price DESC), '[]'::jsonb)
    INTO v_bids
  FROM (
    SELECT limit_price AS price, SUM(quantity - filled_quantity) AS quantity
    FROM public.orders
    WHERE symbol = p_symbol AND side = 'buy' AND status = 'open' AND quantity > filled_quantity
    GROUP BY limit_price ORDER BY limit_price DESC LIMIT 20
  ) AS levels;

  RETURN jsonb_build_object('symbol', p_symbol, 'asks', v_asks, 'bids', v_bids,
    'source', 'APEX customer limit orders', 'updated_at', now());
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_order_book(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_order_book(text) TO authenticated;
