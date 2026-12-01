# GOSETU

**Integrated Livestock Field Operations and Veterinary Care Coordination Platform**

> Connecting Care. Protecting Livestock.

GOSETU centralizes farmer and animal records, farm visits, veterinary requests, consultations, assignments, and follow-up coordination. The application provides role-focused workspaces for organization administrators, field officers, veterinarians, and farmers.

## Highlights

- Role-based dashboards for administrator, field officer, veterinarian, and farmer users
- Farmer and animal registry management
- Field visit scheduling, execution, cancellation, and observation recording
- Veterinary request submission and case tracking
- Case review, veterinarian assignment, consultations, and closure
- Follow-up scheduling and completion workflows
- Notifications, global search, reports, and stakeholder-specific navigation
- Responsive interface built with React and Tailwind CSS

> **Prototype status:** GOSETU currently uses simulated in-memory data. Authentication, backend persistence, and database integration are planned and are not enabled in this version.

## Stakeholder Roles

| Role | Primary capabilities |
|---|---|
| Organization Administrator | Manage farmers, animals, field officers, veterinarians, visits, cases, follow-ups, and reports |
| Field Officer | View assigned farmers, conduct visits, record observations, submit requests, and complete follow-ups |
| Veterinarian | Review assigned cases, document consultations, schedule follow-ups, and close resolved cases |
| Farmer | View livestock and case information, register animals, and submit veterinary assistance requests |

## Tech Stack

- [React 19](https://react.dev/) — UI rendering
- [TypeScript](https://www.typescriptlang.org/) — application types and components
- [Vite 8](https://vite.dev/) — development server and production bundling
- [Tailwind CSS 4](https://tailwindcss.com/) — utility-first styling
- [Lucide React](https://lucide.dev/) — interface icons
- [Motion](https://motion.dev/) — motion and transitions
- [Express](https://expressjs.com/) — included runtime dependency
- [Google Gen AI SDK](https://github.com/googleapis/js-genai) — included Gemini integration dependency

## Project Structure

```text
GOSETU/
├── public/                 # Static public assets, when present
├── src/
│   ├── assets/             # Images and bundled static resources
│   ├── components/
│   │   ├── animals/        # Animal registration and editing dialogs
│   │   ├── cases/          # Veterinary request and assignment dialogs
│   │   ├── farmers/        # Farmer registration and editing dialogs
│   │   ├── layout/         # Application shell, sidebar, and top navigation
│   │   ├── operations/     # Visit and observation workflows
│   │   └── ui/             # Shared confirmation and interface components
│   ├── data/               # Mock role, registry, and workflow datasets
│   ├── pages/              # Role dashboards and feature workspaces
│   ├── types/gosetu.ts     # Domain models and status definitions
│   ├── App.tsx             # Application state and role routing
│   ├── index.css           # Tailwind theme and global styles
│   └── main.tsx            # React entry point
├── .env.example            # Optional environment variable template
├── index.html              # Vite HTML entry point
├── metadata.json           # Application metadata
├── package.json            # Scripts and dependencies
├── tsconfig.json           # TypeScript configuration
└── vite.config.ts          # Vite, React, Tailwind, and asset configuration
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm 9 or newer

### Installation

```bash
git clone https://github.com/incharassathish77-dotcom/GOSETU.git
cd GOSETU
npm install
```

### Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

The login page includes demo accounts for all four stakeholder roles. Select a role, then use the sign-in button to enter the corresponding workspace.

### Production Build

```bash
npm run build
npm run preview
```

The compiled application is generated in `dist/`.

### TypeScript Validation

```bash
npm run lint
```

## Environment Variables

Copy `.env.example` to `.env` only when you need to configure integrations:

```bash
cp .env.example .env
```

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini API access for future or enabled AI features |
| `APP_URL` | Public application URL for callbacks and self-referential links |

Neither variable is required to explore the current role-based prototype.

## Core Workflows

### 1. Farmer and Animal Registry

Administrators and farmers can register farmers and livestock. Animal records include ear tags, breed, age, lactation stage, ownership, and health status.

### 2. Field Operations

Administrators schedule visits and field officers conduct them. Each visit can include a start state, completion state, cancellation state, and animal observations.

### 3. Veterinary Case Management

Field officers or farmers can submit concerns. Administrators route cases to veterinarians, who document examinations, diagnoses, medications, treatment plans, and clinical instructions.

### 4. Follow-up Coordination

Veterinarians can schedule follow-ups and assign them to field officers. Completion updates are preserved in the case timeline.

### 5. Reporting

The reports workspace summarizes farmers, animals, field operations, veterinarians, veterinary cases, and follow-ups from the active mock dataset.

## Application State

All mutations are managed in `src/App.tsx` with React state and mock modules in `src/data/`. Reloading the page resets changes to the initial sample data.

GOSETU is currently a frontend prototype. Before production use, the project should add:

- Secure backend authentication and authorization
- Persistent database storage
- Server-side role and field-level access controls
- API validation and audit logs
- Media upload and document storage
- Notifications and messaging services
- Automated tests and CI/CD workflows
- Error reporting and observability

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server on port 3000 |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run the TypeScript compiler without emitting files |
| `npm run clean` | Remove `dist/` and `server.js` |

## Contributing

1. Fork the repository.
2. Create a feature branch:

   ```bash
   git checkout -b feature/your-feature
   ```

3. Make and validate your changes:

   ```bash
   npm run lint
   npm run build
   ```

4. Commit and open a pull request.

## License

No license is currently specified. Add a license file before allowing public reuse or distribution.
