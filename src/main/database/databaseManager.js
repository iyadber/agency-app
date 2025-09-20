const { PrismaClient } = require('../../generated/prisma');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

// Get the correct database path for both development and production
const getDatabasePath = () => {
  if (app.isPackaged) {
    // In production (packaged app), use userData directory
    const userDataPath = app.getPath('userData');
    const dbDirectory = path.join(userDataPath, 'database');
    
    // Ensure the database directory exists
    if (!fs.existsSync(dbDirectory)) {
      fs.mkdirSync(dbDirectory, { recursive: true });
    }
    
    return path.join(dbDirectory, 'agency.db');
  } else {
    // In development, use the prisma directory
    return path.join(__dirname, '../../..', 'prisma', 'dev.db');
  }
};

const databasePath = getDatabasePath();
console.log('Database path:', databasePath);

// Initialize Prisma client with dynamic database URL
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: `file:${databasePath}`
    }
  },
  log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
});

// Database connection function
const connectDatabase = async () => {
  try {
    // Ensure database file exists, especially for packaged apps
    if (app.isPackaged) {
      const dbDir = path.dirname(databasePath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }
      
      // If database doesn't exist in production, we need to create it
      if (!fs.existsSync(databasePath)) {
        console.log('Database file does not exist, creating new database...');
        
        // Check if development database exists and copy it
        const devDbPath = path.join(__dirname, '../../..', 'prisma', 'dev.db');
        const fallbackDbPath = path.join(process.cwd(), 'prisma', 'dev.db');
        const rootDbPath = path.join(process.cwd(), 'agency-database-2025-07-31.db');
        
        let sourceDbPath = null;
        if (fs.existsSync(devDbPath)) {
          sourceDbPath = devDbPath;
        } else if (fs.existsSync(fallbackDbPath)) {
          sourceDbPath = fallbackDbPath;
        } else if (fs.existsSync(rootDbPath)) {
          sourceDbPath = rootDbPath;
        }
        
        if (sourceDbPath) {
          console.log(`Copying existing database from ${sourceDbPath}`);
          fs.copyFileSync(sourceDbPath, databasePath);
        } else {
          console.log('No existing database found, creating empty database file');
          // Touch the file to create it
          fs.writeFileSync(databasePath, '');
        }
      }
    }
    
    await prisma.$connect();
    
    // Ensure database schema exists
    try {
      // Test if we can query the database
      await prisma.$queryRaw`SELECT 1`;
      console.log('Database connection test successful');
    } catch (schemaError) {
      console.log('Database schema might be missing, creating tables...');
      // If the query fails, likely because tables don't exist, create them
      await initializeDatabaseSchema();
    }
    
    console.log('Database connected successfully');
    return prisma;
  } catch (error) {
    console.error('Database connection error:', error);
    throw error;
  }
};

// Initialize database schema if it doesn't exist
const initializeDatabaseSchema = async () => {
  console.log('Initializing database schema...');
  
  try {
    // Create tables with the same schema as defined in Prisma
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Customer (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        surname TEXT NOT NULL,
        passport_number TEXT NOT NULL UNIQUE,
        phone_number TEXT,
        email TEXT,
        image_path TEXT,
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_update DATETIME
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Trip (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        location TEXT NOT NULL,
        departure_date DATETIME NOT NULL,
        return_date DATETIME,
        price REAL NOT NULL,
        passenger_count INTEGER NOT NULL,
        available_seats INTEGER NOT NULL,
        photo_path TEXT,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        room_types TEXT,
        food_options TEXT
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Reservation (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL,
        reservation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        adjusted_price REAL NOT NULL,
        payment_type TEXT NOT NULL,
        payment_status TEXT NOT NULL DEFAULT 'pending',
        status TEXT NOT NULL DEFAULT 'active',
        notes TEXT,
        room_type INTEGER,
        food_option TEXT,
        initial_payment REAL,
        retail_payment_amount REAL,
        retail_payment_start_date DATETIME,
        FOREIGN KEY (trip_id) REFERENCES Trip(id) ON DELETE CASCADE
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS ReservationCustomer (
        reservation_id INTEGER NOT NULL,
        customer_id INTEGER NOT NULL,
        PRIMARY KEY (reservation_id, customer_id),
        FOREIGN KEY (reservation_id) REFERENCES Reservation(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES Customer(id) ON DELETE CASCADE
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Payment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reservation_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        payment_method TEXT NOT NULL,
        payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        reference_number TEXT,
        notes TEXT,
        verification_status TEXT NOT NULL DEFAULT 'pending',
        scheduled_payment_id INTEGER,
        FOREIGN KEY (reservation_id) REFERENCES Reservation(id) ON DELETE CASCADE
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS ScheduledPayment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reservation_id INTEGER NOT NULL,
        due_date DATETIME NOT NULL,
        amount REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        payment_date DATETIME,
        notes TEXT,
        FOREIGN KEY (reservation_id) REFERENCES Reservation(id) ON DELETE CASCADE
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Notification (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        related_entity_type TEXT,
        related_entity_id INTEGER,
        priority TEXT NOT NULL DEFAULT 'normal',
        read BOOLEAN NOT NULL DEFAULT FALSE,
        read_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME,
        action_url TEXT,
        metadata TEXT
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Cost (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL CHECK (category IN ('flights', 'hotels', 'transportation', 'rent', 'salaries', 'electricity', 'telephone', 'other')),
        amount REAL NOT NULL,
        vendor_supplier TEXT,
        invoice_number TEXT,
        transaction_date DATETIME NOT NULL,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'credit')),
        payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'overdue')),
        description TEXT,
        notes TEXT,
        receipt_file_path TEXT,
        trip_id INTEGER,
        is_recurring BOOLEAN DEFAULT FALSE,
        recurring_frequency TEXT CHECK (recurring_frequency IN ('monthly', 'quarterly', 'yearly')),
        next_due_date DATETIME,
        budget_category TEXT,
        is_tax_deductible BOOLEAN DEFAULT FALSE,
        approval_status TEXT DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
        approved_by TEXT,
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_update DATETIME,
        FOREIGN KEY (trip_id) REFERENCES Trip(id) ON DELETE SET NULL
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS CostPayment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cost_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'credit')),
        payment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        reference_number TEXT,
        notes TEXT,
        FOREIGN KEY (cost_id) REFERENCES Cost(id) ON DELETE CASCADE
      );
    `;
    
    // Create the Prisma migrations table to track schema state
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS _prisma_migrations (
        id VARCHAR(36) PRIMARY KEY,
        checksum VARCHAR(64) NOT NULL,
        finished_at DATETIME,
        migration_name VARCHAR(255) NOT NULL,
        logs TEXT,
        rolled_back_at DATETIME,
        started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        applied_steps_count INTEGER UNSIGNED NOT NULL DEFAULT 0
      );
    `;
    
    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Error initializing database schema:', error);
    throw error;
  }
};

// Database backup function
const backupDatabase = async () => {
  try {
    const timestamp = new Date().toISOString().replace(/:/g, '-');
    const backupDir = path.join(app.getPath('userData'), 'backups');
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    const backupPath = path.join(backupDir, `backup-${timestamp}.db`);
    
    fs.copyFileSync(databasePath, backupPath);
    console.log(`Database backup created at ${backupPath}`);
    return backupPath;
  } catch (error) {
    console.error('Database backup failed:', error);
    throw error;
  }
};

// Database restore function
const restoreDatabase = async (backupPath) => {
  try {
    await prisma.$disconnect();
    
    fs.copyFileSync(backupPath, databasePath);
    
    await prisma.$connect();
    console.log(`Database restored from ${backupPath}`);
    return true;
  } catch (error) {
    console.error('Database restoration failed:', error);
    throw error;
  }
};

// Force reconnect after import - more aggressive than normal connect
const forceReconnectAfterImport = async () => {
  try {
    console.log('Force reconnecting to database after import...');
    
    // Disconnect if connected
    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      console.log('Disconnect error (continuing):', disconnectError.message);
    }
    
    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Reconnect
    await prisma.$connect();
    
    // Test the connection with a simple query
    const testResult = await prisma.$queryRaw`SELECT 1 as test;`;
    console.log('Reconnection test successful:', testResult);
    
    // Check what tables exist
    const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';`;
    console.log('Tables available after reconnect:', tables);
    
    // Try to count customers to verify data access
    const customerCount = await prisma.customer.count();
    console.log(`Customers accessible after reconnect: ${customerCount}`);
    
    return { success: true, customerCount };
  } catch (error) {
    console.error('Force reconnect failed:', error);
    throw error;
  }
};

module.exports = {
  prisma,
  connectDatabase,
  backupDatabase,
  restoreDatabase,
  forceReconnectAfterImport
}; 