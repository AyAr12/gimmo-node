-- CreateTable
CREATE TABLE "InventoryFamily" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inventoryId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    CONSTRAINT "InventoryFamily_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "Inventory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InventoryFamily_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "AssetFamily" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "InventoryFamily_inventoryId_idx" ON "InventoryFamily"("inventoryId");

-- CreateIndex
CREATE INDEX "InventoryFamily_familyId_idx" ON "InventoryFamily"("familyId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryFamily_inventoryId_familyId_key" ON "InventoryFamily"("inventoryId", "familyId");
