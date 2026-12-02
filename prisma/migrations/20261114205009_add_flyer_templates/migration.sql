-- CreateTable
CREATE TABLE "FlyerTemplate" (
    "id" TEXT NOT NULL,
    "variantKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "pageWidth" INTEGER NOT NULL DEFAULT 1275,
    "pageHeight" INTEGER NOT NULL DEFAULT 1650,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlyerTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FlyerTemplate_variantKey_key" ON "FlyerTemplate"("variantKey");

-- CreateIndex
CREATE INDEX "FlyerTemplate_status_idx" ON "FlyerTemplate"("status");
