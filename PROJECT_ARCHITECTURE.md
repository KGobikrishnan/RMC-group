# RMC Group — Civil Estimation & Construction ERP Suite (A-to-Z Documentation)

Complete technical and functional reference for the **RMC Group** full-stack civil estimation application, audited against `03-11-2026_BRICK_ESTIMATE_(2).xlsm`.

---

## 1. System Architecture

| Layer | Technology | Root Directory | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide Icons | `frontend/` | 14-module estimator, Portfolio Dashboard, BOQ/BOM, Margin Breakup, Client Quotation |
| **Backend** | Node.js, Express, `pg`, `bcryptjs`, `jsonwebtoken` | `backend/` | REST API, JWT authentication, payload validation, server-side estimate verification |
| **Database** | PostgreSQL (`RMC` database) | `backend/src/config/schema.js` | Hybrid relational + `JSONB` storage for `users`, `clients`, `projects`, `rate_masters` |

---

## 2. Database Schema (`backend/src/config/schema.js`)

1. **`users`**: `id`, `username` (unique), `password_hash` (`bcryptjs`), `full_name`, `role`, timestamps.
   - Dev-only default admin seeding (`NODE_ENV !== 'production' && SEED_DEFAULT_ADMIN !== 'false'`).
2. **`clients`**: `id`, `name`, `company`, `role`, `phone`, `alt_phone`, `email`, `location`, `city`, `status`, `address`, `basic_info` (`JSONB`), `site_assessment` (`JSONB`).
3. **`projects`**: `id`, `client_id` (`REFERENCES clients(id) ON DELETE SET NULL`), `title`, `project_code`, `project_type`, `site_address`, `status`, `stage`, summary metrics (`total_builtup_sqft`, `gf_plinth_sqft`, `columns_count`, `total_cost`, `direct_cost`, `rate_per_sqft`), plus `estimate_data` (`JSONB`), `schedule_rates` (`JSONB`), and `calculation_results` (`JSONB`).
4. **`rate_masters`**: `id`, `name`, `is_default`, `rates` (`JSONB`).

---

## 3. Backend API & Security (`backend/src/`)

### Authentication & Middleware
- **`backend/src/middleware/authMiddleware.js`**:
  - `getJwtSecret()`: Requires `process.env.JWT_SECRET` in production (`NODE_ENV === 'production'`), with a dev-only fallback locally.
  - `requireAuth`: Verifies `Authorization: Bearer <token>` on protected routes.
- **`backend/src/server.js`**:
  - Configurable CORS via `process.env.CORS_ORIGIN`.
  - `GET /api/health` checks live PostgreSQL connectivity.

### Routes & Controllers
| Route Prefix | File | Protection | Endpoints |
| :--- | :--- | :--- | :--- |
| `/api/auth` | `routes/authRoutes.js` | Public (`login`), Bearer (`me`) | `POST /login`, `GET /me` |
| `/api/projects` | `routes/projectRoutes.js` | `requireAuth` | `GET /`, `GET /:id`, `POST /save`, `DELETE /:id`, `POST /calculate` |
| `/api/clients` | `routes/clientRoutes.js` | `requireAuth` | `GET /`, `POST /save`, `DELETE /:id` |

### Key Backend Safeguards
- **`projectController.js`**: `validateEstimatePayload(estimateData, scheduleRates)` recursively validates that payloads are valid objects and all numeric values are finite and non-negative (`>= 0`) before saving or calculating.
- **`clientController.js`**: Passes `null` when `basicInfo` / `siteAssessment` are omitted so PostgreSQL `COALESCE` preserves existing assessment data on updates.

---

## 4. Frontend Architecture (`frontend/src/`)

### Core Files
- **`App.jsx`**: Main shell, session auth state (`sessionStorage`), active workspace state (`localStorage` + PostgreSQL sync via `handleSave`), Rate Master modal, and routing (`/dashboard`, `/projects`, `/clients`, `/cost`, `/foundation`, `/boq`, `/materials`, `/quotation`).
- **`api/rmcApi.js`**: Centralized fetch wrapper with `getAuthHeaders()` automatically attaching `Authorization: Bearer <token>` to all project and client requests.
- **`data/initialData.js` & `data/blankProjectData.js`**: `DEFAULT_RATES` (unit rates for Cement, Steel, M-Sand, P-Sand, Aggregate, Bricks, Tiles, Painting, Joinery, Labour, and `contractorMarginPct`) and clean zeroed `BLANK_PROJECT_DATA`.

### Key UI Components
1. **`MainDashboard.jsx` (`ProjectMainDashboard`)**:
   - **Business KPI Strip** (live from PostgreSQL): Total Estimation Value (`₹`), Total Projects, Total Clients, and Active Workspace total.
   - **Recent Estimates Strip**: Quick cards from PostgreSQL (`Er. Gobi Krishnan Residence`, `Kiruba Residence`, `Er. M. Jahir Hussain Villa`).
   - **Analytics Pill Chart**: Switches between *Project Value Comparison* (portfolio mode) and *Phase Cost Analytics* (active project mode).
   - **Pipeline Cashflow / Payment Milestones**: `10% Advance`, `20% Plinth`, `30% Roof`, `40% Handover`.
   - **BOM Snapshot & Profit Margin Simulator**: Interactive `5%–20%` slider with live total, `₹/sq.ft`, and profit yield.
2. **`ProjectDirectory.jsx` (`ProjectDirectoryPage`)**:
   - Search & category filter across PostgreSQL projects.
   - Per-project **BOQ Popup Modal** (`handleOpenBoqModal`) displaying all `11.BOQ` columns (`S.No`, `Description`, `Unit`, `Qty`, `Material`, `Labour`, `Amount`, `T.Amount + Margin %`).
   - **5-Step Estimation Modal** (`max-w-[95vw] xl:max-w-[1440px]`) housing Sections 01–14.
3. **`ProjectDetailView.jsx`**:
   - **5 Tabs per Project**:
     1. *15-Stage Summary Cards*
     2. *Detailed Section Accordions*
     3. *Full Civil BOQ + `5% / 8% / 10% / 12%` Margin Comparison (`12.Breakup`)*
     4. *Materials Takeoff (BOM)*
     5. *Client Quotation (`FoundationQuotationView`)*
4. **`DeliverablesViews.jsx` & `RateMasterModal.jsx`**:
   - Foundation summary, BOQ, BOM, Breakup, Printable Client Quotation, and editable Rate Master.

---

## 5. Estimation Engine & All 14 Modules (`utils/calculator.js` & `StepperForms.jsx`)

Both `frontend/src/utils/calculator.js` and `backend/src/utils/calculator.js` run `calculateCivilEstimateComplete(data, rates)`.

| Section | Module | Inputs | Key Calculations & Auto-Links |
| :--- | :--- | :--- | :--- |
| **01** | **Total Built-Up Area** | Floor name, Length, Breadth | `Area = L × B`; sums `totalBuiltupArea` and `gfArea` (Ground Floor only). |
| **02** | **Footings & Columns** | Nos, Col `(L, B, D)`, Footing `(L, B, D)`, Excv Depth, PCC Depth | Excavation, PCC `1:4:8`, Footing `M20`, Column `M20`; **Backfilling** = `Excv - PCC - Footing - (ColL × ColB × ExcvDepth × Nos)`. |
| **03** | **Plinth Beam** | Beam Length, Excv `(B, D)`, Concrete `(B, D)` | Trench Excavation + Plinth `M20` Concrete + `4 kg/CFT` steel + **Beam Plan Area** (`L × B`). |
| **04** | **Basement (Flyash)** | Masonry `(L, B, D)`, Outer Perimeter *(auto from GF)*, Height | Flyash brickwork `1:6`, Both-side plastering, **Net Filling Area** = `GF Area - Plinth Beam Area`, Gravel filling, 4" M-Sand, Flooring PCC. |
| **05** | **Superstructure Brickwork** | Wall segments `(L, B, H)` + Openings `(Nos, W, Thk, H)` | Gross wall CFT minus live openings deductions (`Door`, `Window`, `Wall`, `Ventilator`) → Chamber Bricks (`Net CFT × 12`). |
| **06** | **Plastering** | Rooms `(L, B, H)`, Inner Deductions, Outer Surfaces `(L, H, Mult)` | Ceiling `1:3` (`L × B`), Inner Wall `1:6` (`2(L+B)×H - Deductions/2`), Outer Wall `1:6` (`Outer - Deductions/2`). |
| **07** | **Sill, Lintel & Lofts** | Sill/Lintel `(L, B, D)` *(auto from Perimeter / Walls)*, Slabs `(L, B, D)` | Sill `M15` + Lintel `M20` + Counter/Loft/Sunshade/Paran slabs `M20` + rebar kg. |
| **08** | **Tiles & Granite** | General Floor, Bath Floor, Parking, Kitchen Wall, Bath Wall, Skirting, Countertop | **Auto-linked from Sec 06 Plastering** (`Hall/Bed/Pooja/Kitchen`, `Toilet/Bath`, `Portico`, `Counter Length × 4`, `Skirting = Perim/4 × 1.33`, `Counter Area × 1.5`) with manual override + `Reset 🔗`. |
| **09** | **Doors & Windows Joinery** | Main Door, Room Doors, Pooja, PVC Bath Doors, UPVC Windows | `Area = L × H × Nos`; `Cost = Area × Rate`. |
| **10** | **Roof Slab & Beams** | Beam `(L, B, D)`, Slab `(Area, Thickness)` | `M20` Concrete volumes + `3.5 kg/CFT` steel. |
| **11** | **Painting Work** | Inner Wall, Outer Wall, Ceiling *(auto from Sec 06 Plastering)* | Area × Painting rate per sq.ft, with manual override + `Reset 🔗`. |
| **12** | **Staircase Works** | Width, Tread, Riser, Steps, Landing Area, Handrail, Waist Slab `(L, B, D)` | Brick steps CFT, Granite cladding Sq.ft, SS Handrail RFT, Waist Slab `M20` Concrete CFT. |
| **13** | **Electrical & Terrace Surkhi** | Electrical Sq.ft, Terrace Surkhi Sq.ft | Turnkey MEP rate/sq.ft + 3" Brickbat Surkhi & Lime waterproofing. |
| **14** | **Additional Works** | UG Sump, Septic Tank, OHT, Compound Wall, Soakpit, Ramp, Setback PCC, Gate | `Qty × Rate` per infrastructure item. |

---

## 6. Verification Commands

```bash
# Backend syntax checks
node --check backend/src/server.js
node --check backend/src/middleware/authMiddleware.js
node --check backend/src/controllers/projectController.js

# Calculator parity check
node test_bsm_sync.mjs

# Frontend production build
cd frontend && npm run build
```

