ALTER TABLE "Inventory" ADD CONSTRAINT "inventory_nonnegative" CHECK (quantity >= 0 AND reserved >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "product_price_nonnegative" CHECK (price >= 0 AND ("compareAtPrice" IS NULL OR "compareAtPrice" >= price));
ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_price_nonnegative" CHECK (price IS NULL OR price >= 0);
ALTER TABLE "CartItem" ADD CONSTRAINT "cart_quantity_valid" CHECK (quantity BETWEEN 1 AND 10);
ALTER TABLE "OrderItem" ADD CONSTRAINT "order_item_valid" CHECK (quantity > 0 AND "unitPrice" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "order_total_valid" CHECK (subtotal >= 0 AND discount >= 0 AND shipping >= 0 AND tax >= 0 AND total = subtotal-discount+shipping+"giftPackaging");
ALTER TABLE "Review" ADD CONSTRAINT "review_rating_valid" CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE "Coupon" ADD CONSTRAINT "coupon_values_valid" CHECK (value >= 0 AND "usedCount" >= 0 AND "usedCount" <= "usageLimit" AND (type != 'PERCENT' OR value <= 100));
