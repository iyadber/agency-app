-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN "food_option" TEXT;
ALTER TABLE "Reservation" ADD COLUMN "initial_payment" REAL;
ALTER TABLE "Reservation" ADD COLUMN "retail_payment_amount" REAL;
ALTER TABLE "Reservation" ADD COLUMN "retail_payment_start_date" DATETIME;
ALTER TABLE "Reservation" ADD COLUMN "room_type" INTEGER;

-- AlterTable
ALTER TABLE "Trip" ADD COLUMN "food_options" TEXT;
ALTER TABLE "Trip" ADD COLUMN "room_types" TEXT;
