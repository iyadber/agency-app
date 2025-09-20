/*
  Warnings:

  - You are about to drop the column `attachment_path` on the `Cost` table. All the data in the column will be lost.
  - You are about to drop the column `created_at` on the `Cost` table. All the data in the column will be lost.
  - You are about to drop the column `due_date` on the `Cost` table. All the data in the column will be lost.
  - You are about to drop the column `paid_date` on the `Cost` table. All the data in the column will be lost.
  - You are about to drop the column `updated_at` on the `Cost` table. All the data in the column will be lost.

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
    "last_update" DATETIME,
    CONSTRAINT "Cost_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "Trip" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Cost" ("amount", "category", "description", "id", "invoice_number", "notes", "payment_method", "payment_status", "transaction_date", "trip_id", "vendor_supplier") SELECT "amount", "category", "description", "id", "invoice_number", "notes", "payment_method", "payment_status", "transaction_date", "trip_id", "vendor_supplier" FROM "Cost";
DROP TABLE "Cost";
ALTER TABLE "new_Cost" RENAME TO "Cost";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
