-- CreateTable
CREATE TABLE "Reception" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "supplierId" TEXT NOT NULL,
    "acquisitionDate" DATETIME NOT NULL,
    "invoiceRef" TEXT,
    "deliveryNoteRef" TEXT,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generatedAt" DATETIME,
    "deletedAt" DATETIME,
    CONSTRAINT "Reception_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Reception_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReceptionLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "receptionId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "unitCodes" TEXT,
    "codePrefix" TEXT,
    CONSTRAINT "ReceptionLine_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES "Reception" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ReceptionLine_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "AssetFamily" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReceptionLineAllocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "receptionLineId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "ReceptionLineAllocation_receptionLineId_fkey" FOREIGN KEY ("receptionLineId") REFERENCES "ReceptionLine" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ReceptionLineAllocation_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Asset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'GOOD',
    "invoiceNumber" TEXT,
    "receptionLineId" TEXT,
    "familyId" TEXT NOT NULL,
    "supplierId" TEXT,
    "acquisitionDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" DATETIME,
    CONSTRAINT "Asset_receptionLineId_fkey" FOREIGN KEY ("receptionLineId") REFERENCES "ReceptionLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Asset_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "AssetFamily" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Asset_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Asset" ("acquisitionDate", "code", "createdAt", "deletedAt", "familyId", "id", "name", "supplierId") SELECT "acquisitionDate", "code", "createdAt", "deletedAt", "familyId", "id", "name", "supplierId" FROM "Asset";
DROP TABLE "Asset";
ALTER TABLE "new_Asset" RENAME TO "Asset";
CREATE UNIQUE INDEX "Asset_code_key" ON "Asset"("code");
CREATE INDEX "Asset_deletedAt_idx" ON "Asset"("deletedAt");
CREATE INDEX "Asset_receptionLineId_idx" ON "Asset"("receptionLineId");
CREATE INDEX "Asset_status_idx" ON "Asset"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Reception_code_key" ON "Reception"("code");

-- CreateIndex
CREATE INDEX "Reception_deletedAt_idx" ON "Reception"("deletedAt");

-- CreateIndex
CREATE INDEX "Reception_status_idx" ON "Reception"("status");

-- CreateIndex
CREATE INDEX "Reception_supplierId_idx" ON "Reception"("supplierId");

-- CreateIndex
CREATE INDEX "ReceptionLine_receptionId_idx" ON "ReceptionLine"("receptionId");

-- CreateIndex
CREATE INDEX "ReceptionLineAllocation_receptionLineId_idx" ON "ReceptionLineAllocation"("receptionLineId");

-- CreateIndex
CREATE UNIQUE INDEX "ReceptionLineAllocation_receptionLineId_siteId_key" ON "ReceptionLineAllocation"("receptionLineId", "siteId");
