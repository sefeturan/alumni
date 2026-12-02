# Alumni Network - Backend API

## 🎨 Brand & Design System

- [Brand Guide](brand.md) — brand personality, voice, and visual identity.
- [Design System](DESIGN.md) — UI foundations, components, page templates, and responsive/accessibility rules.

<a id="brand-guide"></a>
<a id="design-system"></a>

[![Node.js](https://img.shields.io/badge/Node.js-v18+-green.svg)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-blue.svg)](https://www.docker.com/)
[![Swagger](https://img.shields.io/badge/Swagger-API%20Docs-85EA2D?logo=swagger&logoColor=black)](http://localhost:5000/api/swagger)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](#license)

Backend RESTful API and communication service for the **Alumni Networking Platform**, a dedicated web application connecting university and school graduates to network, collaborate, share career opportunities, and communicate.

---

## 📌 Table of Contents
- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [MVC Architecture & Project Structure](#mvc-architecture--project-structure)
  - [MVC Architecture Overview](#mvc-architecture-overview)
  - [Architectural Layers](#architectural-layers)
  - [Out Services Layer (Mailing)](#out-services-layer-mailing)
  - [Request Lifecycle (Flow Diagram)](#request-lifecycle-flow-diagram)
  - [Directory, Folder & File Structure](#directory-folder--file-structure)
  - [Detailed Component Breakdown](#detailed-component-breakdown)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
  - [1. Clone Repository](#1-clone-repository)
  - [2. Environment Configuration](#2-environment-configuration)
  - [3. Running with Docker (Recommended)](#3-running-with-docker-recommended)
  - [4. Running Locally without Docker](#4-running-locally-without-docker)
- [Available Scripts](#available-scripts)
- [API Overview](#api-overview)
- [📘 Swagger API Documentation](#-swagger-api-documentation)
- [🛡 Middlewares & Guardian Architecture](#-middlewares--guardian-architecture)
- [📧 Out Services & Mailing Architecture](#-out-services--mailing-architecture)
- [💼 Domain-Driven Design (DDD) & JobPosting](#-domain-driven-design-ddd--jobposting)
- [📮 Postman & Invalid Request Testing](#-postman--invalid-request-testing)
- [Contributing](#contributing)
- [License](#license)

---

## 📖 About the Project

The **Alumni Networking Platform** is designed to bridge the gap between graduates, current students, and academic institutions. This repository hosts the backend services providing:
- Secure authentication and role-based access control.
- Alumni directory search and profile management.
- Real-time and direct communication channels.
- Career updates, job boards, and community discussions.

---

## 🚀 Key Features

- 🔐 **Authentication & Authorization**: JWT-based user authentication, password hashing with bcrypt, and role-based permissions (Student, Alumni, Admin).
- 👤 **Alumni Directory & Profiles**: Rich profiles with graduation year, department, current company/title, skills, and social links.
- 💬 **Communication & Messaging**: Direct messaging and discussion forum/board capabilities for alumni interactions.
- 💼 **Job & Opportunity Board**: Share job openings, internships, and mentorship opportunities.
- 🐳 **Containerized Setup**: Pre-configured `Dockerfile` and `docker-compose.yml` for seamless development and deployment.

---

## 🛠 Tech Stack

- **Runtime Environment**: [Node.js](https://nodejs.org/) (JavaScript)
- **Web Framework**: Express.js
- **Database**: PostgreSQL / MongoDB (configurable via environment variables)
- **Authentication**: JSON Web Tokens (JWT) & bcrypt / scrypt session cookies
- **Real-Time Messaging**: Socket.io / WebSockets (optional)
- **Outbound Mailing (`Out Services`)**: SMTP / transactional email provider adapter (`nodemailer` / external mail API)
- **Containerization**: [Docker](https://www.docker.com/) & Docker Compose

---

## 📂 MVC Architecture & Project Structure

The application is structured following a **layered MVC (Model-View-Controller)** architectural pattern, enriched with dedicated **Service**, **Out Services**, and **Middleware** layers to separate internal business rules, external outbound integrations (such as mailing), and HTTP request/response handling.

### 🏛 MVC Architecture Overview

| Layer | Directory | Responsibility / Role in App |
| :--- | :--- | :--- |
| **Model** | `models/` & `src/models/` | Represents the data layer, schemas, database entities, and validation rules (e.g., User, Announcement, JobPosting, Application models). |
| **View** | `views/` & `src/views/` | The presentation layer containing client-facing templates and static HTML documents served to the user (e.g., landing page, about page, auth & admin views). |
| **Controller** | `controllers/` & `src/controllers/` | Coordinates the flow between Models, Services, Out Services, and Views. Receives client HTTP requests, invokes business logic, and returns formatted responses (JSON or rendered views). |
| **Routes** | `routes/` & `src/routes/` | Maps HTTP methods and URL paths (endpoints) to their corresponding controller functions or views. |

---

### 🧱 Architectural Layers

To keep responsibilities decoupled and maintainable, the codebase is organized into clear vertical and horizontal layers:

| # | Layer | Directory | Responsibility & Dependency Rules |
| :- | :--- | :--- | :--- |
| 1 | **Presentation / View Layer** | `views/`, `src/views/`, `styles/`, `src/public/` | Renders HTML pages, UI forms, stylesheets, and client-side scripts. Contains no business or persistence logic. |
| 2 | **Routing Layer** | `routes/`, `src/routes/` | Defines REST API (`/api/*`) and Web MVC routes, attaches route-level middlewares, and dispatches requests to Controllers. |
| 3 | **Middleware Layer** | `middlewares/`, `src/middlewares/` | Intercepts requests/responses for cross-cutting concerns: terminal request logging (`logger.js`), session auth & RBAC (`auth.js`, `authNav.js`), and error handling (`guardian404.js`, `guardian5xx.js`). |
| 4 | **Controller Layer** | `controllers/` | Parses HTTP params/body, performs request-level validation, delegates domain operations to Services/Models, and returns JSON or HTML views. |
| 5 | **Service Layer** | `src/services/` | Encapsulates core **internal** business logic and domain workflows (e.g., `password.js` hashing/verification, multi-step orchestration) decoupled from Express HTTP objects. |
| 6 | **Out Services Layer** | `src/out-services/` | Encapsulates **outbound external service integrations** — primarily **Mailing** (SMTP / transactional email providers). Isolates third-party transport details from internal Services and Controllers. |
| 7 | **Model / Data Access Layer** | `models/`, `src/models/`, `database/` | Domain entities, DDD invariants, PostgreSQL queries, schema migrations (`database/migrations/`), factories, and seeders. |
| 8 | **Config & Utility Layer** | `config/`, `src/utils/` | Centralizes environment variables, PostgreSQL pool (`config/db.js`), Swagger OpenAPI spec (`config/swagger.js`), and shared helpers. |

#### Layer Dependency Direction
```text
Routes ──▶ Middlewares ──▶ Controllers ──▶ Services ──▶ Models / Database
                                                │
                                                └──▶ Out Services (Mailing / External APIs)
```

---

### 📧 Out Services Layer (Mailing)

**Out Services** (`src/out-services/`) represents the dedicated outbound integration boundary of the application, separating **external communication** from internal **Services** (`src/services/`). In this project, **Out Services is primarily used for Mailing**:

- **Separation of Concerns**: Internal `services/` orchestrate domain logic (e.g., user registration, announcement publishing, job application submission), while `out-services/` handles outbound email delivery without polluting controllers or models with SMTP/SDK details.
- **Provider Abstraction**: Wraps the underlying mail transport (e.g., Nodemailer SMTP, SendGrid, Resend, or AWS SES) behind a single internal interface (e.g., `mailService.js`) so providers can be switched via configuration.
- **Template & Payload Formatting**: Builds consistent subject lines, HTML/plain-text email bodies, and sender metadata for platform notifications.
- **Primary Mailing Flows**:
  - Account onboarding & verification emails on registration.
  - Password reset & security notification emails.
  - Announcement broadcast emails for important alumni/student updates.
  - Job posting & application status notification emails.

#### Supporting Architectural Layers (Summary)
- **Services (`src/services/`)**: Encapsulates internal business logic and domain operations decoupled from HTTP controllers.
- **Out Services (`src/out-services/`)**: Encapsulates outbound external integrations, specifically **mailing** (SMTP / transactional email dispatch).
- **Middlewares (`middlewares/`, `src/middlewares/`)**: Intercepts requests for authentication/RBAC, navigation state, logging, and 404/5xx error guardianship.
- **Config (`config/`)**: Centralizes database connections, environment variables, Swagger docs, and mail transport settings.
- **Utils (`src/utils/`)**: Reusable helper functions, formatters, and utility modules across the codebase.

---

### 🔄 Request Lifecycle (Flow Diagram)

```text
 ┌────────────┐
 │   Client   │ (Browser / Mobile / Postman)
 └──────┬─────┘
        │ HTTP Request (e.g. POST /auth/register, POST /api/announcements)
        ▼
 ┌──────────────┐
 │    app.js    │ Express Entrypoint & Global Middlewares (Logger, CORS, Auth, Body Parser)
 └──────┬───────┘
        │ Dispatches to matching route
        ▼
 ┌──────────────┐
 │   routes/    │ Routing Layer (API & Web MVC endpoint definitions)
 └──────┬───────┘
        │ Passes through Middlewares (Auth, RBAC, Validation)
        ▼
 ┌──────────────┐
 │ controllers/ │ Controller Layer (Request Handling & Orchestration)
 └──────┬───────┘
        ├──────────────────────────┬──────────────────────────┐
        ▼                          ▼                          ▼
 ┌──────────────┐           ┌──────────────┐           ┌──────────────┐
 │src/services/ │           │   models/    │           │    views/    │
 │Service Layer │           │ Model / Data │           │  View Layer  │
 └──────┬───────┘           └──────┬───────┘           └──────┬───────┘
        │                          │                          │
        │ Dispatches outbound notifications                   │
        ▼                          │                          │
 ┌──────────────────┐              │                          │
 │src/out-services/ │              │                          │
 │ Out Services     │              │                          │
 │ (Mailing / SMTP) │              │                          │
 └──────┬───────────┘              │                          │
        │                          │                          │
        ▼                          │                          │
 ┌──────────────────┐              │                          │
 │  Mail Provider   │              │                          │
 │ (SMTP / API)     │              │                          │
 └──────────────────┘              │                          │
        ┌──────────────────────────┴──────────────────────────┘
        │ Response (HTML / JSON)
        ▼
 ┌────────────┐
 │   Client   │
 └────────────┘
```

---

### 🗂 Directory, Folder & File Structure

Below is the complete project directory layout including currently existing files and architectural directories:

```text
alumni-main/
├── logs/                      # [Logs] Error and operational system logs
│   └── error.log              # Error log file written by 5xx Guardian
├── postman/                   # [API Client] Postman workspaces and collections
│   ├── Alumni_Network_API.postman_collection.json # Valid & Invalid request test collection
│   └── globals/
├── src/
│   ├── app.js                 # [Entrypoint] Express setup, middlewares, port listener, route bindings
│   ├── config/                # [Configuration] Database connections, environment & Swagger OpenAPI setup
│   │   └── swagger.js         # OpenAPI 3.0 / Swagger UI configuration for Users & Announcements
│   ├── controllers/           # [Controller Layer] Request handlers connecting Routes with Models
│   │   ├── AnnouncementController.js     # Traditional MVC web controller for announcements management view
│   │   ├── ApiAnnouncementController.js  # RESTful JSON API controller for announcement CRUD operations
│   │   ├── ApiUserController.js          # RESTful JSON API controller for User CRUD operations
│   │   └── UserController.js             # Traditional MVC web controller for User views & forms
│   ├── middlewares/           # [Middlewares] Logging, 404 & 5xx Guardians
│   │   ├── guardian404.js     # Intercepts unhandled routes (JSON with reason or redirects to /404)
│   │   ├── guardian5xx.js     # Catches unhandled server exceptions, logs to logs/error.log
│   │   └── logger.js          # Terminal request logger (raw time, method, route, res type, duration)
│   ├── models/                # [Model Layer] In-memory data models providing full CRUD operations
│   │   ├── Announcement.js    # In-memory Announcement model (news, notifications, events)
│   │   ├── JobPosting.js      # JobPosting domain model (title <= 120 chars, company required, city)
│   │   └── User.js            # In-memory User model providing full CRUD operations
│   ├── routes/                # [Routing Layer] API & View endpoint definitions
│   │   ├── about.js           # Route serving the About page view (/about)
│   │   ├── announcement.js    # Web MVC routes for announcements management (/announcements)
│   │   ├── apiAnnouncement.js # RESTful API routes mounted at /api/announcements
│   │   ├── apiUser.js         # RESTful API routes mounted at /api/users
│   │   ├── sum.js             # Route performing arithmetic summation (/sum/:number1/:number2)
│   │   └── user.js            # Traditional MVC web routes mounted at /users
│   ├── services/              # [Service Layer] Internal business logic & domain workflows (e.g. password.js)
│   ├── out-services/          # [Out Services Layer] Outbound external integrations (Mailing / SMTP / Email APIs)
│   │   ├── mailService.js     # Central mailing facade (welcome, reset, announcement & job notifications)
│   │   ├── providers/         # Mail transport adapters (SMTP / Nodemailer, SendGrid, Resend, etc.)
│   │   └── templates/         # Reusable HTML & plain-text email templates
│   ├── utils/                 # [Utilities] Helper functions, logging, and common tools
│   └── views/                 # [View Layer] Front-end presentation templates and HTML files
│       ├── 404.html           # Generic 404 Not Found error page
│       ├── about.html         # About page UI template for Alumni Network Platform
│       ├── announcement-detail.html # Dedicated announcement reading view (GET /announcements/:id)
│       ├── announcement-edit.html   # Announcement edit form view (GET /announcements/:id/edit)
│       ├── announcements.html # Announcement management interface with publishing form & list
│       ├── index.html         # Interactive landing page UI for Alumni Network Platform
│       ├── user-detail.html   # User profile detail view (GET /users/:id)
│       ├── user-edit.html     # User profile edit form view (GET /users/:id/edit)
│       └── users.html         # Users management view with registration form and listing table
├── .env                       # Local environment variables file (ignored by git)
├── .env.example               # Template environment variables for setup
├── .gitignore                 # Files and directories ignored by Git
├── ddd.md                     # Domain-Driven Design (DDD) specifications & business rules
├── package.json               # Project manifest, npm dependencies, and npm scripts
├── package-lock.json          # Deterministic dependency tree lockfile
└── README.md                  # Comprehensive project documentation
```

---

### 🔍 Detailed Component Breakdown

| Type | Path / Name | Layer | Description |
| :--- | :--- | :--- | :--- |
| **File** | [`src/app.js`](file:///Users/sefeturan/Downloads/alumni-main/src/app.js) | **Entrypoint** | Initializes Express, mounts middlewares (Logger, 404 & 5xx Guardians), Swagger UI, core endpoints, User and Announcement routes. |
| **Directory** | `src/config/` | **Config** | Manages environment-specific configurations and Swagger documentation setups. |
| **File** | [`src/config/swagger.js`](file:///Users/sefeturan/Downloads/alumni-main/src/config/swagger.js) | **Config / Docs** | OpenAPI 3.0 specification defining schemas and endpoints for Users and Announcements. |
| **Directory** | `src/middlewares/`| **Middleware**| Custom Express middlewares for request logging and error guardianship. |
| **File** | [`src/middlewares/logger.js`](file:///Users/sefeturan/Downloads/alumni-main/src/middlewares/logger.js) | **Middleware** | Outputs `[raw time] [method] [route] [status] [res type] [duration]` to terminal. |
| **File** | [`src/middlewares/guardian404.js`](file:///Users/sefeturan/Downloads/alumni-main/src/middlewares/guardian404.js) | **Middleware** | Intercepts unmatched routes: returns JSON with `reason` for APIs or redirects web requests to `/404`. |
| **File** | [`src/middlewares/guardian5xx.js`](file:///Users/sefeturan/Downloads/alumni-main/src/middlewares/guardian5xx.js) | **Middleware** | Error handler logging stack traces to `logs/error.log` and returning safe 500 error responses. |
| **Directory** | `src/models/` | **Model** | In-memory data models with asynchronous CRUD methods. |
| **File** | [`src/models/Announcement.js`](file:///Users/sefeturan/Downloads/alumni-main/src/models/Announcement.js) | **Model** | In-memory Announcement model (`create`, `findAll`, `findById`, `findByIdAndUpdate`, `findByIdAndDelete`). |
| **File** | [`src/models/JobPosting.js`](file:///Users/sefeturan/Downloads/alumni-main/src/models/JobPosting.js) | **Model** | JobPosting domain entity model enforcing DDD rules (title max 120 chars, company required, city). |
| **File** | [`src/models/User.js`](file:///Users/sefeturan/Downloads/alumni-main/src/models/User.js) | **Model** | In-memory User data model with asynchronous CRUD methods. |
| **Directory** | `src/views/` | **View** | Front-end templates and interfaces for user and announcement management. |
| **File** | [`src/views/404.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/404.html) | **View** | Generic 404 error page with quick navigation back to home, users, and announcements. |
| **File** | [`src/views/announcements.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/announcements.html) | **View** | Management interface for creating and listing announcements (`GET /announcements`). |
| **File** | [`src/views/announcement-detail.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/announcement-detail.html) | **View** | Detailed announcement view (`GET /announcements/:id`). |
| **File** | [`src/views/announcement-edit.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/announcement-edit.html) | **View** | Edit form for updating announcements (`GET /announcements/:id/edit`). |
| **File** | [`src/views/users.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/users.html) | **View** | User management view with registration form and listing table (`GET /users`). |
| **File** | [`src/views/user-detail.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/user-detail.html) | **View** | Dedicated single user profile view page (`GET /users/:id`). |
| **File** | [`src/views/user-edit.html`](file:///Users/sefeturan/Downloads/alumni-main/src/views/user-edit.html) | **View** | Pre-filled profile update form view page (`GET /users/:id/edit`). |
| **Directory** | `src/controllers/`| **Controller** | Handles HTTP requests, calls models, and generates responses/views. |
| **File** | [`src/controllers/AnnouncementController.js`](file:///Users/sefeturan/Downloads/alumni-main/src/controllers/AnnouncementController.js) | **Controller** | Traditional MVC controller for announcement management views and form actions. |
| **File** | [`src/controllers/ApiAnnouncementController.js`](file:///Users/sefeturan/Downloads/alumni-main/src/controllers/ApiAnnouncementController.js) | **Controller** | RESTful JSON API controller for announcement CRUD endpoints. |
| **File** | [`src/controllers/ApiUserController.js`](file:///Users/sefeturan/Downloads/alumni-main/src/controllers/ApiUserController.js) | **Controller** | RESTful JSON API controller for User CRUD operations. |
| **File** | [`src/controllers/UserController.js`](file:///Users/sefeturan/Downloads/alumni-main/src/controllers/UserController.js) | **Controller** | Traditional MVC controller for User views, listings, and form submissions. |
| **Directory** | `src/routes/` | **Routing** | Maps HTTP URLs to corresponding controllers. |
| **File** | [`src/routes/announcement.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/announcement.js) | **Routing / Web** | Web routes mounted at `/announcements` for announcement views and actions. |
| **File** | [`src/routes/apiAnnouncement.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/apiAnnouncement.js) | **Routing / API** | REST API routes mounted at `/api/announcements`. |
| **File** | [`src/routes/apiUser.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/apiUser.js) | **Routing / API** | Routes HTTP requests to `ApiUserController` (mounted at `/api/users`). |
| **File** | [`src/routes/user.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/user.js) | **Routing / Web** | Routes HTTP requests to `UserController` (mounted at `/users`). |
| **File** | [`src/routes/about.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/about.js) | **Routing / View** | Delivers the `about.html` view upon receiving `GET /about`. |
| **File** | [`src/routes/sum.js`](file:///Users/sefeturan/Downloads/alumni-main/src/routes/sum.js) | **Routing / Logic**| Handles path parameters at `GET /sum/:number1/:number2` and returns the calculation result. |
| **Directory** | `src/services/` | **Service** | Manages internal application business rules, password hashing (`password.js`), and domain workflows. |
| **Directory** | `src/out-services/` | **Out Services (Mailing)** | Outbound external service layer dedicated to email delivery, mail provider adapters, and notification templates. |
| **File** | `src/out-services/mailService.js` | **Out Services / Mailing** | Mailing adapter interface for sending transactional emails (welcome, password reset, announcements, job alerts). |
| **Directory** | `src/utils/` | **Utility** | Shared helper functions (formatters, response helpers, math utilities). |
| **File** | [`ddd.md`](file:///Users/sefeturan/Downloads/alumni-main/ddd.md) | **Architecture** | Domain-Driven Design definitions, Aggregates, and JobPosting business rules. |
| **File** | [`.env.example`](file:///Users/sefeturan/Downloads/alumni-main/.env.example) | **Config** | Environment variable blueprint specifying `PORT`, `DATABASE_URL`, `JWT_SECRET`, etc. |
| **File** | [`package.json`](file:///Users/sefeturan/Downloads/alumni-main/package.json) | **Config** | Node.js project configuration, npm run scripts (`start`, `dev`), and dependencies. |

---

## 📋 Prerequisites

Ensure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/) (bundled with Node.js)
- [Docker](https://www.docker.com/products/docker-desktop) and [Docker Compose](https://docs.docker.com/compose/)

---

## ⚡ Getting Started

### 1. Clone Repository

```bash
git clone https://github.com/<your-username>/alumni.git
cd alumni
```

### 2. Environment Configuration

Create a `.env` file based on the `.env.example`:

```bash
cp .env.example .env
# or: cp .example.env .env
```

Configure your environment variables:

```env
PORT=5001
NODE_ENV=development

# Database Settings
DATABASE_URL=postgres://user:password@db:5432/alumni_db
# or for MongoDB:
# MONGO_URI=mongodb://db:27017/alumni_db

# Security & Tokens
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d

# CORS Configuration
CORS_ORIGIN=http://localhost:3000

# Out Services — Mailing Configuration (SMTP / Email Provider)
MAIL_PROVIDER=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
MAIL_FROM="Alumni Network <no-reply@alumni.example.com>"
```

### AI Assistant (Ollama Cloud or Local)

The home page includes a Turkish alumni assistant. Only signed-in members can send messages. It uses Ollama Cloud when `OLLAMA_API_KEY` is configured; otherwise it can use a local Ollama installation.

For Ollama Cloud, set these values in the ignored `.env` file or in the app host's private environment settings:

```env
OLLAMA_BASE_URL=https://ollama.com
OLLAMA_MODEL=gemma4:31b
OLLAMA_API_KEY=your_private_ollama_api_key
```

Create a key in [Ollama API keys](https://ollama.com/settings/keys). The server sends it to `https://ollama.com/api/chat` as a Bearer token; the browser never receives the key. Keep it out of source control and frontend files. Ollama's Free plan includes starter credits and starter models; cloud requests can stop when free credits run out. Check your Ollama usage and billing settings before adding credits.

To use a completely local model instead, remove `OLLAMA_API_KEY`, set `OLLAMA_BASE_URL=http://127.0.0.1:11434`, and set `OLLAMA_MODEL=qwen2.5:1.5b`. Install [Ollama](https://ollama.com/download), then run `ollama run qwen2.5:1.5b` on the app host. The model download is about 986 MB.

After configuring either option, restart the Alumni Network app, sign in, and open **Mezun Asistanı** on the home page. The chat API is `POST /api/ai/chat`; it accepts a `messages` array with `user` and `assistant` roles.

---

### 3. Running with Docker (Recommended)

Build and start the application along with the database service:

```bash
# Build and run containers in the background
docker-compose up --build -d

# View live container logs
docker-compose logs -f app

# Stop the running containers
docker-compose down
```

The API will be available at: `http://localhost:5000`

---

### 4. Running Locally without Docker

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start in development mode** (with hot reload):
   ```bash
   npm run dev
   ```

3. **Start in production mode**:
   ```bash
   npm start
   ```

---

## 📜 Available Scripts

Inside `package.json`, the following scripts are typically used:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the development server with live reload |
| `npm start` | Starts the production server |
| `npm test` | Runs the test suite |
| `npm run lint` | Checks code style and syntax errors |

---

## 🔌 API Overview & Documentation

> 📖 **Interactive Swagger UI:** Visit [`http://localhost:5001/api-docs`](http://localhost:5001/api-docs) to test and inspect all endpoints interactively in your browser. Raw OpenAPI spec: [`/swagger.json`](http://localhost:5001/swagger.json).

### 👥 User Endpoints (Implemented)

| Method | Endpoint | Layer / Controller | Description | Access |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | REST API (`ApiUserController`) | List all users (supports `?role=`, `?department=`) | Public |
| `POST` | `/api/users` | REST API (`ApiUserController`) | Create a new user (JSON body) | Public |
| `GET` | `/api/users/:id` | REST API (`ApiUserController`) | Get single user by UUID (JSON) | Public |
| `PUT` | `/api/users/:id` | REST API (`ApiUserController`) | Update user by UUID (JSON) | Public |
| `DELETE` | `/api/users/:id` | REST API (`ApiUserController`) | Delete user by UUID | Public |
| `GET` | `/users` | Web MVC (`UserController`) | List all users (HTML View) | Public |
| `POST` | `/users` | Web MVC (`UserController`) | Create user via web form & redirect | Public |
| `GET` | `/users/:id` | Web MVC (`UserController`) | Show user profile page (HTML View) | Public |
| `POST` | `/users/:id/update` | Web MVC (`UserController`) | Update user from web form & redirect | Public |
| `POST` | `/users/:id/delete` | Web MVC (`UserController`) | Delete user from web & redirect | Public |

### 📢 Announcement Endpoints (Implemented)

| Method | Endpoint | Layer / Controller | Description | Access |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | REST API (`ApiAnnouncementController`) | List all announcements (supports `?category=`, `?priority=`) | Public |
| `POST` | `/api/announcements` | REST API (`ApiAnnouncementController`) | Create a new announcement (JSON body) | Public |
| `GET` | `/api/announcements/:id` | REST API (`ApiAnnouncementController`) | Get single announcement by UUID (JSON) | Public |
| `PUT` | `/api/announcements/:id` | REST API (`ApiAnnouncementController`) | Update announcement by UUID (JSON) | Public |
| `DELETE` | `/api/announcements/:id` | REST API (`ApiAnnouncementController`) | Delete announcement by UUID | Public |
| `GET` | `/announcements` | Web MVC (`AnnouncementController`) | Management interface & list view (HTML) | Public |
| `POST` | `/announcements` | Web MVC (`AnnouncementController`) | Publish announcement via web form & redirect | Public |
| `GET` | `/announcements/:id` | Web MVC (`AnnouncementController`) | Show announcement detail page (HTML View) | Public |
| `GET` | `/announcements/:id/edit` | Web MVC (`AnnouncementController`) | Show announcement edit form (HTML View) | Public |
| `POST` | `/announcements/:id/update`| Web MVC (`AnnouncementController`) | Update announcement via web form & redirect | Public |
| `POST` | `/announcements/:id/delete`| Web MVC (`AnnouncementController`) | Delete announcement via web & redirect | Public |

### 🚀 Other & Future Planned Endpoints

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api-docs` | Interactive Swagger API Documentation | Public |
| `GET` | `/health` | Service health status check | Public |
| `GET` | `/about` | Serves About Us HTML page | Public |
| `GET` | `/sum/:n1/:n2` | Arithmetic summation utility | Public |
| `POST` | `/api/auth/register` | Register a new alumni account (Planned) | Public |
| `POST` | `/api/auth/login` | Authenticate user & return JWT (Planned) | Public |
| `GET` | `/api/messages/:userId`| Get chat history with another alumni (Planned) | Protected |
| `POST` | `/api/messages` | Send a direct message (Planned) | Protected |
| `GET` | `/api/posts` | Get community posts & announcements (Planned) | Protected |

---

## 📘 Swagger API Documentation

Bu proje, tüm REST API uç noktalarının interaktif olarak görüntülenebildiği ve test edilebildiği **Swagger UI** entegrasyonu içermektedir.

### 🔗 Swagger UI Adresi

Sunucu çalışır durumdayken tarayıcınızdan aşağıdaki adrese gidin:

```
http://localhost:5000/api/swagger
```

### ✨ Swagger ile Neler Yapabilirsiniz?

- **Tüm endpoint'leri görüntüleme:** `GET`, `POST`, `PUT`, `PATCH`, `DELETE` metodlarıyla tüm uç noktalar tek bir sayfada listelenir.
- **Canlı test:** Her endpoint'i doğrudan Swagger arayüzünden test edebilirsiniz; body, parametre ve response'ları anında görebilirsiniz.
- **Parametre ve şema bilgisi:** Her endpoint'in hangi veri tiplerini kabul ettiğini ve hangi yanıtları döndürdüğünü detaylıca inceleyebilirsiniz.
- **OpenAPI JSON:** `http://localhost:5000/api/swagger.json` adresinden OpenAPI 3.0 formatındaki tam spesifikasyonu indirebilirsiniz (Postman import için kullanışlıdır).

### 🛠 Swagger Teknik Detayları

| Özellik | Detay |
| :--- | :--- |
| **Kütüphane** | `swagger-ui-express` + `swagger-jsdoc` |
| **Standart** | OpenAPI 3.0 |
| **Konfigürasyon Dosyası** | `src/config/swagger.js` |
| **UI Adresi** | `http://localhost:5000/api/swagger` |
| **JSON Spec Adresi** | `http://localhost:5000/api/swagger.json` |

### ➕ Yeni Endpoint Nasıl Swagger'a Eklenir?

Bundan sonra geliştirilen tüm endpoint'ler `src/config/swagger.js` dosyasındaki `paths` nesnesine eklenerek dokümante edilmelidir. Böylece Swagger her zaman güncel ve tam kalır.

```js
// Örnek: src/config/swagger.js içindeki paths bölümüne yeni endpoint eklemek
'/api/posts': {
  get: {
    tags: ['Paylaşımlar'],
    summary: 'Tüm postları listele',
    responses: {
      200: { description: 'Başarılı' }
    }
  }
}
```

---

## 🛡 Middlewares & Guardian Architecture

Sistem, gelen isteklerin izlenmesi, güvenliği ve beklenmeyen durumların yönetimi için üç katmanlı middleware mimarisine sahiptir:

### 1. ⏱ Logger Middleware (`src/middlewares/logger.js`)
Her gelen HTTP isteğini ve yanıt metriklerini terminale anlık olarak formatlı şekilde yazar:
- **Format:** `[raw time] [method] [route] [status] [res type] [duration]`
- **Örnek Çıktı:**
  ```text
  [2026-11-21T17:15:30.123Z] GET /api/users 200 application/json; charset=utf-8 12.35ms
  [2026-11-21T17:15:31.450Z] GET /api/unknown-endpoint 404 application/json; charset=utf-8 4.10ms
  ```

### 2. 🔍 404 Guardian Middleware (`src/middlewares/guardian404.js`)
Tanımlanmamış veya eşleşmeyen tüm uç noktaları yakalayarak istemci türüne göre akıllı yanıt verir:
- **REST API İstekleri (`/api/*` veya JSON bekleyen istemciler):** Hatanın nedenini açıklayan `reason` alanı ile 404 durum kodu döner:
  ```json
  {
    "success": false,
    "statusCode": 404,
    "error": "Not Found",
    "reason": "The requested endpoint 'GET /api/unknown' was not found on this server. Please verify the route path and HTTP method.",
    "path": "/api/unknown",
    "method": "GET",
    "timestamp": "2026-11-21T17:15:30.123Z"
  }
  ```
- **Web / Tarayıcı İstekleri:** Geçersiz web sayfaları otomatik olarak genel 404 sayfasına (`/404` -> `src/views/404.html`) yönlendirilir (`redirect`).

### 3. 🚨 5xx Guardian Middleware (`src/middlewares/guardian5xx.js`)
Uygulama genelinde fırlatılan yakalanmamış hataları ve 500 seviyesindeki istisnaları güvenle ele alır:
- **Hata Günlüğü (`logs/error.log`):** Oluşan tüm hata detayları, zaman damgası, istek yolu ve yığın izi (stack trace) ile birlikte otomatik olarak `logs/error.log` dosyasına yazılır.
- **Güvenli Yanıt:** Hassas sunucu detaylarını gizleyerek istemciye açıklayıcı ve güvenli bir JSON veya HTML hata yanıtı döner.

---

## 📧 Out Services & Mailing Architecture

Sistem mimarisinde **Out Services (`src/out-services/`)** katmanı, uygulamanın dış dünyayla kurduğu giden (outbound) servis iletişimini iç iş mantığından (`src/services/`) tamamen ayırmak için tasarlanmıştır. Bu projede **Out Services katmanı doğrudan Mailing (e-posta gönderimi)** amacıyla kullanılmaktadır.

### 🎯 Neden Ayrı Bir `Out Services` Katmanı?
- **Sorumlulukların Ayrılması (Separation of Concerns):** Controller veya iç `services/` katmanı SMTP ayarlarını, e-posta HTML şablonlarını ya da harici mail API detaylarını bilmez; yalnızca `mailService` sözleşmesini çağırır.
- **Sağlayıcı Bağımsızlığı (Provider Abstraction):** SMTP (`nodemailer`), SendGrid, Resend veya AWS SES gibi e-posta sağlayıcıları, iş kurallarına dokunulmadan `src/out-services/providers/` altından kolayca değiştirilebilir.
- **Hata İzolasyonu:** E-posta gönderiminde yaşanabilecek geçici ağ veya SMTP hataları merkezi olarak yakalanıp loglanır; kritik kayıt/ilan akışlarının gereksiz yere çökmesi engellenir.

### ✉️ Mailing Kullanım Senaryoları
| Senaryo | Tetikleyen Katman / Akış | Out Services (`mailService`) Görevi |
| :--- | :--- | :--- |
| **Hoş Geldin & Hesap Doğrulama** | `POST /auth/register` | Yeni kayıt olan öğrenci/mezun kullanıcıya hoş geldin ve doğrulama e-postası gönderir. |
| **Şifre Sıfırlama & Güvenlik** | Auth Service | Şifre yenileme bağlantısı veya güvenlik uyarı e-postasını iletir. |
| **Duyuru Bildirimleri** | `AnnouncementController` / `ApiAnnouncementController` | Yeni veya kritik öncelikli duyurular yayınlandığında ilgili kullanıcılara toplu/hedefli bildirim maili yollar. |
| **İş İlanı & Başvuru Bildirimleri** | `ApiJobPostingController` / `ApiApplicationController` | Adaya başvuru alındı onayı, ilan sahibine ise yeni başvuru bilgilendirmesi gönderir. |
| **Yönetici & Rol Güncellemeleri** | `POST /admin/users/:id/role` | Kullanıcının rolü güncellendiğinde bilgilendirme e-postası gönderir. |

### 🔁 Mailing Akış Mimarisi
```text
Controller / Service ──▶ src/out-services/mailService.js ──▶ Provider Adapter (SMTP / Email API) ──▶ Alıcı Gelen Kutusu
                                      │
                                      └──▶ src/out-services/templates/ (HTML & Plain-Text Şablonlar)
```

---

## 💼 Domain-Driven Design (DDD) & JobPosting

Projenin alan modellemesi ve iş kuralları [`ddd.md`](ddd.md) dosyasında detaylandırılmıştır.

### 📌 `JobPosting` (İş İlanı) Varlık Kuralları:
- **`title` (Başlık):** Zorunlu alan (`required`), maksimum **120 karakter** (`max 120 characters`).
- **`company` (Şirket/Kurum):** Zorunlu alan (`required`).
- **`city` (Şehir):** İlanın çalışma lokasyonu.
- **Model Dosyası:** [`src/models/JobPosting.js`](file:///Users/sefeturan/Downloads/alumni-main/src/models/JobPosting.js) iş kurallarını doğrular ve in-memory CRUD desteği sunar.

---

## 📮 Postman & Invalid Request Testing

API uç noktalarını ve hata senaryolarını test etmek için `postman/` dizini altında hazır koleksiyon sunulmaktadır:

- **Koleksiyon Dosyası:** [`postman/Alumni_Network_API.postman_collection.json`](postman/Alumni_Network_API.postman_collection.json)

### 🧪 Test Edilen Geçersiz İstek Senaryoları:
1. **400 Bad Request:** `POST /api/users` eksik alanlar (name veya email gönderilmediğinde).
2. **404 Not Found:** `GET /api/users/:id` bulunmayan UUID ile sorgulama.
3. **400 Bad Request:** `POST /api/announcements` eksik başlık veya içerik.
4. **404 Not Found:** `GET /api/announcements/:id` bulunmayan duyuru ID'si.
5. **404 Guardian Testi:** `GET /api/unknown-endpoint-test` tanımlanmamış API rotası sorgulama (`reason` açıklaması ile döner).
6. **Web Yönlendirme Testi:** `GET /this-page-does-not-exist` web sayfasının `/404` generic sayfasına yönlendirilmesi.

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).


---

## 🔐 Authentication & Authorization

Alumni Network includes session-style, signed authentication cookies and role-based access control (RBAC).

### Account roles
- **student** — student account and personal workspace.
- **alumni** — graduate account and personal workspace.
- **admin** — administrator tools, account-role management, and protected user CRUD.

Public registration only accepts the `student` or `alumni` role. A client cannot register itself as an administrator. Passwords are stored as salted scrypt hashes; legacy plain-text seed passwords are upgraded to a hash after a successful login.

### Web pages and endpoints

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/register` | Registration form | Public |
| POST | `/auth/register` | Create student/alumni account | Public |
| GET | `/login` | Login form | Public |
| POST | `/auth/login` | Start authenticated session | Public |
| POST | `/auth/logout` | End session | Authenticated |
| GET | `/auth/me` | Current account and role (JSON) | Public response; user is null when signed out |
| GET | `/account` | Personal, role-specific workspace | Authenticated |
| GET | `/admin` | Admin dashboard and role management | Admin |
| POST | `/admin/users/:id/role` | Change a user's role | Admin |

The signed cookie is HttpOnly, SameSite=Lax, and Secure in production. Set a strong `SESSION_SECRET` (or `JWT_SECRET`) before deployment. HTTPS is required in production.

### Configure an administrator

Set `ADMIN_EMAIL` to the email address of the account that should administer this installation, then promote that existing account:

```bash
node scripts/promote-admin.js admin@example.com
```

The script changes only the matching account's role; it does not create a default password or expose credentials. Run it after the account has registered. Do not use a shared/demo password in production.

### Authorization notes
- The legacy `/users` web CRUD area and write operations under `/api/users` require the admin role.
- Role checks are enforced on the server; hiding menu items is only a user-interface convenience.
- New accounts cannot submit the `admin` role during registration.
- Configure a unique random session secret in every deployed environment and rotate it if compromised.
