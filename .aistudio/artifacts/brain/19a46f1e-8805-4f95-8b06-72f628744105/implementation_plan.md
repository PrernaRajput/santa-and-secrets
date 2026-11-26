# Admin Permissions Fix, Co-Admin Management & Friendly Alerts

This plan resolves the Firestore `"Missing or insufficient permissions"` error caused by case-sensitive email matching, introduces secure co-admin email management right inside the Admin dashboard, and replaces raw technical JSON error dumps with clear, human-readable alerts.

## User Review & Critical Decisions

> [!IMPORTANT]
> Your confirmed choices from our questions are built into this plan. If you already know the second co-admin's Gmail address and want it pre-authorized right away, you can mention it when approving or add it anytime inside the new **Co-Admins** panel once deployed.

- **Confirmed Decision 1 — Co-Admin Access**: Fix the primary organizer check to be case-insensitive (`prernarajput09.cs@gmail.com`) and add a **Co-Admins** management section in the Admin dashboard so you can add or remove co-admin Google email addresses at any time without needing code changes.
- **Confirmed Decision 2 — Friendly Error Alerts**: Keep structured diagnostic logging under the hood while displaying plain-language alert banners in the Admin dashboard (with an optional expandable technical details view for troubleshooting).
- **Open Choice — Pre-Bootstrapping a Second Email**: By default, you will add the co-admin email inside the Admin dashboard's **Co-Admins** tab immediately after signing in. Let me know if you prefer to hard-bootstrap a specific second Gmail address directly in the security rules as well.

---

## 1. Overview & Core Concept

- **What It Does**: Fixes organizer write access to Firestore events, enables multiple verified Google accounts to co-manage Secret Santa timers, invitations, participants, and matching, and translates raw database errors into actionable messages.
- **Target Audience / Persona**: Secret Santa event organizers (the primary host and invited co-organizers) managing the game from desktop or mobile browsers.
- **Key Value**: Eliminates silent or cryptic permission failures caused by email capitalization differences, lets co-hosts share admin duties safely, and keeps database feedback clear and stress-free.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Primary Organizer Sign-In**: Sign in with Google (`prernarajput09.cs@gmail.com`). Firestore recognizes the account regardless of letter casing, unlocking event timer initialization, invitation creation, matching, and clearing data.
  2. **Adding a Co-Admin**: Inside the Admin dashboard, open the **Co-Admins** tab, enter the co-admin's Google email address and display name, and click **Add Co-Admin**. They can immediately sign in with Google on their own device to access the full Admin dashboard.
  3. **Revoking a Co-Admin**: Click the remove icon next to any added co-admin to revoke their Firestore access synchronously (the primary bootstrapped organizer cannot accidentally lock themselves out).
  4. **Friendly Error Recovery**: If a database operation fails (e.g., unauthorized account, expired session, network offline, or invalid date range), the Admin status banner displays a clear sentence explaining what happened and what to try next, paired with a collapsible **View technical details** toggle for diagnostics.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Crisp, high-clarity organizer console overlaid on the playful 3D festive Secret Santa world—clean white modal canvas with slate charcoal header and high-contrast status accents.
  - *Color Palette & Mood*: Neutral white surfaces (`bg-white`, `bg-slate-50`), deep slate header (`bg-slate-900`), emerald confirmations (`bg-emerald-50` / `text-emerald-900`), rose error banners (`bg-rose-50` / `text-rose-800`), and warm amber organizer badges (`text-amber-400`).
  - *Typography & Hierarchy*: `Fredoka` display headings for section clarity paired with `Plus Jakarta Sans` UI body copy and `JetBrains Mono` tabular figures for timestamps and email hashes.
  - *Component Styling & Layout*: Tailwind CSS v4 cards and touch-friendly 44px+ controls within the existing tabbed Admin modal (`Timers & Event`, `Invitations`, `Participants`, and the new `Co-Admins` tab).
- **Interactive Feedback & Motion**:
  - Smooth spring entrance on alert banners and inline confirmation feedback when adding or removing a co-admin.
  - Clear loading states (`Checking organizer access...`, `Adding co-admin...`) and non-blocking sound pops on successful actions.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Case-Insensitive Email Normalization + Dynamic Co-Admin Registry**
  - *Chosen Approach*: Normalize `request.auth.token.email.lower()` in Firestore Security Rules for both the primary bootstrapped organizer check and a deterministic, URL-safe key lookup inside the existing `admins` collection (`admins/{sanitizedEmailKey}`).
  - *Why*: Google Auth routinely normalizes Gmail addresses to lowercase even when originally written with uppercase letters. Combining case-insensitive matching with a database-backed `admins` lookup satisfies Firestore's strict ID validation (`^[a-zA-Z0-9_\-]+$`) while letting you add or remove co-admins dynamically without redeploying rules.
  - *Alternatives Considered*: Hardcoding a second email directly in rules (less flexible—requires redeployment whenever a co-admin changes) or allowing unverified emails (rejected to prevent email spoofing).

- **Decision 2 — Friendly UI Error Translator Over Structured Diagnostic Errors**
  - *Chosen Approach*: Keep throwing the structured JSON diagnostic payload inside the Firestore service layer (for console telemetry and debugging), and parse it cleanly in a UI formatter before rendering Admin dashboard alerts.
  - *Why*: Preserves full engineering observability for future troubleshooting while ensuring organizers only see friendly, plain-English guidance in the interface.
  - *Alternatives Considered*: Replacing the diagnostic payload entirely with plain strings (loses valuable auth/path metadata in browser logs) or displaying raw JSON directly in the UI (confusing and intimidating for users).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Admin Dashboard Modal                         │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │ Timers/Event │  │ Invitations │  │ Participants │  │ Co-Admins │  │
│  └──────┬───────┘  └──────┬──────┘  └──────┬───────┘  └─────┬─────┘  │
│         └─────────────────┴────────────────┴────────────────┘        │
│                                   │                                  │
│                     ┌─────────────▼─────────────┐                    │
│                     │ Friendly Error Formatter  │                    │
│                     │ (parses JSON → clear UI)  │                    │
│                     └─────────────┬─────────────┘                    │
└───────────────────────────────────┼──────────────────────────────────┘
                                    │
                     ┌──────────────▼──────────────┐
                     │   Secret Santa Data Layer   │
                     │ (Admin Auth Check + CRUD +  │
                     │  Structured Error Logging)  │
                     └──────────────┬──────────────┘
                                    │
                     ┌──────────────▼──────────────┐
                     │  Firestore Security Rules   │
                     │  • email_verified == true   │
                     │  • email.lower() check      │
                     │  • admins/{uid | emailKey}  │
                     └─────────────────────────────┘
```

- **Data Model & State**:
  - **Admin Record (`admins/{docId}`)**: Stores `email` (normalized lowercase), `displayName`, and `createdAt` (server timestamp). Document IDs use either the user's UID or a deterministic alphanumeric key derived from the lowercase email (`[^a-z0-9]` replaced with `_`) so an invited co-admin is authorized before their very first sign-in.
  - **Admin Verification State**: When any verified Google user opens the Admin console, the client checks whether they match the primary organizer email (case-insensitive) or have a matching record at `admins/{uid}` or `admins/{sanitizedEmailKey}`.
- **Interactive Component & State Mapping**:
  - **Auth Gate**: Displays a brief verification state while confirming co-admin membership, then grants full workspace access or shows a clear non-admin notice with an option to switch Google accounts.
  - **Co-Admins Tab**: Validates email format client-side and rule-side, adds new co-admin documents with server timestamps, lists all active organizers (marking the primary organizer as protected), and supports immediate co-admin removal with live list refresh.
  - **Alert Banner**: Intercepts caught errors across all tabs (`Timers`, `Invitations`, `Participants`, `Co-Admins`), translates permission/network/validation codes into plain guidance, and offers an optional **Technical details** toggle.
- **Security Rules & Deployment Verification**:
  - Update security rules to enforce `email_verified == true`, case-insensitive primary email matching, and self-lookup permission on `admins/{docId}` so co-admins can check their own status without granting `list` access to non-admins.
  - Validate the updated rules with the Firebase Security Rules ESLint plugin, perform a Red Team audit (shadow updates, email spoofing, and privilege escalation checks), and deploy the finalized rules directly to Firestore.
