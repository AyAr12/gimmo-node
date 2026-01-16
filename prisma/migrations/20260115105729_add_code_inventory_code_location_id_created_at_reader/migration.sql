/*
  Warnings:

  - You are about to drop the column `location` on the `Reader` table. All the data in the column will be lost.
  - Added the required column `code` to the `Inventory` table without a default value. This is not possible if the table is not empty.
  - Added the required column `code` to the `Reader` table without a default value. This is not possible if the table is not empty.
  - Added the required column `locationId` to the `Reader` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Inventory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "plannedEndDate" DATETIME,
    "actualEndDate" DATETIME,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Inventory_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Inventory" ("actualEndDate", "createdAt", "createdById", "id", "plannedEndDate", "startDate", "type") SELECT "actualEndDate", "createdAt", "createdById", "id", "plannedEndDate", "startDate", "type" FROM "Inventory";
DROP TABLE "Inventory";
ALTER TABLE "new_Inventory" RENAME TO "Inventory";
CREATE UNIQUE INDEX "Inventory_code_key" ON "Inventory"("code");
CREATE TABLE "new_Reader" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reader_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Site" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Reader" ("id", "name") SELECT "id", "name" FROM "Reader";
DROP TABLE "Reader";
ALTER TABLE "new_Reader" RENAME TO "Reader";
CREATE UNIQUE INDEX "Reader_code_key" ON "Reader"("code");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
