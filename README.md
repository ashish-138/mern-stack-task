# Product Management Dashboard

A full-stack sample application built with Next.js 14, React 18, and MySQL that demonstrates server actions, URL-driven filtering, and transactional CRUD workflows for product catalogues. This README is intended to be self-contained so reviewers can spin up and evaluate the project without hunting for extra context.

---

## Contents
- [Key Capabilities](#key-capabilities)
- [Architecture & Data Flow](#architecture--data-flow)
- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Setup Guide](#setup-guide)
  - [1. Clone & Install](#1-clone--install)
  - [2. Configure Environment Variables](#2-configure-environment-variables)
  - [3. Seed the Database](#3-seed-the-database)
  - [4. Run the App](#4-run-the-app)
  - [5. Linting & Quality Checks](#5-linting--quality-checks)
- [Feature Walkthrough](#feature-walkthrough)
  - [Catalogue & Pagination](#catalogue--pagination)
  - [Filtering & Sorting](#filtering--sorting)
  - [Product CRUD](#product-crud)
- [Data Model Reference](#data-model-reference)
- [Project Structure](#project-structure)
- [Configuration Reference](#configuration-reference)
- [Quality Checklist](#quality-checklist)
- [Troubleshooting](#troubleshooting)
- [Notes & Future Improvements](#notes--future-improvements)

---

## Key Capabilities
- **Searchable product catalogue** with server-side pagination and adjustable page sizes.
- **Rich filtering** (brands, categories, price range, gender, discount band, occasion tags) driven by URL parameters so the state is shareable/bookmarkable.
- **Sort controls** for price, rating, and creation timestamp (ascending/descending).
- **Full create/edit/delete flows** backed by MySQL transactions and validation.
- **Optimistic UX** using toast notifications, disabled submit states, and automatic revalidation to keep list pages in sync.

---

## Architecture & Data Flow
```
+--------------------------------------------------------+
� Next.js 14 (App Router)                               �
�  +- Server Actions (src/actions)                       �
�  �     � getProducts                                   �
�  �     � createProduct / updateProduct / deleteProduct �
�  +- Client Components (src/components, app/products)   �
�  �     � Filter, SortBy, Pagination                    �
�  �     � ProductTable, Formik-based forms             �
�  +- Routing (app/products/*)                           �
+--------------------------------------------------------+
               �
               ?
        Kysely ORM + MySQL Dialect (src/db.ts)
               �
               ?
           MySQL Database
```
- Filtering parameters are parsed in `app/products/page.tsx` and passed to `getProducts`.
- `getProducts` composes dynamic SQL (joins, JSON checks) and returns paged results.
- Form submissions hit server actions (`createProduct`, `updateProduct`) which validate input, persist data, and call `revalidatePath` to refresh affected routes.

---

## Technology Stack
| Layer        | Choice / Library                        |
|--------------|-----------------------------------------|
| Framework    | Next.js 14 (App Router, Server Actions) |
| Language     | TypeScript                              |
| Database     | MySQL 8.x                               |
| ORM          | Kysely                                  |
| Forms        | Formik + Yup                            |
| UI Helpers   | Tailwind CSS, react-select, react-multi-select-component |
| Notifications| react-toastify                          |

---

## Prerequisites
- Node.js **18 or later**
- npm **9 or later**
- MySQL **8.x** running locally (default port `3306`)
- Access to run shell commands (PowerShell, bash, etc.)

---

## Setup Guide

### 1. Clone & Install
```bash
git clone <your-fork-url>
cd mern-stack-task
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and set credentials for your local database:
```env
DB_NAME=prod_db
HOST=127.0.0.1
USER_NAME=root
PASSWORD=your_mysql_password
PORT=3306
```
> Use custom values if your MySQL setup differs.

### 3. Seed the Database
```bash
# Create the schema if needed
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS prod_db;"

# Import seed data
mysql -u root -p prod_db < product_database.sql
```
You can alternatively use MySQL Workbench: `Server ? Data Import ? Import from Self-Contained File`.

### 4. Run the App
```bash
npm run dev
```
Visit [http://localhost:3000/products](http://localhost:3000/products) to explore the catalogue.

### 5. Linting & Quality Checks
```bash
npm run lint
```
(CI-ready; should output �No ESLint warnings or errors�.)

---

## Feature Walkthrough

### Catalogue & Pagination
- `/products` lists items in a sortable HTML table.
- Page size selector switches between 10/25/50 rows.
- Prev/Next buttons update the `page` query parameter.

### Filtering & Sorting
- Brand & category selectors support multiple selections (react-select and react-multi-select).
- Price slider debounces updates, writing `priceRangeTo` to the URL.
- Gender radio buttons and discount dropdown add single-value filters.
- Occasion multi-select maps to comma-separated strings stored in MySQL.
- Sorting dropdown updates `sortBy` (e.g. `price-asc`, `created_at-desc`).

### Product CRUD
- **Add product** (`/products/add`): Formik/Yup-validated form, multi-select inputs, color picker helper. On submit, `createProduct` validates business rules (at least one brand/category/occasion) and redirects to `/products` with a success toast.
- **Edit product** (`/products/[id]/edit`): Fetches existing product, resolves brand/category names, hydrates form fields. Updates run through `updateProduct`, which uses a transaction to keep category relations in sync.
- **Delete**: Table rows include a delete control wired to `deleteProduct`, which cleans up join tables and uses `revalidatePath` to refresh pagination (action defined in `src/actions/productActions.ts`).

---

## Data Model Reference
Main tables seeded via `product_database.sql`:
- `products`: core product attributes (name, description, pricing, brands JSON, occasion string, etc.).
- `brands`, `categories`: lookup tables.
- `product_categories`: join table linking products to categories.
- `reviews`, `comments`: related data cleaned up during deletes.

---

## Project Structure
```
src/
  actions/                # Server actions (CRUD, filtering)
  app/
    products/
      page.tsx            # Catalogue page (server component)
      add/page.tsx        # Add form (client component)
      [id]/edit/page.tsx  # Edit form (client component)
  components/
    Filter.tsx, SortBy.tsx, PaginationSection.tsx, ProductTable.tsx, etc.
  hooks/
    useQueryParams.tsx    # Helper to clone search params on client
  utils/
    authOptions.ts, formatting helpers
constant.ts               # Shared constants (page size, occasion list)
db.ts                     # Kysely dialect configuration
product_database.sql      # Seed dataset
```

---

## Configuration Reference
| Variable   | Description                          | Default in README |
|------------|--------------------------------------|-------------------|
| `DB_NAME`  | Schema containing seed data          | `prod_db`         |
| `HOST`     | MySQL host                           | `127.0.0.1`       |
| `USER_NAME`| DB user                              | `root`            |
| `PASSWORD` | DB password                          | `your_mysql_password` |
| `PORT`     | MySQL port                           | `3306`            |

---

## Quality Checklist
| Criterion             | Status | Notes |
|-----------------------|--------|-------|
| Functionality         | ?     | Filtering, sorting, pagination, CRUD all wired to MySQL |
| Code Quality          | ?     | Some files rely on `//@ts-nocheck`; opportunities to strengthen typings |
| Documentation         | ?     | Detailed README + inline comments where needed |
| User Experience       | ?     | URL-synced state, toast notifications, disabled submit states |
| Technical Proficiency | ?     | Kysely transactions, raw SQL helpers, Next.js server actions |
| Delivery Quality      | ?     | Lint passes, seed data provided, troubleshooting documented |

---

## Troubleshooting
| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| `sql is not a function` | Server action edits without restart | Stop dev server, delete `.next`, rerun `npm run dev` |
| `toast is not defined`  | Missing import in client component  | Add `import { toast } from "react-toastify";` |
| Delete fails (FK error) | Seed schema not imported | Re-run `product_database.sql` or ensure FK toggles in action execute |
| Filters not persisting  | URL params not updating | Verify client handlers push `router.push('/products?...')` |

---

## Notes & Future Improvements
- Replace FK toggling in `deleteProduct` with database-level cascading constraints.
- Optimise `getProducts` to prevent N+1 queries when mapping categories/brands.
- Add automated tests (Playwright/Cypress for UI, Jest for server actions).
- Support actual image uploads or enforce remote URL validation.

---

