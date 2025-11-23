# Algerian Travel Agency App (وكالة السفر الجزائرية)

A desktop application for managing a travel agency's operations, including customer management, trip planning, reservations, and payment tracking.

## Features

- **Multi-language Support**: Arabic and French language support
- **Customer Management**: Store and manage customer information
- **Trip Management**: Create and manage trips with details
- **Reservation System**: Book trips for customers with pricing
- **Payment Tracking**: Track payments with different methods (CCP, gold, cash)
- **Statistics Dashboard**: Visualize business performance
- **Data Export/Import**: Export data for reports and backup
- **Dark/Light Mode**: Comfortable UI for all lighting conditions

## Technology Stack

- **Framework**: Electron.js
- **UI Framework**: React with Tailwind CSS
- **Database**: SQLite3 with Prisma ORM
- **Internationalization**: i18next

## Prerequisites

- Node.js (v14 or later)
- npm (v6 or later)

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/agency-app.git
   cd agency-app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up the database:
   ```bash
   npm run db:migrate
   ```

## Development

Start the development server:

```bash
npm run dev
```

## Building for Production

Build the application for production:

```bash
npm run make
```

This will generate platform-specific distributables in the `out` folder.

## Database Management

- Generate Prisma client:
  ```bash
  npm run db:generate
  ```

- Create a database migration:
  ```bash
  npx prisma migrate dev --name <migration-name>
  ```

## Project Structure

```
agency/
├── .vscode/                 # VS Code configuration
├── assets/                  # Static assets (images, icons)
├── build/                   # Build output
├── prisma/                  # Database schema and migrations
│   └── schema.prisma        # Database schema definition
├── src/
│   ├── main/                # Electron main process
│   │   ├── database/        # Database setup
│   │   ├── ipc/             # IPC handlers
│   │   └── main.js          # Main process entry
│   ├── renderer/            # React application
│   │   ├── components/      # UI components
│   │   ├── contexts/        # React contexts
│   │   ├── hooks/           # Custom React hooks
│   │   ├── locales/         # Translation files
│   │   ├── pages/           # Application pages
│   │   ├── services/        # API services
│   │   └── utils/           # Utility functions
│   ├── shared/              # Shared code
│   ├── index.css            # Global styles
│   ├── index.html           # HTML template
│   ├── preload.js           # Electron preload script
│   └── renderer.js          # Renderer process entry
└── package.json             # Project dependencies
```

## License

MIT 