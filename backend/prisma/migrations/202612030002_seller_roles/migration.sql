UPDATE "Role" SET "name" = 'SELLER'
WHERE "name" = 'ADMIN' AND NOT EXISTS (SELECT 1 FROM "Role" WHERE "name" = 'SELLER');
INSERT INTO "Role" ("id", "name") VALUES ('saphire-role-seller', 'SELLER') ON CONFLICT ("name") DO NOTHING;
INSERT INTO "UserRole" ("userId", "roleId")
SELECT ur."userId", seller."id" FROM "UserRole" ur
JOIN "Role" old_role ON old_role."id" = ur."roleId"
CROSS JOIN "Role" seller
WHERE old_role."name" IN ('ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER') AND seller."name" = 'SELLER'
ON CONFLICT DO NOTHING;
INSERT INTO "_PermissionToRole" ("A", "B")
SELECT p."id", r."id" FROM "Permission" p CROSS JOIN "Role" r
WHERE r."name" = 'SELLER' AND p."action" NOT IN ('staff', 'settings') ON CONFLICT DO NOTHING;
DELETE FROM "UserRole" WHERE "roleId" IN (SELECT "id" FROM "Role" WHERE "name" IN ('ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER'));
DELETE FROM "Role" WHERE "name" IN ('ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER');
DELETE FROM "_PermissionToRole" pr USING "Permission" p, "Role" r
WHERE pr."A" = p."id" AND pr."B" = r."id" AND r."name" = 'SELLER' AND p."action" IN ('staff', 'settings');
