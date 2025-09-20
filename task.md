# Algerian Travel Agency App (وكالة السفر الجزائرية)

## Phase 1: Project Setup & Architecture

### Project Initialization
- [x] Set up a new Electron project
  - [x] Initialize with `yarn create electron-app agency-app`
  - [x] Configure webpack/babel for modern JavaScript support
  - [x] Set up folder structure (main process, renderer process, assets)
- [x] Install core dependencies
  - [x] `sqlite3` for database management
  - [x] `electron-store` for settings management
  - [x] `i18next` for internationalization (Arabic/French)
  - [x] `chart.js` for statistics visualization
  - [x] UI framework (e.g., Bootstrap, Tailwind CSS, or Material UI)
  - [x] `electron-updater` for application updates
- [x] Configure development tools
  - [x] ESLint for code quality
  - [x] Jest for unit testing
  - [x] Electron Builder for packaging

### Database Design & Implementation
- [x] Create SQLite database with the following tables:
- [x] **Database Schema Updates**:
  - [x] **Season Field Addition**: Added `season` field to Trips table for Hijri year storage
  - [x] **Migration Implementation**: Created and executed migration `20250810123900_add_season_field`
  - [x] **Prisma Schema Update**: Updated schema.prisma with season field definition
  - [x] **Client Regeneration**: Regenerated Prisma client with new field support

#### `Customers` Table
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `name` (TEXT NOT NULL)
- `surname` (TEXT NOT NULL)
- `passport_number` (TEXT NOT NULL UNIQUE)
        - `phone_number` (TEXT)
        - `email` (TEXT)
- `creation_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `last_update` (TIMESTAMP)

#### `Trips` Table
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `location` (TEXT NOT NULL)
- `departure_date` (DATE NOT NULL)
- `return_date` (DATE)
- `price` (REAL NOT NULL)
- `passenger_count` (INTEGER NOT NULL)
- `available_seats` (INTEGER NOT NULL)
        - `photo_path` (TEXT)
- `description` (TEXT)
- `status` (TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'canceled')))
- `season` (TEXT) // Hijri year for the trip season
- `creation_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `room_types` (TEXT) // JSON array of available room types (1-5)
- `food_options` (TEXT) // JSON array of available food options

#### `Reservations` Table
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `trip_id` (INTEGER NOT NULL REFERENCES Trips(id) ON DELETE CASCADE)
- `reservation_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `adjusted_price` (REAL NOT NULL)
- `payment_type` (TEXT NOT NULL CHECK (payment_type IN ('debit', 'full', 'installments')))
- `payment_status` (TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'completed')))
- `status` (TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled')))
- `notes` (TEXT)
- `room_type` (INTEGER) // Selected room type (1-5)
- `food_option` (TEXT) // Selected food option
- `initial_payment` (REAL) // Initial payment amount
- `retail_payment_amount` (REAL) // Monthly payment amount for retail payment type
- `retail_payment_start_date` (DATE) // First payment date (day after return)

#### `Reservation_Customers` Table (for group reservations)
- `reservation_id` (INTEGER REFERENCES Reservations(id) ON DELETE CASCADE)
- `customer_id` (INTEGER REFERENCES Customers(id) ON DELETE CASCADE)
- PRIMARY KEY (`reservation_id`, `customer_id`)

#### `Payments` Table (Now called "Recipes" in UI)
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `reservation_id` (INTEGER NOT NULL REFERENCES Reservations(id) ON DELETE CASCADE)
- `amount` (REAL NOT NULL)
- `payment_method` (TEXT NOT NULL CHECK (payment_method IN ('CCP', 'gold', 'hand')))
- `payment_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `reference_number` (TEXT)
- `notes` (TEXT)
- `verification_status` (TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')))

#### `Costs` Table
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `category` (TEXT NOT NULL CHECK (category IN ('flights', 'hotels', 'transportation', 'rent', 'salaries', 'electricity', 'telephone', 'other')))
- `amount` (REAL NOT NULL)
- `vendor_supplier` (TEXT)
- `invoice_number` (TEXT)
- `transaction_date` (DATE NOT NULL)
- `payment_method` (TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'credit')))
- `payment_status` (TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'overdue')))
- `description` (TEXT)
- `notes` (TEXT)
- `receipt_file_path` (TEXT)
- `trip_id` (INTEGER REFERENCES Trips(id) ON DELETE SET NULL) // Optional link to specific trip
- `is_recurring` (BOOLEAN DEFAULT FALSE)
- `recurring_frequency` (TEXT CHECK (recurring_frequency IN ('monthly', 'quarterly', 'yearly')))
- `next_due_date` (DATE)
- `budget_category` (TEXT)
- `is_tax_deductible` (BOOLEAN DEFAULT FALSE)
- `approval_status` (TEXT DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')))
- `approved_by` (TEXT)
- `creation_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `last_update` (TIMESTAMP)

#### `CostPayments` Table
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
- `cost_id` (INTEGER NOT NULL REFERENCES Costs(id) ON DELETE CASCADE)
- `amount` (REAL NOT NULL)
- `payment_method` (TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'credit')))
- `payment_date` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
- `reference_number` (TEXT)
- `notes` (TEXT)

### Data Access Layer
- [x] Create database connection manager
- [x] Implement CRUD operations for each entity
- [x] Add CRUD operations for Costs entity
- [x] Add CRUD operations for CostPayments entity
- [x] Create data validation middleware

## Phase 2: Core User Interface

### Global UI Components
- [x] Design responsive application layout with sidebar navigation
- [x] Create multi-language support system (Arabic/French)
- [x] Implement dark/light mode toggle
- [x] Design custom color themes with CSS variables
- [x] Create reusable components:
  - [x] Data tables with sorting, filtering, and pagination
  - [x] Form components with validation
  - [x] Modal dialogs
  - [x] Notification system
  - [x] Loading indicators

### UI Improvements & Responsive Design
- [x] Enhance UI with modern design elements and smooth animations
- [x] Improve form inputs with better validation feedback
- [x] Center modal dialogs and improve their appearance
- [x] Implement proper RTL support for Arabic language
- [x] Create a unified MainLayout component:
  - [x] Merge header and sidebar into a single responsive layout
  - [x] Add mobile-friendly navigation with hamburger menu
  - [x] Implement smooth page transitions
  - [x] Support both LTR and RTL layouts
  - [x] Add responsive breakpoints for different screen sizes
  - [x] **Navigation System Enhancement**: Added new "Cost Payments" page with wallet icon to sidebar navigation
  - [x] **Terminology Clarification**: Separated revenue tracking ("Recipes") from expense tracking ("Cost Payments")

### Home Dashboard (الصفحة الرئيسية)
- [x] Design dashboard layout with responsive grid
- [x] Implement quick action buttons:
  - [x] Add new customer
  - [x] Create new reservation
  - [x] Register new recipe
  - [x] Add new trip
- [x] Create statistics visualization section:
  - [x] Recent reservations chart
  - [x] Revenue by month chart
  - [x] Upcoming trips count
  - [x] Recipe status distribution
- [x] Create notifications panel for system messages
- [x] Implement search functionality across all entities
- [x] Add upcoming trips calendar view

## Phase 3: Entity Management Screens

### Customers Management (صفحة العملاء)
- [x] Create customers list view with:
  - [x] Sortable columns (name, passport number, etc.)
  - [x] Search functionality
  - [x] Pagination
  - [x] Export to Excel
- [x] Implement customer details dialog/page showing:
  - [x] Personal information
  - [x] Reservation history
  - [x] Payment history
- [x] Create customer form with:
  - [x] Required field validation (name, surname, passport)
  - [x] Passport number uniqueness check
  - [x] Phone number format validation
  - [x] Email format validation
- [x] Implement CRUD operations connecting to database
- [x] Add bulk import/export functionality (CSV)
- [x] **Enhanced Passport Scanning Feature**:
  - [x] **OCR Integration**: Integrated Tesseract.js for client-side OCR processing
  - [x] **Passport Data Extraction**: Automatic extraction of name, surname, passport number, nationality, and dates
  - [x] **Smart Recognition**: Automatic passport image validation and confidence scoring
  - [x] **Multi-Language Support**: Full translations in English, Arabic, and French
  - [x] **User-Friendly Interface**: Drag-and-drop upload with progress indicators
  - [x] **Privacy-First Design**: All processing happens locally, no external servers
  - [x] **Seamless Integration**: Automatic form population with extracted data
  - [x] **Error Handling**: Comprehensive error handling and user guidance
  - [x] **Image Management**: Automatic storage of passport images as customer photos

### Trips Management (صفحة الرحلات)
- [x] Create trips list view with:
  - [x] Image thumbnails
  - [x] Status indicators (active, completed, canceled)
  - [x] Occupancy indicators (seats filled/total)
  - [x] Filtering by status and date
  - [x] Season display (Hijri year) on trip cards
- [x] Implement trip details page showing:
  - [x] Complete trip information
  - [x] Customer list for this trip
  - [x] Payment status
  - [x] Full-size images
  - [x] Season information (Hijri year) display
  - [x] Create trip form with:
    - [x] Required field validation
    - [x] Date picker for departure/return
    - [x] Image upload with preview and compression
    - [x] Price formatting
    - [x] Room type options (1-5)
    - [x] Food options configuration
    - [x] **Season parameter (Hijri year only)**:
      - [x] **Hijri Year Utility**: Created utility functions for Hijri year calculations
      - [x] **Dropdown Selection**: Season dropdown with Hijri year options (current year ± range)
      - [x] **Multi-language Support**: Season field translations in English, Arabic, and French
      - [x] **Database Integration**: Added season field to Trip model and database schema
      - [x] **Display Integration**: Season appears in trip details, cards, and reservation modals
      - [x] **Form Validation**: Optional field with proper validation and default current year
      - [x] **Hijri Symbol Display**: Years shown with "هـ" (Hijri symbol) across all interfaces
- [x] Implement trip status management (active, completed, canceled)
- [x] Add trip duplication functionality for similar trips

### Reservations Management (صفحة الحجوزات)
- [x] Create reservations list view with:
  - [x] Trip details
  - [x] Customer names
  - [x] Payment status indicators
  - [x] Price information
- [x] Implement reservation creation workflow:
  - [x] Trip selection with available seats check
  - [x] Customer selection with multi-select capability
  - [x] Price calculation with adjustment options
  - [x] Payment type selection
  - [x] Room type selection (1-5)
  - [x] Food option selection
  - [x] Initial payment amount field
  - [x] Retail payment configuration (monthly amount starting day after return)
- [x] Create reservation details view:
  - [x] Complete trip and customer information
  - [x] Recipe history
  - [x] Remaining balance 
  - [x] Room type and food options display
- [x] Implement reservation modification and cancellation
  - [x] Status tracking (active/canceled)
  - [x] Editing capabilities for active reservations
  - [x] Cancellation workflow with confirmation
  - [x] Status filters in reservation list
  - [x] Visual indicators for canceled reservations
- [x] Add receipt/invoice generation and printing

### Recipes Management (صفحة المقبوضات) - Formerly "Payments"
- [x] Create recipes list view with:
  - [x] Reservation details
  - [x] Customer information
  - [x] Payment method
  - [x] Amount and date
  - [x] Verification status indicators
- [x] Implement recipe registration form:
  - [x] Reservation selection
  - [x] "Show all reservations" toggle option
  - [x] Remaining amount calculation
  - [x] Recipe method selection (CCP, gold, hand)
  - [x] Reference number input (for CCP/gold)
  - [x] Automatic entry of initial recipe from reservation
- [x] Create recipe receipt generation
- [x] Implement automatic reservation status updates based on recipes
- [x] Add recipe verification workflow:
  - [x] Auto-verification for cash recipes
  - [x] Manual verification required for CCP and gold recipes
  - [x] Verification status tracking (pending, verified, rejected)
  - [x] Status change functionality for all recipes
  - [x] Verification notes and history
  - [x] Filter recipes by verification status
  - [x] Pending verification count and notification
  - [x] **Enhanced verification logic**: Rejected recipes are now excluded from payment calculations
- [x] Create recipe history view by customer/reservation
- [x] Implement retail recipe schedule tracking for monthly recipes
  - [x] **Enhanced**: Automatic scheduled recipe generation when creating installment reservations
  - [x] **Enhanced**: Automatic scheduled recipe regeneration when updating installment reservations
  - [x] **Enhanced**: Smart calculation of recipe amounts with remainder handling for final recipe
  - [x] **Enhanced**: Overdue recipe detection system (runs on app startup)
  - [x] **Enhanced**: Periodic overdue recipe checking (every hour) for real-time updates
    - Automatic hourly checking using setInterval (3600000ms)
    - Manual trigger API for immediate checking from frontend
    - Status monitoring API to check if periodic checking is running
    - Restart functionality for periodic checking
    - Proper cleanup on app quit to prevent memory leaks
    - Console logging for debugging and monitoring
- [x] **Major Terminology Update**: Complete renaming from "Payments" to "Recipes"
  - [x] **UI Terminology**: Changed all payment-related terms to recipe terminology
  - [x] **Navigation Update**: Sidebar now shows "Recipes" instead of "Payments"
  - [x] **Component Restructure**: Created new `recipes/` directory with RecipesPage
  - [x] **Route Updates**: Changed URL routes from `/payments` to `/recipes`
  - [x] **Translation Updates**: Updated all three languages (English, Arabic, French)
    - English: "Payments" → "Recipes", "Payment" → "Recipe"
    - Arabic: Maintained "المقبوضات" (collections/receipts) terminology
    - French: "Paiements" → "Recettes" (revenues/receipts)

### Costs Management (صفحة التكاليف)
- [x] Create costs list view with:
  - [x] Cost category indicators
  - [x] Amount and date information
  - [x] Vendor/supplier details
  - [x] Status tracking (pending, paid, overdue)
  - [x] Filtering by category, date range, and status
  - [x] Sortable columns (date, amount, category, vendor)
  - [x] Search functionality across all cost records
  - [x] Export to Excel/PDF for accounting
- [x] Implement cost registration form:
  - [x] Cost category selection:
    - [x] Flights (airline tickets)
    - [x] Hotels (accommodation expenses)
    - [x] Transportation (local transport, fuel, vehicle maintenance)
    - [x] Rent (office, storage, equipment rental)
    - [x] Salaries (employee wages, bonuses, benefits)
    - [x] Electricity (utility bills)
    - [x] Telephone (communication expenses)
    - [x] Other expenses (miscellaneous business costs)
  - [x] Amount input with currency formatting (DZD)
  - [x] Vendor/supplier information
  - [x] Invoice/receipt number
  - [x] Date picker for transaction date
  - [x] Payment method (cash, bank transfer, check, credit)
  - [x] Payment status (pending, paid, overdue)
  - [x] Notes and description field
  - [x] File attachment for receipts/invoices
- [x] Create cost details view:
  - [x] Complete cost information display
  - [x] Attached documents viewer
  - [x] Payment history for recurring costs
  - [x] Edit and update capabilities
- [x] Implement cost analytics and reporting:
  - [x] Monthly/quarterly expense breakdown by category
  - [x] Cost trends visualization with charts
  - [x] Budget vs actual spending comparison
  - [x] Top vendors/suppliers analysis
  - [x] Year-over-year cost comparison
  - [x] Profit margin impact analysis
- [x] Add cost management features:
  - [x] Recurring cost scheduling (monthly rent, salaries, utilities)
  - [x] Cost approval workflow for large expenses
  - [x] Budget allocation and tracking by category
  - [x] Cost forecasting and planning tools
  - [x] Expense reimbursement tracking
  - [x] Tax-deductible expense categorization
- [x] Create financial integration:
  - [x] Link costs to specific trips for accurate profitability analysis
  - [x] Automatic cost allocation across multiple trips
  - [x] Integration with revenue reports for complete P&L view
  - [x] Cash flow tracking with cost vs revenue timing
- [x] Implement cost control features:
  - [x] Budget alerts when approaching limits
  - [x] Vendor performance tracking
  - [x] Cost comparison tools for better purchasing decisions
  - [x] Approval requirements for costs above threshold
  - [x] Duplicate cost detection and prevention
- [x] **Enhanced Cost Payment System**:
  - [x] **Partial Payment Support**: Added "partial" status to payment_status options
  - [x] **Payment History Tracking**: Individual payment records for each cost
  - [x] **Payment Status Automation**: Automatic status updates (pending → partial → paid)
  - [x] **Initial Payment Integration**: Add initial payment when creating costs with "partial" status
  - [x] **Payment Method Tracking**: Record payment method, reference numbers, and notes for each payment
  - [x] **Balance Calculations**: Real-time remaining balance and total paid calculations
- [x] **Cost Payments Management Page**:
  - [x] **Dedicated Payment History View**: Comprehensive list of all cost payments
  - [x] **Advanced Filtering**: Filter by payment method, cost category, and date ranges
  - [x] **Payment Analytics**: Total payments, payment counts, and costs with payments metrics
  - [x] **Add New Payments**: Create new partial payments for existing costs
  - [x] **Smart Cost Selection**: Only show costs that aren't fully paid in payment forms
  - [x] **Payment Details**: Full payment information with cost context and remaining balances
  - [x] **Separate Navigation Page**: Dedicated "Cost Payments" page accessible from sidebar navigation
  - [x] **Enhanced Cost Creation Workflow**:
  - [x] **Conditional Payment Fields**: Show initial payment fields only when status is "partial"
  - [x] **Integrated Payment Creation**: Automatically create payment record during cost creation
  - [x] **Payment Validation**: Prevent initial payments exceeding total cost amount
  - [x] **Dual Success Messages**: Different confirmation messages for costs with/without payments
  - [x] **Error Recovery**: Graceful handling if cost creation succeeds but payment creation fails

### Cost Payments Management (صفحة مدفوعات التكاليف)
- [x] Create cost payments list view with:
  - [x] Comprehensive payment history across all costs
  - [x] Cost context information (category, vendor, original amount)
  - [x] Payment method indicators (cash, bank transfer, check, credit)
  - [x] Reference number tracking for audit trails
  - [x] Payment date and amount information
  - [x] Remaining balance calculations for each cost
- [x] Implement payment management features:
  - [x] Advanced filtering by payment method, cost category, and date ranges
  - [x] Payment analytics dashboard with total payments and metrics
  - [x] Smart cost selection showing only unpaid/partially paid costs
  - [x] Individual payment creation for existing costs
  - [x] Payment method validation and reference number requirements
- [x] Create payment workflow integration:
  - [x] Seamless navigation from costs to their payment history
  - [x] Automatic payment status updates in parent cost records
  - [x] Real-time balance calculations and payment tracking
  - [x] Payment verification and notes system
- [x] Implement payment reporting features:
  - [x] Payment summary statistics (total payments, count, costs with payments)
  - [x] Payment method distribution analysis
  - [x] Monthly/quarterly payment trends
  - [x] Outstanding balance tracking across all costs
- [x] Add payment control features:
  - [x] Payment validation preventing overpayments
  - [x] Duplicate payment detection and prevention
  - [x] Payment history export for accounting purposes
  - [x] Integration with main cost management system

### Fund Management (صفحة الصندوق)
- [x] Create fund analysis dashboard showing net positive balance (Recipes - Payments):
  - [x] Real-time fund calculation displaying available funds
  - [x] Revenue vs expense comparison charts
  - [x] Monthly fund trends and projections
  - [x] Fund growth analysis over time periods
  - [x] Profit margin calculations and visualizations
- [x] Implement fund breakdown analysis:
  - [x] Fund sources breakdown (by payment methods, trips, customers)
  - [x] Fund allocation recommendations
  - [x] Reserve fund calculations for business sustainability
  - [x] Emergency fund tracking and alerts
  - [x] Investment potential analysis based on available funds
- [x] Create fund management tools:
  - [x] Fund utilization recommendations
  - [x] Cash flow forecasting based on current fund levels
  - [x] Fund performance metrics and KPIs
- [x] Implement fund alerts and notifications:
  - [x] Low fund balance warnings
  - [x] Fund growth milestones notifications
  - [x] Optimal fund allocation suggestions
  - [x] Fund surplus investment opportunities alerts

### Debts Management (صفحة الديون)
- [x] Create debt analysis dashboard showing outstanding obligations (Costs - Payments):
  - [x] Total debt calculation and outstanding balance tracking
  - [x] Debt aging analysis (30, 60, 90+ days overdue)
  - [x] Debt categorization by cost types and priorities
  - [x] Payment schedule tracking for debt reduction
  - [x] Debt-to-revenue ratio calculations and warnings
- [x] Implement debt breakdown analysis:
  - [x] Debt by category (flights, hotels, operational costs)
  - [x] Vendor-wise debt analysis and payment priorities
  - [x] Critical vs non-critical debt classification
  - [x] Debt payment timeline and scheduling
- [x] Create debt management tools:
  - [x] Debt payment planning and prioritization
  - [x] Debt reduction strategies and goal setting
- [x] Add debt monitoring features:
  - [x] Vendor relationship management tied to debt status
  - [x] Debt service coverage ratio calculations
- [x] Implement debt alerts and reporting:
  - [x] Critical debt payment due alerts
  - [x] Debt threshold warnings (when debts exceed safe levels)
  - [x] Debt aging reports for accounting and management
  - [x] Vendor payment status notifications
  - [x] Debt reduction progress tracking and celebration



## Phase 4: Advanced Features

### Settings & Configuration (صفحة الإعدادات)
- [x] Implement language switcher (Arabic/French)
  - [x] Create translation files for all UI elements
  - [x] Support RTL layout for Arabic
- [x] Create theme customization:
  - [x] Dark/light mode toggle
  - [x] Primary color picker
  - [x] Save settings to electron-store
- [x] Implement database backup/restore
- [x] Add user preferences:
  - [x] Default currency format (DZD د.ج - Algerian Dinar)
  - [x] Date format preferences
  - [x] Startup page selection

### Reporting System
- [x] Create financial reports:
  - [x] Revenue by period
  - [x] Recipe collection status
- [x] Implement customer reports:
  - [x] Travel history
  - [x] Recipe history
- [x] Create trip analytics:
  - [x] Most popular destinations

### Data Security & Validation
- [x] Implement input validation for all forms
- [x] Create data integrity checks
  - [x] Reservation status management
  - [x] Recipe status tracking
  - [x] Recipe verification for financial control
  - [x] Reference number requirement for non-cash recipes
  - [x] **Enhanced Payment Calculation Logic**: Rejected recipes are excluded from payment status calculations

### Enhanced Notification System
- [x] Implement proactive notifications:
  - [x] Approaching trip reminders (1 week, 3 days, and 1 day before departure)
  - [x] Late recipe alerts (retail recipe schedule)
  - [x] Recipe verification status updates
  - [x] Trip status changes (canceled, completed)
- [x] Create notification management interface:
  - [x] View all notifications with filtering options
  - [x] Mark notifications as read/unread
  - [x] Configure notification preferences
- [x] Implement system tray notifications for critical alerts


- [x] **Enhanced Notification System Translation**
  - [x] Fixed hardcoded English text in old notifications
  - [x] Dynamic translation support for notification messages
  - [x] Added "Refresh All Notifications" functionality
  - [x] Translation keys for notification types and priorities
  - [x] Smart parameter interpolation for dynamic content
  - [x] Proper Arabic pluralization and RTL support
  - [x] Complete French localization with proper grammar

- [x] **Comprehensive Multi-Language Support**
  - [x] **English**: Professional, clear business terminology
  - [x] **Arabic (العربية)**: Full RTL support with cultural adaptations
  - [x] **French (Français)**: Proper conjugation and business language
  - [x] **Dynamic Content Translation**: Customer names, amounts, dates
  - [x] **Time Expressions**: Natural relative time in all languages
  - [x] **Notification Messages**: Trip reminders, recipe alerts, verification notices

- [x] **Language Switching Improvements**
  - [x] Automatic refresh of stored notifications when changing language
  - [x] Real-time translation of all interface elements
  - [x] Persistence of language preference across app restarts
  - [x] Seamless transition between LTR and RTL layouts

- [x] **Translation Management Infrastructure**
  - [x] JSON validation for all translation files
  - [x] Consistent translation key structure across components
  - [x] Parameter-based dynamic translations
  - [x] Fallback system for missing translations
  - [x] Developer-friendly translation debugging

- [x] **Major Translation & Terminology Overhaul**:
  - [x] **Complete "Payments" to "Recipes" Renaming**:
    - [x] **English**: "Payments" → "Recipes", "Payment" → "Recipe"
    - [x] **Arabic**: Maintained "المقبوضات" (collections/receipts) for revenue
    - [x] **French**: "Paiements" → "Recettes" (revenues/receipts)
  - [x] **Cost Payments Terminology Separation**:
    - [x] **English**: "Cost Payments" for expense tracking
    - [x] **Arabic**: "المدفوعات" for cost payments (expenses)
    - [x] **French**: "Dépenses" for cost payments (expenses)
  - [x] **Arabic Language Improvements**:
    - [x] Changed "إضافة دفعة" to "تحصيل دفعة" for revenue collection
    - [x] Updated recipe-related terminology for better business context
    - [x] Proper distinction between "المقبوضات" (receipts/revenue) and "المدفوعات" (payments/expenses)
  - [x] **French Language Enhancements**:
    - [x] "Recettes" for revenue tracking vs "Dépenses" for expense tracking
    - [x] Updated "addPayment" terminology context-aware (revenue vs expense)
    - [x] Refined business terminology for clearer financial distinction
  - [x] **Enhanced Verification System Translation**:
    - [x] Added verification status translations ("currentStatus", "notesPlaceholder")
    - [x] Action button translations ("reject", "verify", "markAsRejected", "markAsVerified")
    - [x] Fixed verification success message keys ("verificationSuccess", "rejectionSuccess")
  - [x] **Cost Payment System Translation Support**:
    - [x] Complete "costPayments" section with dedicated translations
    - [x] Initial payment form field translations in all three languages
    - [x] Success/error message translations for payment operations
    - [x] Cost payment management page translations
    - [x] Payment history and analytics terminology


