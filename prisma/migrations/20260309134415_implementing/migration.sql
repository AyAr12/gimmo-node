-- AlterTable
ALTER TABLE "AssetsDetection" ADD COLUMN "accuracyMeters" REAL;
ALTER TABLE "AssetsDetection" ADD COLUMN "geoDistanceMeters" REAL;
ALTER TABLE "AssetsDetection" ADD COLUMN "geoValidationStatus" TEXT;
ALTER TABLE "AssetsDetection" ADD COLUMN "latitude" REAL;
ALTER TABLE "AssetsDetection" ADD COLUMN "longitude" REAL;

-- CreateTable
CREATE TABLE "SiteGeofence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "siteId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "geometry" TEXT NOT NULL,
    "radiusMeters" REAL,
    "toleranceMeters" REAL NOT NULL DEFAULT 10,
    "minAccuracyMeters" REAL DEFAULT 50,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SiteGeofence_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SiteGeofence_siteId_key" ON "SiteGeofence"("siteId");

-- CreateIndex
CREATE INDEX "AssetsDetection_geoValidationStatus_idx" ON "AssetsDetection"("geoValidationStatus");
