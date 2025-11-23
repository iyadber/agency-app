-- CreateTable
CREATE TABLE "Customer" (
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

-- CreateTable
CREATE TABLE "Trip" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "location" TEXT NOT NULL,
    "departure_date" DATETIME NOT NULL,
    "return_date" DATETIME,
    "price" REAL NOT NULL,
    "passenger_count" INTEGER NOT NULL,
    "available_seats" INTEGER NOT NULL,
    "photo_path" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "season" TEXT,
    "creation_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    "food_options" TEXT,
    "room_types" TEXT
);

-- CreateTable
CREATE TABLE "Reservation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "trip_id" INTEGER NOT NULL,
    "reservation_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adjusted_price" REAL NOT NULL,
    "payment_type" TEXT NOT NULL,
    "payment_status" TEXT NOT NULL DEFAULT 'pending',
    "status" TEXT NOT NULL DEFAULT 'active',
    "notes" TEXT,
    "food_option" TEXT,
    "initial_payment" REAL,
    "retail_payment_amount" REAL,
    "retail_payment_start_date" DATETIME,
    "room_type" INTEGER,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    CONSTRAINT "Reservation_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "Trip" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReservationCustomer" (
    "reservation_id" INTEGER NOT NULL,
    "customer_id" INTEGER NOT NULL,

    PRIMARY KEY ("reservation_id", "customer_id"),
    CONSTRAINT "ReservationCustomer_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ReservationCustomer_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reservation_id" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference_number" TEXT,
    "recipe_number" TEXT,
    "notes" TEXT,
    "verification_status" TEXT NOT NULL DEFAULT 'pending',
    "scheduled_payment_id" INTEGER,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    CONSTRAINT "Payment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduledPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reservation_id" INTEGER NOT NULL,
    "due_date" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "payment_date" DATETIME,
    "notes" TEXT,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    CONSTRAINT "ScheduledPayment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "related_entity_type" TEXT,
    "related_entity_id" INTEGER,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    "expires_at" DATETIME,
    "action_url" TEXT,
    "metadata" TEXT
);

-- CreateTable
CREATE TABLE "Cost" (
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

-- CreateTable
CREATE TABLE "CostPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cost_id" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference_number" TEXT,
    "notes" TEXT,
    "updated_at" DATETIME,
    "deleted_at" DATETIME,
    CONSTRAINT "CostPayment_cost_id_fkey" FOREIGN KEY ("cost_id") REFERENCES "Cost" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecipeSummary" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "trip_id" INTEGER NOT NULL,
    "trip_location" TEXT NOT NULL,
    "trip_departure_date" DATETIME NOT NULL,
    "trip_return_date" DATETIME,
    "trip_status" TEXT NOT NULL,
    "trip_season" TEXT,
    "total_customers" INTEGER NOT NULL DEFAULT 0,
    "total_reservations" INTEGER NOT NULL DEFAULT 0,
    "avg_group_size" REAL NOT NULL DEFAULT 0,
    "total_revenue_expected" REAL NOT NULL DEFAULT 0,
    "total_revenue_collected" REAL NOT NULL DEFAULT 0,
    "total_outstanding" REAL NOT NULL DEFAULT 0,
    "collection_rate" INTEGER NOT NULL DEFAULT 0,
    "total_costs" REAL NOT NULL DEFAULT 0,
    "paid_costs" REAL NOT NULL DEFAULT 0,
    "pending_costs" REAL NOT NULL DEFAULT 0,
    "net_result" REAL NOT NULL DEFAULT 0,
    "is_profitable" BOOLEAN NOT NULL DEFAULT false,
    "seat_utilization" INTEGER NOT NULL DEFAULT 0,
    "seats_booked" INTEGER NOT NULL DEFAULT 0,
    "total_seats" INTEGER NOT NULL DEFAULT 0,
    "fully_paid_reservations" INTEGER NOT NULL DEFAULT 0,
    "partial_payment_reservations" INTEGER NOT NULL DEFAULT 0,
    "pending_payment_reservations" INTEGER NOT NULL DEFAULT 0,
    "paid_cost_items" INTEGER NOT NULL DEFAULT 0,
    "pending_cost_items" INTEGER NOT NULL DEFAULT 0,
    "calculated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calculation_version" TEXT NOT NULL DEFAULT '1.0',
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "RecipeSummary_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "Trip" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SyncState" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entity_type" TEXT NOT NULL,
    "last_pulled_at" DATETIME,
    "last_pushed_at" DATETIME,
    "last_sync_token" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_passport_number_key" ON "Customer"("passport_number");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeSummary_trip_id_key" ON "RecipeSummary"("trip_id");

-- CreateIndex
CREATE UNIQUE INDEX "SyncState_entity_type_key" ON "SyncState"("entity_type");
