-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "scheduled_payment_id" INTEGER;

-- CreateTable
CREATE TABLE "ScheduledPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reservation_id" INTEGER NOT NULL,
    "due_date" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "payment_date" DATETIME,
    "notes" TEXT,
    CONSTRAINT "ScheduledPayment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
