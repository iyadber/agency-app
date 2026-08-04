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
    
    // Ensure database schema and column migrations exist
    try {
      await initializeDatabaseSchema();
      await runColumnMigrations();
      console.log('Database connection test & migrations successful');
    } catch (schemaError) {
      console.error('Error during database schema/migrations initialization:', schemaError);
    }
    
    console.log('Database connected successfully');
    return prisma;
  } catch (error) {
    console.error('Database connection error:', error);
    throw error;
  }
};

// Helper function to check and add missing columns
const ensureColumnExists = async (tableName, columnName, columnDefinition) => {
  try {
    const tableInfo = await prisma.$queryRawUnsafe(`PRAGMA table_info("${tableName}")`);
    const exists = Array.isArray(tableInfo) && tableInfo.some(col => col.name === columnName);
    if (!exists) {
      console.log(`Adding missing column ${columnName} to table ${tableName}...`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "${tableName}" ADD COLUMN ${columnName} ${columnDefinition}`);
    }
  } catch (err) {
    console.error(`Failed to check/add column ${columnName} on ${tableName}:`, err.message);
  }
};

// Run column migrations for existing databases
const runColumnMigrations = async () => {
  console.log('Checking and running automatic column migrations...');
  await ensureColumnExists('Reservation', 'agent_id', 'INTEGER REFERENCES Agent(id) ON DELETE SET NULL');
  await ensureColumnExists('Reservation', 'updated_at', 'DATETIME');
  await ensureColumnExists('Reservation', 'deleted_at', 'DATETIME');
  await ensureColumnExists('Trip', 'season', 'TEXT');
  await ensureColumnExists('Trip', 'updated_at', 'DATETIME');
  await ensureColumnExists('Trip', 'deleted_at', 'DATETIME');
  await ensureColumnExists('Customer', 'updated_at', 'DATETIME');
  await ensureColumnExists('Customer', 'deleted_at', 'DATETIME');
  await ensureColumnExists('Payment', 'recipe_number', 'TEXT');
  await ensureColumnExists('Payment', 'updated_at', 'DATETIME');
  await ensureColumnExists('Payment', 'deleted_at', 'DATETIME');
  await ensureColumnExists('ScheduledPayment', 'updated_at', 'DATETIME');
  await ensureColumnExists('ScheduledPayment', 'deleted_at', 'DATETIME');
  await ensureColumnExists('Notification', 'updated_at', 'DATETIME');
  await ensureColumnExists('Notification', 'deleted_at', 'DATETIME');
  await ensureColumnExists('Cost', 'deleted_at', 'DATETIME');
  await ensureColumnExists('CostPayment', 'updated_at', 'DATETIME');
  await ensureColumnExists('CostPayment', 'deleted_at', 'DATETIME');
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
        updated_at DATETIME,
        deleted_at DATETIME
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Agent (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        notes TEXT,
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME,
        deleted_at DATETIME
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS AgentCustomer (
        agent_id INTEGER NOT NULL,
        customer_id INTEGER NOT NULL,
        PRIMARY KEY (agent_id, customer_id),
        FOREIGN KEY (agent_id) REFERENCES Agent(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES Customer(id) ON DELETE CASCADE
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS AgentInvoice (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id INTEGER NOT NULL,
        invoice_number TEXT NOT NULL UNIQUE,
        discount_type TEXT DEFAULT 'percent',
        discount_value REAL DEFAULT 0,
        notes TEXT,
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (agent_id) REFERENCES Agent(id) ON DELETE CASCADE
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS AgentInvoiceCustomer (
        invoice_id INTEGER NOT NULL,
        customer_id INTEGER NOT NULL,
        PRIMARY KEY (invoice_id, customer_id),
        FOREIGN KEY (invoice_id) REFERENCES AgentInvoice(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES Customer(id) ON DELETE CASCADE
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
        season TEXT,
        creation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME,
        deleted_at DATETIME,
        room_types TEXT,
        food_options TEXT
      );
    `;
    
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS Reservation (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL,
        agent_id INTEGER,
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
        updated_at DATETIME,
        deleted_at DATETIME,
        FOREIGN KEY (trip_id) REFERENCES Trip(id) ON DELETE CASCADE,
        FOREIGN KEY (agent_id) REFERENCES Agent(id) ON DELETE SET NULL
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
        recipe_number TEXT,
        notes TEXT,
        verification_status TEXT NOT NULL DEFAULT 'pending',
        scheduled_payment_id INTEGER,
        updated_at DATETIME,
        deleted_at DATETIME,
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
        updated_at DATETIME,
        deleted_at DATETIME,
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
        updated_at DATETIME,
        deleted_at DATETIME,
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
        updated_at DATETIME,
        deleted_at DATETIME,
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
        updated_at DATETIME,
        deleted_at DATETIME,
        FOREIGN KEY (cost_id) REFERENCES Cost(id) ON DELETE CASCADE
      );
    `;

    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS SyncState (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT UNIQUE NOT NULL,
        last_pulled_at DATETIME,
        last_pushed_at DATETIME,
        last_sync_token TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME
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