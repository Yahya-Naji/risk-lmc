# RiskAI Platform — Comprehensive Functionality Documentation

> **Organization**: Lucky Motor Corporation / Bloom Holding (UAE Conglomerate)
> **Stack**: Next.js 16 · React 19 · TypeScript · PostgreSQL (Neon) · Prisma 7 · OpenAI GPT-4o · Tailwind CSS 4

---

## Table of Contents

1. [Platform Overview](#1-platform-overview)
2. [Technology Stack & Architecture](#2-technology-stack--architecture)
3. [Database Schema & Data Models](#3-database-schema--data-models)
4. [Role-Based Access Control](#4-role-based-access-control)
5. [Business Owner Features](#5-business-owner-features)
6. [Risk Manager Features](#6-risk-manager-features)
7. [Chief Risk Manager Features](#7-chief-risk-manager-features)
8. [Executive Features](#8-executive-features)
9. [Admin Features](#9-admin-features)
10. [AI & Chat System](#10-ai--chat-system)
11. [API Endpoints Reference](#11-api-endpoints-reference)
12. [Data Export System](#12-data-export-system)
13. [Notification System](#13-notification-system)
14. [Risk & Task Lifecycle](#14-risk--task-lifecycle)
15. [Scoring & Risk Calculations](#15-scoring--risk-calculations)
16. [Frontend Architecture & Data Flow](#16-frontend-architecture--data-flow)
17. [Theme & UI System](#17-theme--ui-system)
18. [How Everything Works Together](#18-how-everything-works-together)

---

## 1. Platform Overview

RiskAI is an enterprise-grade, AI-powered **Governance, Risk & Compliance (GRC)** platform designed for Bloom Holding's multi-entity conglomerate structure in the UAE. It digitizes and automates the full risk management lifecycle — from risk identification through AI-assisted conversations, to validation, control assignment, task execution, and reporting — across five distinct user roles organized around the **Three Lines of Defence** model.

The platform addresses several real-world enterprise pain points:
- Risk identification is slow, manual, and inconsistent across business units.
- Risk officers spend significant time chasing spreadsheets and validating submissions.
- Executives lack consolidated, real-time visibility into organizational risk posture.
- Compliance with UAE-specific regulations (PDPL, Central Bank, RERA, ADGM, DIFC, MOHRE) requires specialized, contextual guidance.

RiskAI solves these by embedding an AI copilot at every stage, creating structured workflows with accountability chains, and providing role-appropriate dashboards from frontline staff to board-level executives.

---

## 2. Technology Stack & Architecture

### 2.1 Frontend

| Concern | Technology |
|---|---|
| Framework | Next.js 16.1.6 (App Router) |
| UI Library | React 19.2.3 |
| Language | TypeScript |
| Styling | Tailwind CSS v4 with PostCSS |
| Component Library | shadcn/ui (Radix UI primitives) |
| Animations | Framer Motion 12 |
| Charts | Recharts 3 |
| Icons | Lucide React |
| Markdown Rendering | react-markdown 10 |

### 2.2 Backend

| Concern | Technology |
|---|---|
| API Layer | Next.js Route Handlers (`app/api/**`) |
| ORM | Prisma 7.5.0 |
| Database | PostgreSQL via Neon serverless |
| DB Adapter | `@prisma/adapter-neon` (connection pooling) |
| AI Provider | OpenAI SDK 6 (GPT-4o + Realtime API) |

### 2.3 Architecture Pattern

The application follows a **monolithic Next.js full-stack pattern** where:

- **Pages** (`app/**/page.tsx`) are React Server or Client components that handle UI rendering.
- **Route Handlers** (`app/api/**/route.ts`) are edge-compatible API endpoints that perform DB queries via Prisma and call OpenAI.
- **The database** is hosted on Neon (serverless PostgreSQL), connected via a connection pool using the `@prisma/adapter-neon` driver.
- **Prisma Client** is instantiated as a singleton in `lib/db.ts` to avoid connection exhaustion in development:

```typescript
// lib/db.ts
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") globalThis.prisma = prisma;
```

- **No custom auth middleware** exists — role context is passed via query params (e.g. `?userId=`, `?email=`) and the UI enforces route-level access by role. Production deployments would add session-based auth on top.

### 2.4 Folder Structure

```
/risk/
├── app/
│   ├── api/                     # All backend route handlers
│   │   ├── chat/                # AI copilot for risk identification
│   │   ├── realtime/            # OpenAI Realtime voice API
│   │   ├── risks/               # Risk CRUD
│   │   ├── users/               # User lookup
│   │   ├── comments/            # Task comments
│   │   ├── notifications/       # Role-based notification feed
│   │   ├── admin/               # Admin-specific routes
│   │   ├── business-owner/      # BO-specific routes
│   │   ├── risk-manager/        # RM-specific routes
│   │   ├── chief-risk-manager/  # CRM-specific routes
│   │   └── executive/           # Executive-specific routes
│   ├── business-owner/          # BO pages
│   ├── risk-manager/            # RM pages
│   ├── chief-risk-manager/      # CRM pages
│   ├── executive/               # Executive pages
│   ├── admin/                   # Admin pages
│   ├── layout.tsx               # Root layout (ThemeProvider)
│   └── page.tsx                 # Public landing page
├── components/                  # Shared React components
├── lib/
│   ├── db.ts                    # Prisma client singleton
│   ├── export-pdf.ts            # jsPDF export functions
│   ├── utils.ts                 # Utility helpers (cn, etc.)
│   └── generated/prisma/        # Auto-generated Prisma types
├── prisma/
│   ├── schema.prisma            # Database schema
│   ├── seed.ts                  # Test data seeding
│   └── migrations/              # SQL migration history
└── public/                      # Static assets
```

---

## 3. Database Schema & Data Models

All models are defined in `prisma/schema.prisma` and use PostgreSQL with Neon. Below is the complete schema with field-level detail.

### 3.1 User

Represents any person who logs into the platform.

```
User {
  id          String    @id @default(cuid())
  name        String
  email       String    @unique
  role        Role      (enum)
  department  String?
  company     String?
  group       String?
  avatar      String?
  createdAt   DateTime  @default(now())

  reportedRisks  Risk[]         @relation("ReportedBy")
  assignedRisks  Risk[]         @relation("AssignedTo")
  tasks          Task[]
  comments       Comment[]
  chatSessions   ChatSession[]
}
```

**Role Enum**: `BUSINESS_OWNER | RISK_MANAGER | CHIEF_RISK_MANAGER | EXECUTIVE | ADMIN`

**Org Hierarchy Fields**: `group → company → department` supports multi-level filtering across the organization tree (e.g., Lucky Motor Corporation → Bloom Holding → Finance).

---

### 3.2 Risk

The core entity of the platform. Every risk reported by a Business Owner flows through this model.

```
Risk {
  id                 String     @id @default(cuid())
  riskId             String     @unique   -- Human-readable: "RSK-001"
  title              String
  description        String
  category           Category   (enum)
  department         String
  process            String?
  
  -- Ratings
  likelihood         Int        -- 1-5
  impact             Int        -- 1-5
  inherentScore      Int        -- likelihood × impact
  riskLevel          RiskLevel  (enum)
  
  -- AI-suggested values (stored separately for auditability)
  aiSuggested        Boolean    @default(false)
  aiLikelihood       Int?
  aiImpact           Int?
  
  -- Fraud classification
  fraudRisk          Boolean    @default(false)
  fraudCategory1     String?
  fraudCategory2     String?
  fraudDescription   String?
  
  -- Strategic alignment
  strategicObjective    String?
  strategicRelevance    String?
  grossScore            Int?
  
  -- Lifecycle
  status             Status     (enum)
  riskOwner          String?
  createdAt          DateTime
  updatedAt          DateTime
  
  -- Relations
  reportedById       String     (FK → User)
  assignedToId       String?    (FK → User)
  controls           Control[]
  tasks              Task[]
}
```

**Category Enum**: `OPERATIONAL | COMPLIANCE | FINANCIAL | STRATEGIC | HR_TALENT | IT_CYBER`

**Status Enum**: `DRAFT | SUBMITTED | IN_REVIEW | VALIDATED | ACCEPTED | REJECTED | MITIGATED`

**RiskLevel Enum**: `LOW | MEDIUM | HIGH | CRITICAL` — derived from `inherentScore`

---

### 3.3 Control

A mitigation measure attached to a validated risk.

```
Control {
  id                  String       @id @default(cuid())
  controlId           String       @unique   -- "CTL-001"
  description         String
  type                ControlType  (enum)
  designRating        Int          -- 1-5
  effectivenessRating Int          -- 1-5
  totalRating         Int          -- designRating + effectivenessRating
  adequacy            String       -- "Effective" | "Partial" | "Ineffective"
  
  riskId              String       (FK → Risk, onDelete Cascade)
  tasks               Task[]
}
```

**ControlType Enum**: `PREVENTIVE | DETECTIVE | CORRECTIVE`

Controls cascade-delete when their parent risk is deleted, maintaining referential integrity.

---

### 3.4 Task

An action item assigned to a Business Owner to implement or verify a control.

```
Task {
  id             String      @id @default(cuid())
  taskId         String      @unique   -- "TSK-001"
  title          String
  description    String
  status         TaskStatus  (enum)
  dueDate        DateTime
  isOverdue      Boolean     @default(false)
  evidenceCount  Int         @default(0)
  
  -- Assessment fields (filled by BO)
  effectiveness     String?
  gaps              String?
  recommendations   String?
  
  -- Relations
  riskId         String      (FK → Risk)
  controlId      String?     (FK → Control)
  assignedToId   String      (FK → User)
  comments       Comment[]
  evidence       Evidence[]
}
```

**TaskStatus Enum**: `PENDING | IN_PROGRESS | CHANGES_REQUESTED | SUBMITTED | COMPLETED | OVERDUE`

---

### 3.5 Evidence

File attachments uploaded by Business Owners to support task completion.

```
Evidence {
  id         String   @id @default(cuid())
  fileName   String
  fileSize   Int
  fileType   String
  url        String?
  data       String   -- Base64-encoded file content
  createdAt  DateTime
  taskId     String   (FK → Task, onDelete Cascade)
}
```

Files are stored as base64 strings directly in the database (no external file storage service), which keeps the deployment simple but limits practical file sizes. Evidence records cascade-delete with their task.

---

### 3.6 Comment

A comment left on a task — used for RM feedback and BO responses.

```
Comment {
  id        String   @id @default(cuid())
  content   String
  createdAt DateTime
  taskId    String   (FK → Task)
  userId    String   (FK → User)
}
```

---

### 3.7 ChatSession

Persists the state of an AI copilot conversation across page navigations.

```
ChatSession {
  id          String   @id @default(cuid())
  userId      String   (FK → User)
  messages    Json     -- Array of {role, content, timestamp}
  draftRisks  Json     -- Array of AI-proposed risk objects
  step        Int      -- 1=Identify, 2=Review, 3=Submit
  createdAt   DateTime
  updatedAt   DateTime
}
```

When a Business Owner pauses and returns to the report-risk flow, the session is restored from this model so no conversation history is lost.

---

## 4. Role-Based Access Control

The platform implements **Five Roles** across the Three Lines of Defence model:

```
Line 1 (Risk Taking):    BUSINESS_OWNER
Line 2 (Risk Oversight): RISK_MANAGER, CHIEF_RISK_MANAGER
Governance:              EXECUTIVE
Platform Admin:          ADMIN
```

### 4.1 Role Capabilities Matrix

| Capability | Business Owner | Risk Manager | Chief Risk Manager | Executive | Admin |
|---|:---:|:---:|:---:|:---:|:---:|
| Report risk via AI copilot | ✓ | ✓ | — | — | — |
| View own submitted risks | ✓ | ✓ | ✓ | — | — |
| Complete assigned tasks | ✓ | — | — | — | — |
| Upload evidence | ✓ | — | — | — | — |
| Validate / accept / reject risks | — | ✓ | ✓ | — | — |
| Create controls | — | ✓ | ✓ | — | — |
| Assign tasks to BOs | — | ✓ | ✓ | — | — |
| Review task evidence | — | ✓ | ✓ | — | — |
| Request task changes | — | ✓ | ✓ | — | — |
| View risk registry (dept scope) | — | ✓ | — | — | — |
| View risk registry (org scope) | — | — | ✓ | ✓ | ✓ |
| View RM performance metrics | — | — | ✓ | — | — |
| View strategic / board dashboard | — | — | — | ✓ | — |
| Use AI assistant | ✓ | ✓ | — | — | — |
| Manage users (CRUD) | — | — | — | — | ✓ |
| Bulk import risks | — | — | — | — | ✓ |
| Configure workflows | — | — | — | — | ✓ |

### 4.2 Organizational Scope Filters

Roles also differ in *how much of the org they can see*:

- **Business Owner**: Only their own submissions and assigned tasks.
- **Risk Manager**: Their department/company scope (filtered by their own `company`/`department`).
- **Chief Risk Manager**: Full org view, with filters for group/company/department available on demand.
- **Executive**: Full org view with same hierarchy filters, strategic focus only.
- **Admin**: Total system access.

---

## 5. Business Owner Features

### 5.1 Dashboard (`/business-owner/dashboard`)

The BO dashboard is a **task-centric** view that gives a frontline employee a clear picture of their risk obligations.

**What it shows**:
- Total tasks assigned
- Tasks overdue (highlighted in red)
- Tasks pending, in-progress, submitted, completed (status breakdown)
- List of high-priority risks in their department
- Overdue task alerts with links to the relevant task

**Behind the hood**: The page calls `GET /api/business-owner/dashboard?userId=<id>` which queries:
```typescript
prisma.task.findMany({ where: { assignedToId: userId } })
prisma.risk.findMany({ where: { department: user.department, riskLevel: { in: ["HIGH", "CRITICAL"] } } })
```
Task `isOverdue` is computed by comparing `dueDate` against the current date.

---

### 5.2 AI Copilot for Risk Identification (`/business-owner/report-risk`)

This is the signature feature of the platform — a **3-step guided wizard** powered by GPT-4o that helps non-specialist business employees identify and articulate risks.

#### Step 1 — Identify (Chat Interface)

The Business Owner types a description of their project, process, or concern in natural language. The AI:
- Asks clarifying questions if the input is vague.
- Proactively identifies 4–6 potential risks across multiple categories.
- Explains why each risk is relevant in the UAE business context (VAT compliance, Emiratisation quotas, PDPL data privacy, Central Bank regulations, RERA, ADGM/DIFC frameworks).
- Suggests a **Likelihood** (1–5) and **Impact** (1–5) rating for each risk with justification.
- Returns a structured JSON payload with `message` (markdown narrative) + `risks` array.

The conversation is multi-turn — the BO can ask follow-up questions, request different risk categories, or challenge the AI's ratings. The full conversation is persisted in `ChatSession`.

**System Prompt (excerpt)**:
> You are an AI-powered risk identification assistant for Bloom Holding, a UAE-based conglomerate... Consider UAE-specific regulatory context including Emiratisation, MOHRE labor laws, Central Bank of UAE regulations, RERA, ADGM, DIFC, PDPL data protection, and VAT obligations...

**API Call**:
```typescript
// POST /api/chat
const response = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [systemPrompt, ...conversationHistory, userMessage],
  temperature: 0.7,
  max_tokens: 3000,
  response_format: { type: "json_object" }
});
```

#### Step 2 — Review (Risk Selection)

The AI-proposed risks appear as cards. The BO can:
- Toggle individual risks on/off (deselect irrelevant ones).
- See the category, description, and AI-suggested scores for each.
- Go back to chat and refine.

The `draftRisks` array in `ChatSession` tracks which risks are currently selected.

#### Step 3 — Submit

On confirmation, a `POST /api/risks` request creates all selected risks in the database:
- Status is set to `SUBMITTED`.
- A sequential `riskId` is auto-generated (`RSK-001`, `RSK-002`, etc.) by counting existing risks and incrementing.
- `aiSuggested: true` is set and AI-proposed scores are stored in `aiLikelihood`/`aiImpact`.
- The risk is linked to the BO's `reportedById`.
- The system auto-assigns to the appropriate Risk Manager based on department.

---

### 5.3 My Tasks (`/business-owner/tasks`)

A list of all tasks assigned to the Business Owner across all risks. Shows status, due date, overdue badge, and links to individual task detail.

---

### 5.4 Task Detail (`/business-owner/tasks/[id]`)

The task detail page is where a BO **does the actual work** of implementing a control.

**Fields the BO fills in**:
- **Effectiveness**: Free-text assessment of how effective the control is.
- **Gaps**: Identified gaps in the control implementation.
- **Recommendations**: Suggestions for improvement.

**Evidence Upload**:
- The BO can upload files (PDFs, images, documents) as evidence of control implementation.
- Files are uploaded via `POST /api/business-owner/tasks/upload`, encoded as base64, and stored in the `Evidence` table.
- Multiple evidence files per task are supported.
- Individual evidence items can be deleted via `DELETE /api/business-owner/tasks/upload?id=<id>`.

**Comments Thread**:
- Shows the conversation between the BO and RM (change requests, feedback).
- New comments posted via `POST /api/comments`.

**Lifecycle Actions**:
- "Save Draft" → status stays `IN_PROGRESS`
- "Submit for Review" → status becomes `SUBMITTED`, triggers RM notification

---

### 5.5 Submitted Risks (`/business-owner/submitted-risks`)

Shows all risks the BO has reported, with their current status in the workflow (`SUBMITTED`, `IN_REVIEW`, `VALIDATED`, `ACCEPTED`, `REJECTED`, `MITIGATED`). Clicking a risk shows its full detail including linked controls and tasks.

---

### 5.6 AI Assistant (`/business-owner/assistant`)

A dedicated chat page for the BO to ask general risk and compliance questions. Unlike the report-risk copilot, this is a free-form assistant not tied to a specific workflow step. Backed by `POST /api/chat`.

---

## 6. Risk Manager Features

### 6.1 Dashboard (`/risk-manager/dashboard`)

The RM dashboard is an **intelligence hub** for risk oversight. It is the most data-rich view in the platform.

**Components**:

**Statistics Bar**:
- Total risks (all statuses)
- Pending review count
- Validated count
- Overdue tasks count
- Open controls count
- High/Critical risks count

**5×5 Risk Heat Map**:
A matrix of Likelihood (Y-axis) vs Impact (X-axis). Each cell is color-coded:
- Green (low score): 1–5
- Yellow (medium): 6–11
- Orange (high): 12–19
- Red (critical): 20–25

Each cell shows the number of risks plotted at that coordinate, giving the RM an immediate visual of the risk distribution across the portfolio.

**Risk by Category** (bar chart):
Breakdown across `OPERATIONAL | COMPLIANCE | FINANCIAL | STRATEGIC | HR_TALENT | IT_CYBER`.

**Risk by Department** (bar chart):
Exposure by business unit, enabling cross-department comparison.

**Control Adequacy** (pie/donut chart):
`Effective | Partial | Ineffective | Not Assessed` distribution — a key measure of mitigation quality.

**Fraud Risk Breakdown**:
Counts and percentages of risks flagged as `fraudRisk = true`, grouped by fraud category.

**Org-Scope Filters**:
Dropdowns for company and department allow the RM to focus their view on specific parts of the org they oversee.

**Recent High-Priority Risks**:
A table of the latest `HIGH` and `CRITICAL` risks with status, owner, and quick-link to review.

**Behind the hood**: All of this is returned in a single call to `GET /api/risk-manager/dashboard?department=<x>&company=<y>`. The route handler runs multiple parallel Prisma queries, aggregates the results, and returns a single JSON object. The frontend destructures this into individual state slices for each chart component.

---

### 6.2 Risk Registry (`/risk-manager/registry`)

A comprehensive tabular view of all risks in the RM's scope.

**Features**:
- Sortable columns: Risk ID, Title, Category, Inherent Score, Risk Level, Status, Department, Owner
- Inline color-coded risk level badges
- Control count and task count shown per risk
- Filter bar: by status, category, department
- Export to PDF (calls `exportRegistryPDF()` from `lib/export-pdf.ts`)

---

### 6.3 Pending Review (`/risk-manager/review`)

Lists all risks with status `SUBMITTED` or `IN_REVIEW` that need the RM's attention. This is the RM's primary action queue.

---

### 6.4 Risk Review & Validation (`/risk-manager/review/[id]`)

The most feature-rich page in the platform. When a RM opens a pending risk:

**What they see**:
- Full risk description and context
- AI-suggested likelihood/impact (stored as `aiLikelihood`/`aiImpact`) displayed alongside current values
- Category, department, process
- Reporter information
- Fraud risk classification (if applicable)
- Strategic alignment fields

**What they can do**:

**Action 1 — Validate**:
The RM adjusts the likelihood and impact ratings (overriding the AI suggestion if needed), then defines controls:
- Add 1+ controls, each with: description, type (PREVENTIVE/DETECTIVE/CORRECTIVE), assigned BO, and due date.
- On submit, a `POST /api/risk-manager/validate` with `action: "validate"` is sent.
- Backend atomically:
  1. Updates risk status to `VALIDATED`
  2. Creates `Control` records with sequential `controlId` values
  3. Creates `Task` records assigned to the specified BOs with sequential `taskId` values
  4. Sends notifications to assigned BOs

**Action 2 — Accept**:
Accepts the risk without creating controls (risk is acknowledged but managed differently). Sets status to `ACCEPTED`.

**Action 3 — Reject**:
Marks risk as `REJECTED` with an optional reason field. The BO is notified.

**Action 4 — Request Changes**:
Keeps status as `IN_REVIEW` and sends a message back to the BO with specific feedback. The BO can update and resubmit.

---

### 6.5 Controls Detail (`/risk-manager/review/[id]/controls`)

A dedicated sub-page showing all controls linked to a specific risk — their types, design ratings, effectiveness ratings, adequacy assessment, and linked tasks.

---

### 6.6 Task Review (`/risk-manager/tasks`)

Lists all tasks with status `SUBMITTED` or `CHANGES_REQUESTED` that the RM needs to review. Shows which BO submitted, the linked risk/control, and submission date.

---

### 6.7 Task Review Detail (`/risk-manager/tasks/[id]`)

The RM reviews:
- The BO's effectiveness assessment, identified gaps, and recommendations
- All uploaded evidence files (viewable inline)
- The comment thread

**Actions**:
- **Complete**: Mark task as `COMPLETED`, updating the parent control's effectiveness rating.
- **Request Changes**: Mark as `CHANGES_REQUESTED` with comment, notifying the BO.

When all tasks for a risk are `COMPLETED`, the RM can mark the risk as `MITIGATED`.

---

### 6.8 AI Risk Assistant (`/risk-manager/assistant`)

A context-rich AI assistant unlike any other in the platform. When the RM opens this page, the system call to `POST /api/risk-manager/chat` injects **live platform data** into the GPT-4o system prompt:

**Injected context**:
- Total counts: risks (by level, category, dept, status), controls, tasks, overdue tasks
- Full user roster: names, roles, departments
- Top 25 risks (full detail: ID, title, category, score, status, control count, owner)
- List of all overdue tasks with assignee info

This means the RM can ask questions like:
- *"Which department has the most critical risks?"*
- *"Summarize all COMPLIANCE risks currently in review."*
- *"What tasks are overdue and who owns them?"*
- *"What's the risk posture of the Finance department?"*

And get accurate, data-driven answers reflecting the current state of the platform in real time.

**API**:
```typescript
// POST /api/risk-manager/chat
const response = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [
    { role: "system", content: systemPromptWithLivePlatformData },
    ...conversationHistory,
    userMessage
  ],
  temperature: 0.7,
  max_tokens: 2000
});
```

---

## 7. Chief Risk Manager Features

The Chief Risk Manager sits above the Risk Manager tier and has **full org visibility** plus the ability to monitor RM performance.

### 7.1 Dashboard (`/chief-risk-manager/dashboard`)

Everything the RM dashboard shows, plus:

**Risk Manager Performance Panel**:
- Per-RM stats: risks reviewed, validated, rejected, pending review
- Average time-to-review metric
- Open vs. resolved risk ratios

**Enterprise Heat Map**:
Same 5×5 matrix but spanning all companies and departments.

**Org-Wide KRIs (Key Risk Indicators)**:
- Total CRITICAL risks across the group
- Control effectiveness ratio (group-wide)
- Overdue task rate

**Filters**: Can drill down by group, company, or department.

**Behind the hood**: `GET /api/chief-risk-manager/dashboard?department=<x>&company=<y>` runs aggregations across the full risk/task/control/user tables, including a join to compute per-RM statistics.

---

### 7.2 Risk Registry (`/chief-risk-manager/registry`)

Full risk registry spanning all companies and departments in scope. Supports the same filters, sorting, and PDF export as the RM registry.

---

### 7.3 User View (`/chief-risk-manager/users`)

A read-only view of all users — names, roles, departments, companies. The CRM cannot create, edit, or delete users (that is Admin-only). This is for visibility and accountability.

---

## 8. Executive Features

The Executive role is designed for **board-level consumers** of risk information — no task management, no validation workflow, only strategic intelligence.

### 8.1 Dashboard (`/executive/dashboard`)

**Strategic Risk Panel**:
- Top strategic risks mapped to strategic objectives
- Strategic relevance scoring

**Fraud Risk Dashboard**:
- All risks with `fraudRisk = true`
- Breakdown by fraud category and sub-category
- Count and exposure level

**Entity Exposure Map**:
- Risk count and average score per company/department
- Color-coded by exposure level

**Key Risk Indicators (KRIs)**:
- CRITICAL risk count
- Open control count
- Overdue task rate
- Risk by category (pie chart)

**Team Activity Feed**:
- Recent validations, submissions, task completions across the org
- Shows who did what and when (audit trail view)

**Org-Level Filters**:
Dropdowns for group, company, department. Selections cascade (selecting a company filters the department dropdown to only show departments within that company).

**Behind the hood**: `GET /api/executive/dashboard?group=<x>&company=<y>&department=<z>` returns a consolidated payload with strategic risks, fraud breakdown, entity mapping, and activity logs, all filtered by the org scope parameters.

---

### 8.2 Risk Registry (`/executive/registry`)

A read-only registry with the same columns and filters as the RM/CRM view, but accessible across the full org hierarchy. No validation, control, or task actions are available here.

---

## 9. Admin Features

The Admin role has **unrestricted system access** and is responsible for platform configuration and user management.

### 9.1 User Management (`/admin/users`)

Full CRUD for all users across all roles.

**Create User** (modal form):
- Name, email, role, department, company, group
- `POST /api/admin/users`

**Edit User** (inline or modal):
- Update any field
- `PATCH /api/admin/users`

**Delete User**:
- Soft or hard delete (depending on implementation)
- `DELETE /api/admin/users?id=<id>`

**List Users**:
- `GET /api/admin/users` — returns all users with counts of reported risks and assigned tasks

---

### 9.2 Bulk Risk Import (`/admin/import`)

Allows importing risks in bulk from an Excel file (`xlsx` package). The admin maps Excel columns to risk schema fields and the system creates all rows in the `Risk` table in one batch. Useful for migrating existing risk registers into the platform.

---

### 9.3 Workflow Configuration (`/admin/workflows`)

Visual interface for configuring the risk workflow — e.g., which statuses are valid transitions, custom notification rules, approval thresholds.

---

### 9.4 Form Builder (`/admin/form-builder`)

A configurable form builder that allows the admin to add, remove, or reorder fields in the risk submission form (e.g., adding custom fields relevant to specific business units).

---

### 9.5 Data Repositories (`/admin/repositories`)

Manage reference data — risk categories, department lists, control templates, standard operating procedures linked to risk types.

---

### 9.6 Admin Overview Dashboard (`/admin/overview`)

**System-wide stats**:
- Total users by role
- Total risks by level, category, department, status
- Task status breakdown
- Evidence upload count
- Recent activity (last 10 actions across all users)

**Business Owner Activity Table**:
Per-BO stats: risks reported, tasks completed, overdue tasks, last activity date.

**Behind the hood**: `GET /api/admin/overview` runs wide-aggregate Prisma queries across all models and returns a dashboard payload.

---

## 10. AI & Chat System

### 10.1 AI Copilot — Risk Identification (`POST /api/chat`)

**Purpose**: Convert a Business Owner's natural language description into structured, categorized risk data.

**Request**:
```json
{
  "message": "We are launching a new digital banking product...",
  "sessionId": "sess_abc123",
  "userId": "user_xyz"
}
```

**Processing**:
1. Retrieve `ChatSession` by `sessionId` (or create new).
2. Append the new user message to `messages`.
3. Build the prompt array: `[systemPrompt, ...messages]`.
4. Call `openai.chat.completions.create()` with `response_format: { type: "json_object" }`.
5. Parse the JSON response into `{ message, risks }`.
6. Update `ChatSession.draftRisks` with newly identified risks.
7. Return response to frontend.

**Response**:
```json
{
  "message": "Based on your digital banking launch, I've identified the following risks...\n\n**1. Data Privacy Breach (IT_CYBER)**...",
  "risks": [
    {
      "title": "Customer Data Privacy Breach",
      "category": "IT_CYBER",
      "description": "Unauthorized access to customer financial data...",
      "likelihood": 3,
      "impact": 5
    }
  ],
  "sessionId": "sess_abc123"
}
```

**UAE Regulatory Context injected into system prompt**:
- PDPL (UAE Personal Data Protection Law) — data handling obligations
- Central Bank of UAE regulations — financial product compliance
- MOHRE (Ministry of HR & Emiratisation) — labor law compliance
- RERA — real estate regulation
- ADGM / DIFC — financial free zone frameworks
- VAT (Value Added Tax) compliance obligations

---

### 10.2 Risk Manager AI Assistant (`POST /api/risk-manager/chat`)

**Purpose**: Give Risk Managers a conversational interface with full situational awareness of the live platform state.

**What makes this different**: Before calling OpenAI, the route handler fetches live platform data from the database and injects it as context:

```typescript
const [risks, controls, tasks, users] = await Promise.all([
  prisma.risk.findMany({ where: { status: { not: "DRAFT" } }, take: 25, ... }),
  prisma.control.findMany({ ... }),
  prisma.task.findMany({ ... }),
  prisma.user.findMany({ ... })
]);

const systemPrompt = `
You are an AI risk management assistant with access to live platform data.

Platform Summary:
- Total risks: ${risks.length} (${criticalCount} critical, ${highCount} high)
- Open controls: ${controls.length}
- Overdue tasks: ${overdueTasks.length}
- Team: ${users.map(u => `${u.name} (${u.role}, ${u.department})`).join(', ')}

Top risks:
${risks.map(r => `${r.riskId}: ${r.title} — ${r.riskLevel} (${r.category})`).join('\n')}

Overdue tasks:
${overdueTasks.map(t => `${t.taskId}: ${t.title} (assigned to ${t.assignedTo.name}, due ${t.dueDate})`).join('\n')}
`;
```

This means the assistant has real-time knowledge of the risk register, team, and task status at the moment of every query.

---

### 10.3 Voice Assistant — Yehya (`GET /api/realtime`)

**Purpose**: A voice-based AI assistant for hands-free interaction with the platform.

**Technology**: OpenAI Realtime API (WebRTC streaming) with the `gpt-4o-realtime-preview-2024-12-17` model.

**How it works**:
1. The frontend (`FloatingChat.tsx`) calls `GET /api/realtime` to obtain an **ephemeral token** (short-lived API key that expires after the session).
2. The backend creates a Realtime session with OpenAI with the Yehya system prompt and voice preset (`"verse"`).
3. The frontend establishes a WebRTC peer connection using the ephemeral token.
4. Audio streams bidirectionally — user speech is transcribed in real time, assistant voice is streamed back.
5. The frontend displays a live transcript and a visual "assistant speaking" indicator.

**Yehya's persona**:
- Name: Yehya (Arabic origin, culturally appropriate for UAE context)
- Tone: Warm, professional, conversational
- Response length: 2–3 sentences (optimized for voice UX)
- Knowledge: Platform features, risk terminology, UAE regulations

**Frontend state machine** (`FloatingChat.tsx`):
```typescript
type CallState = 'idle' | 'connecting' | 'active';

// State:
callState: CallState
isMuted: boolean
currentTranscript: string
assistantSpeaking: boolean
callLogs: Message[]  // full transcript history
```

---

### 10.4 Floating Chat Widget (`components/FloatingChat.tsx`)

A persistent floating button visible on every page (for authorized roles). Opens a drawer with two tabs:

**Chat Tab**: Standard text chat (routed to either `/api/chat` or `/api/risk-manager/chat` depending on role).

**Voice Tab**: 
- "Start Call" button initiates the WebRTC session with Yehya.
- Mute/unmute toggle.
- Visual waveform/speaking indicator.
- Transcript display.
- "End Call" to close the WebRTC connection.

---

## 11. API Endpoints Reference

### Risks

| Method | Endpoint | Query Params | Description |
|---|---|---|---|
| GET | `/api/risks` | `riskId`, `userId`, `department` | Fetch single risk or filtered list |
| POST | `/api/risks` | — | Create risks (bulk) from AI copilot |

**GET `/api/risks?riskId=RSK-046`** includes: controls, tasks, reportedBy user, assignedTo user.

**POST `/api/risks`** body:
```json
{
  "risks": [...],
  "userId": "user_id",
  "sessionId": "session_id"
}
```
Auto-generates sequential `riskId` values by counting existing risks in the DB.

---

### Chat / AI

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | AI copilot (risk identification) |
| POST | `/api/risk-manager/chat` | RM AI assistant with live data |
| GET | `/api/realtime` | Generate ephemeral Realtime API token |

---

### Validation

| Method | Endpoint | Actions |
|---|---|---|
| POST | `/api/risk-manager/validate` | `validate`, `accept`, `reject`, `request_changes` |

**Validate action** creates controls and tasks atomically in a Prisma transaction.

---

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/business-owner/tasks` | List BO's tasks or get task detail |
| PATCH | `/api/business-owner/tasks` | Update task (status, assessment fields) |
| POST | `/api/business-owner/tasks/upload` | Upload evidence file |
| DELETE | `/api/business-owner/tasks/upload` | Delete evidence |
| GET | `/api/risk-manager/tasks` | Get all tasks for RM review |

---

### Users

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users` | Lookup by role or email |
| GET | `/api/admin/users` | All users with aggregates |
| POST | `/api/admin/users` | Create user |
| PATCH | `/api/admin/users` | Update user |
| DELETE | `/api/admin/users` | Delete user |

---

### Dashboards

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/business-owner/dashboard` | BO task stats + alerts |
| GET | `/api/risk-manager/dashboard` | RM intelligence dashboard |
| GET | `/api/chief-risk-manager/dashboard` | CRM enterprise view |
| GET | `/api/executive/dashboard` | Board-level strategic dashboard |
| GET | `/api/admin/overview` | System-wide admin stats |

---

### Notifications & Comments

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/notifications` | Role-specific notification feed |
| POST | `/api/comments` | Post comment on task |

---

## 12. Data Export System

Defined in `lib/export-pdf.ts` using `jsPDF` + `jspdf-autotable`.

### Export Functions

#### `exportRegistryPDF(risks[])`
- Landscape orientation
- Columns: Risk ID, Title, Category, Department, Score, Level, Status, Controls, Owner
- Color-coded Level column: CRITICAL=red, HIGH=orange, MEDIUM=yellow, LOW=green
- Branding header with RiskAI logo and timestamp
- Footer: page numbers + confidentiality notice

#### `exportDashboardPDF(dashboardData)`
- Portrait orientation, 2+ pages
- Page 1: Statistics summary (total risks, by level, by category, overdue tasks)
- Page 2: High-priority risks table
- Color-coded cells throughout

#### `exportAdminOverviewPDF(overviewData)`
- Portrait, 3+ pages
- Page 1: Platform statistics
- Page 2: User roster with activity metrics
- Page 3: Risk distribution tables

#### `exportUsersPDF(users[])`
- Landscape orientation
- Columns: Name, Email, Role, Department, Company, Risks Reported, Tasks, Joined

---

## 13. Notification System

### How Notifications Are Generated

Notifications are not stored as a separate model — they are **derived from the state of existing records** at query time.

**`GET /api/notifications?userId=<id>`**:

1. Fetch the user's role.
2. If `BUSINESS_OWNER`:
   - Find tasks assigned to this user with status `PENDING` → "You have a new task assigned: [title]"
   - Find tasks with status `CHANGES_REQUESTED` → "Changes requested on task: [title]"
3. If `RISK_MANAGER` or `CHIEF_RISK_MANAGER`:
   - Find risks with status `SUBMITTED` → "New risk submitted for review: [title]"
   - Find tasks with status `SUBMITTED` → "Task submitted for review: [title]"
4. Return array of `{ id, type, message, link, createdAt }` objects.

**`NotificationBell` component** (`components/NotificationBell.tsx`):
- Fetches notifications on mount.
- Shows badge count on the bell icon.
- Dropdown lists notifications with links.
- Clicking navigates to the relevant page.

---

## 14. Risk & Task Lifecycle

### 14.1 Risk Lifecycle

```
DRAFT
  │  (BO confirms risks in copilot wizard)
  ▼
SUBMITTED ──────────────────────────────────────────────────────┐
  │  (RM opens for review)                                       │
  ▼                                                             │
IN_REVIEW ◄──────────────────────────────────────────────────┐  │
  │  RM takes action:                                         │  │
  ├──[validate]─────────────────────────────────────────┐    │  │
  ├──[accept]──────────────────────────────────────┐    │    │  │
  ├──[reject]──────────────────────────────────┐   │    │    │  │
  └──[request_changes]─────────────────────────┼───┼────┘    │  │
                                               ▼   ▼         │  │
                                           REJECTED ACCEPTED  │  │
                                                         │    │  │
                                                         ▼    │  │
                                                   VALIDATED  │  │
                                                         │    │  │
                                         (Controls + Tasks    │  │
                                          auto-created)       │  │
                                                         │    │  │
                                         (BO completes all    │  │
                                          tasks)              │  │
                                                         ▼    │  │
                                                    MITIGATED  │  │
```

---

### 14.2 Task Lifecycle

```
PENDING (RM creates from control validation)
  │  (BO starts work)
  ▼
IN_PROGRESS
  │  (BO fills assessment + uploads evidence)
  ▼
SUBMITTED ◄──────────────────────┐
  │  (RM reviews)                │
  ├──[approve]──────────────┐    │
  └──[request_changes]──────┼────┘ (BO revises)
                            ▼
                        COMPLETED
                        
Note: If dueDate passes without COMPLETED, isOverdue=true (computed field)
      Status can also be set to OVERDUE explicitly
```

---

### 14.3 Sequential ID Generation

Both risks and tasks use human-readable sequential IDs generated at creation time:

```typescript
// For risks
const existingRisks = await prisma.risk.count();
const riskId = `RSK-${String(existingRisks + 1).padStart(3, '0')}`;
// → "RSK-001", "RSK-002", etc.

// For tasks
const existingTasks = await prisma.task.count();
const taskId = `TSK-${String(existingTasks + 1).padStart(3, '0')}`;
```

This ensures IDs are predictable and auditable, though it can create collisions in high-concurrency scenarios (a known tradeoff in the current implementation).

---

## 15. Scoring & Risk Calculations

### 15.1 Inherent Risk Score

```
Inherent Score = Likelihood × Impact
```

Where Likelihood and Impact are both integers from 1–5.

**Scale**:
```
1 = Rare / Negligible
2 = Unlikely / Minor
3 = Possible / Moderate
4 = Likely / Major
5 = Almost Certain / Severe
```

### 15.2 Risk Level Mapping

```
Score 1–5   → LOW
Score 6–11  → MEDIUM
Score 12–19 → HIGH
Score 20–25 → CRITICAL
```

This maps to the standard **5×5 risk matrix** used in enterprise risk management.

### 15.3 Control Rating

```
Total Control Rating = Design Rating + Effectiveness Rating
```

Where each is 1–5, giving a combined score of 2–10.

**Adequacy classification**:
- `Effective`: High total rating (well-designed AND working)
- `Partial`: Medium total rating (some gaps)
- `Ineffective`: Low total rating (needs redesign or replacement)
- `Not Assessed`: No ratings provided yet

### 15.4 AI vs. Human Ratings

The system stores both `aiLikelihood`/`aiImpact` (from the GPT-4o suggestion) and the final `likelihood`/`impact` (set/confirmed by the Risk Manager). This enables auditability — you can see where human judgment diverged from the AI's assessment.

---

## 16. Frontend Architecture & Data Flow

### 16.1 Page Rendering Model

All dashboard and list pages are **Client Components** (`"use client"`) because they:
- Use `useState` and `useEffect` for data fetching
- Need user interaction (filters, modals, form submissions)
- Render dynamic charts (Recharts requires browser APIs)

This means data fetching happens **client-side** via `fetch()` calls to the API routes after the initial page load.

**Typical pattern**:
```typescript
"use client";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ department: '', company: '' });

  useEffect(() => {
    fetch(`/api/risk-manager/dashboard?department=${filters.department}&company=${filters.company}`)
      .then(r => r.json())
      .then(data => { setData(data); setLoading(false); });
  }, [filters]);

  if (loading) return <LoadingSkeleton />;
  return <DashboardUI data={data} onFilterChange={setFilters} />;
}
```

### 16.2 Form Submission Pattern

All mutations (create, update, delete) go through `fetch()` with appropriate HTTP methods:

```typescript
// Example: Risk Manager validates a risk
const handleValidate = async () => {
  const res = await fetch('/api/risk-manager/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      riskId,
      action: 'validate',
      likelihood: selectedLikelihood,
      impact: selectedImpact,
      controls: controlsForms
    })
  });
  const data = await res.json();
  if (res.ok) router.push('/risk-manager/dashboard');
  else setError(data.error);
};
```

### 16.3 Org Hierarchy Cascade Filters

Several dashboards implement **cascading filter dropdowns**. Selecting a `company` filters the `department` dropdown to only show departments within that company. This is implemented in the frontend using derived state:

```typescript
const availableDepartments = useMemo(
  () => allDepartments.filter(d => d.company === selectedCompany),
  [selectedCompany, allDepartments]
);
```

### 16.4 Shared Components

| Component | Location | Purpose |
|---|---|---|
| `Sidebar` | `components/Sidebar.tsx` | Role-based nav, user profile, theme toggle |
| `FloatingChat` | `components/FloatingChat.tsx` | Chat + voice AI widget (all pages) |
| `ThemeProvider` | `components/ThemeProvider.tsx` | Dark/light context with localStorage |
| `NotificationBell` | `components/NotificationBell.tsx` | Notification dropdown in Sidebar |
| `MarkdownRenderer` | `components/MarkdownRenderer.tsx` | Renders AI response markdown |

---

## 17. Theme & UI System

### 17.1 Dark/Light Theme

`ThemeProvider` wraps the entire app. Theme preference is persisted in `localStorage`. A toggle button in the Sidebar switches between modes.

CSS variables power the theme:
```css
:root {
  --bg-primary: #0f172a;
  --bg-secondary: #1e293b;
  --text-primary: #f8fafc;
  --text-muted: #94a3b8;
  --border-color: rgba(255, 255, 255, 0.1);
}
[data-theme="light"] {
  --bg-primary: #f8fafc;
  --bg-secondary: #ffffff;
  --text-primary: #0f172a;
  --text-muted: #64748b;
  --border-color: rgba(0, 0, 0, 0.1);
}
```

### 17.2 Risk Level Color System

Consistent color coding is used across all views:
```
CRITICAL → Red    (#ef4444 / bg-red-500)
HIGH     → Orange (#f97316 / bg-orange-500)
MEDIUM   → Yellow (#eab308 / bg-yellow-500)
LOW      → Green  (#22c55e / bg-green-500)
```

### 17.3 Glass Morphism Cards

Dashboard cards use a semi-transparent glass effect:
```css
background: rgba(255, 255, 255, 0.05);
backdrop-filter: blur(10px);
border: 1px solid rgba(255, 255, 255, 0.1);
border-radius: 12px;
```

### 17.4 Animations

Framer Motion handles:
- Page-level fade-in transitions
- Card entrance animations (staggered `y: 20 → 0`)
- Modal open/close transitions
- Floating button animation on the chat widget

---

## 18. How Everything Works Together

To understand the platform holistically, here is the **end-to-end journey** of a single risk from birth to resolution:

### Step 1: Business Owner identifies a risk
A department manager opens `/business-owner/report-risk`. They describe their new payroll outsourcing project in the chat window. GPT-4o identifies three risks: **Payroll Data Breach (IT_CYBER)**, **Employment Contract Non-Compliance (COMPLIANCE)**, and **Vendor Lock-in (OPERATIONAL)**. The BO deselects the last one and confirms the first two. A POST to `/api/risks` creates `RSK-042` and `RSK-043` in SUBMITTED status. A `ChatSession` record is updated with `step: 3`.

### Step 2: Risk Manager is notified
The RM opens their platform. The `NotificationBell` badge shows 2 new items. Clicking shows "New risk submitted for review: Payroll Data Breach." The RM navigates to `/risk-manager/review`, sees both risks in the pending queue, and opens `RSK-042`.

### Step 3: Risk Manager validates
The RM reviews the AI-suggested ratings (Likelihood: 3, Impact: 5) and agrees. They add two controls: a **PREVENTIVE** control ("Encrypt payroll data at rest and in transit") assigned to the IT lead, and a **DETECTIVE** control ("Monthly access log audit") assigned to the compliance officer. On submit, `POST /api/risk-manager/validate` atomically creates `CTL-018`, `CTL-019`, `TSK-031`, `TSK-032`. Risk status becomes VALIDATED.

### Step 4: Business Owner executes tasks
The IT lead opens their dashboard. They see task `TSK-031`. They implement encryption, write up the effectiveness assessment, upload a screenshot of the encryption configuration as evidence, and submit. Status becomes SUBMITTED. The RM is notified.

### Step 5: Risk Manager reviews and completes
The RM opens `TSK-031`, reads the assessment, reviews the evidence screenshot, and marks it COMPLETED. When all tasks for `RSK-042` are done, the risk moves to MITIGATED.

### Step 6: Executives see the picture
The Executive opens `/executive/dashboard`. The system shows that the Finance department's IT_CYBER risk exposure has decreased (one fewer HIGH risk). The Chief Risk Manager sees in their dashboard that the RM resolved 2 risks this week with 4 tasks completed on time.

### The AI layer is present at every stage:
- **Risk identification**: GPT-4o turns vague descriptions into structured risk data.
- **RM assistant**: The RM can ask "Show me all overdue tasks in Finance this quarter" and get a live answer.
- **Voice assistant**: Any user can ask Yehya hands-free questions about the platform.
- **Contextual guidance**: UAE-specific regulatory references are baked into every AI interaction.

This tight integration between structured workflow (Prisma DB), intelligent automation (GPT-4o), and role-appropriate UX (Next.js pages) is what makes RiskAI more than a risk register — it's a full GRC operating system.
