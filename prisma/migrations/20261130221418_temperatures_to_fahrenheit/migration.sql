-- Temperatures are now stored in Fahrenheit. Convert existing Celsius rows.
UPDATE "ClothingItem"
SET "minTemp" = ROUND("minTemp" * 9 / 5.0 + 32)::int,
    "maxTemp" = ROUND("maxTemp" * 9 / 5.0 + 32)::int;
