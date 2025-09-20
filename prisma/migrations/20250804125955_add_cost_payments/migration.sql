-- CreateTable
CREATE TABLE "CostPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cost_id" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference_number" TEXT,
    "notes" TEXT,
    CONSTRAINT "CostPayment_cost_id_fkey" FOREIGN KEY ("cost_id") REFERENCES "Cost" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
