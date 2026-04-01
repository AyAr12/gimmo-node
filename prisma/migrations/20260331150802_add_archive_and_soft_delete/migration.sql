-- AlterTable
ALTER TABLE "Asset" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "AssetFamily" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "AssetsDetection" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Inventory" ADD COLUMN "archivedAt" DATETIME;
ALTER TABLE "Inventory" ADD COLUMN "archivedReason" TEXT;
ALTER TABLE "Inventory" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Reader" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Site" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "deletedAt" DATETIME;

-- CreateIndex
CREATE INDEX "Asset_deletedAt_idx" ON "Asset"("deletedAt");

-- CreateIndex
CREATE INDEX "AssetFamily_deletedAt_idx" ON "AssetFamily"("deletedAt");

-- CreateIndex
CREATE INDEX "AssetsDetection_deletedAt_idx" ON "AssetsDetection"("deletedAt");

-- CreateIndex
CREATE INDEX "Inventory_deletedAt_idx" ON "Inventory"("deletedAt");

-- CreateIndex
CREATE INDEX "Inventory_archivedAt_idx" ON "Inventory"("archivedAt");

-- CreateIndex
CREATE INDEX "Inventory_deletedAt_archivedAt_actualEndDate_idx" ON "Inventory"("deletedAt", "archivedAt", "actualEndDate");

-- CreateIndex
CREATE INDEX "Reader_deletedAt_idx" ON "Reader"("deletedAt");

-- CreateIndex
CREATE INDEX "Site_deletedAt_idx" ON "Site"("deletedAt");

-- CreateIndex
CREATE INDEX "Supplier_deletedAt_idx" ON "Supplier"("deletedAt");

-- CreateIndex
CREATE INDEX "User_deletedAt_idx" ON "User"("deletedAt");
