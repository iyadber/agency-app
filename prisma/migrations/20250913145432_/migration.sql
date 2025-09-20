/*
  Warnings:

  - You are about to drop the column `last_update` on the `Cost` table. All the data in the column will be lost.
  - You are about to drop the column `last_update` on the `Customer` table. All the data in the column will be lost.
  - Made the column `updated_at` on table `SyncState` required. This step will fail if there are existing NULL values in that column.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Cost" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "category" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "vendor_supplier" TEXT,
    "invoice_number" TEXT,
    "transaction_date" DATETIME NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_status" TEXT NOT NULL DEFAULT 'pending',
    "description" TEXT,
    "notes" TEXT,
    "receipt_file_path" TEXT,
    "trip_id" INTEGER,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "recurring_frequency" TEXT,
    "next_due_date" DATETIME,
    "budget_category" TEXT,
    "is_tax_deductible" BOOLEAN NOT NULL DEFAULT false,
    "approval_status" TEXT NOT NULL DEFAULT 'approved',
    "approved_by" TEXT,
    "creation_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    CONSTRAINT "Cost_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "Trip" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Cost" ("amount", "approval_status", "approved_by", "budget_category", "category", "creation_date", "description", "id", "invoice_number", "is_recurring", "is_tax_deductible", "next_due_date", "notes", "payment_method", "payment_status", "receipt_file_path", "recurring_frequency", "transaction_date", "trip_id", "vendor_supplier") SELECT "amount", "approval_status", "approved_by", "budget_category", "category", "creation_date", "description", "id", "invoice_number", "is_recurring", "is_tax_deductible", "next_due_date", "notes", "payment_method", "payment_status", "receipt_file_path", "recurring_frequency", "transaction_date", "trip_id", "vendor_supplier" FROM "Cost";
DROP TABLE "Cost";
ALTER TABLE "new_Cost" RENAME TO "Cost";
CREATE TABLE "new_Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "surname" TEXT NOT NULL,
    "passport_number" TEXT NOT NULL,
    "phone_number" TEXT,
    "email" TEXT,
    "image_path" TEXT,
    "creation_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME,
    "deleted_at" DATETIME
);
INSERT INTO "new_Customer" ("creation_date", "deleted_at", "email", "id", "image_path", "name", "passport_number", "phone_number", "surname") SELECT "creation_date", "deleted_at", "email", "id", "image_path", "name", "passport_number", "phone_number", "surname" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE UNIQUE INDEX "Customer_passport_number_key" ON "Customer"("passport_number");
CREATE TABLE "new_SyncState" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entity_type" TEXT NOT NULL,
    "last_pulled_at" DATETIME,
    "last_pushed_at" DATETIME,
    "last_sync_token" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_SyncState" ("created_at", "entity_type", "id", "last_pulled_at", "last_pushed_at", "last_sync_token", "updated_at") SELECT coalesce("created_at", CURRENT_TIMESTAMP) AS "created_at", "entity_type", "id", "last_pulled_at", "last_pushed_at", "last_sync_token", "updated_at" FROM "SyncState";
DROP TABLE "SyncState";
ALTER TABLE "new_SyncState" RENAME TO "SyncState";
CREATE UNIQUE INDEX "SyncState_entity_type_key" ON "SyncState"("entity_type");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
