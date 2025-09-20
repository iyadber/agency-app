-- Add sync columns to all tables that don't have them

-- Trips
ALTER TABLE Trip ADD COLUMN updated_at DATETIME;
ALTER TABLE Trip ADD COLUMN deleted_at DATETIME;

-- Reservations
ALTER TABLE Reservation ADD COLUMN updated_at DATETIME;
ALTER TABLE Reservation ADD COLUMN deleted_at DATETIME;

-- Payments
ALTER TABLE Payment ADD COLUMN updated_at DATETIME;
ALTER TABLE Payment ADD COLUMN deleted_at DATETIME;

-- ScheduledPayments
ALTER TABLE ScheduledPayment ADD COLUMN updated_at DATETIME;
ALTER TABLE ScheduledPayment ADD COLUMN deleted_at DATETIME;

-- Notifications
ALTER TABLE Notification ADD COLUMN updated_at DATETIME;
ALTER TABLE Notification ADD COLUMN deleted_at DATETIME;

-- CostPayments
ALTER TABLE CostPayment ADD COLUMN updated_at DATETIME;
ALTER TABLE CostPayment ADD COLUMN deleted_at DATETIME;

-- Customers (add deleted_at, updated_at is already there as last_update)
ALTER TABLE Customer ADD COLUMN deleted_at DATETIME;

-- Create sync state table to track what was synced
CREATE TABLE SyncState (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  last_pulled_at DATETIME,
  last_pushed_at DATETIME,
  last_sync_token TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create unique index on entity_type
CREATE UNIQUE INDEX idx_sync_state_entity_type ON SyncState(entity_type);

-- Initialize sync state for all entities
INSERT INTO SyncState (entity_type, last_pulled_at, last_pushed_at) VALUES
  ('customers', NULL, NULL),
  ('trips', NULL, NULL),
  ('reservations', NULL, NULL),
  ('payments', NULL, NULL),
  ('scheduled_payments', NULL, NULL),
  ('costs', NULL, NULL),
  ('cost_payments', NULL, NULL),
  ('notifications', NULL, NULL);
