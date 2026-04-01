-- AlterTable
ALTER TABLE "AssetsDetection" ADD COLUMN "altitude" REAL;
ALTER TABLE "AssetsDetection" ADD COLUMN "heading" REAL;
ALTER TABLE "AssetsDetection" ADD COLUMN "speed" REAL;

-- CreateIndex
CREATE INDEX "AssetsDetection_inventoryId_siteId_idx" ON "AssetsDetection"("inventoryId", "siteId");
