# Hospital Connect 

website link = https://hospital-connect-frontend.onrender.com


Mobile-first, bilingual (**English & हिन्दी**) web platform for clinics, hospitals, and patients — built directly from the *Hospital Connect: Project Report* (December 2026).

## What's Included

- **Phase 1 — Appointments & Live OPD Queue**
  - Role-based login (`patient`, `receptionist`, `doctor`, `admin`) with **bcrypt password login** and **6-digit demo OTP login**
  - Doctor directory with search, hospital/specialty filters, fees, timings, and live queue wait times
  - Instant OPD token booking for patients & walk-in token issuance for receptionists
  - Real-time **Socket.IO** live OPD queue board + **Waiting Hall TV Mode**
  - One-tap Receptionist **CALL NEXT TOKEN** button, Skip, Recall, Pause/Resume, manual token override, and live notice banner (handles poor-internet fallback)
  - Full English / Hindi (`हिन्दी`) toggle across navigation, cards, forms, and live boards
- **Phase 2 — Doctor Workspace, E-Prescriptions & Digital Medical File**
  - Doctor dashboard showing today's queue and patient complaints
  - Digital **E-Prescription** composer (multiple medicines, dosage, frequency, duration, advice, follow-up date)
  - Patient **My Visits** portal with Appointments, E-Prescriptions, Digital Medical Records, and upload form
  - **Privacy & Consent toggle**: doctors can view records only when the patient allows sharing
  - **Access Audit Log**: every view/update of prescriptions or medical records is permanently logged
- **Phase 3 — Bed, ICU & Blood Bank + Emergency Dispatch**
  - Real-time general bed, ICU bed, oxygen bed, ventilator, ambulance, and blood group (`A+`..`AB-`) unit status per hospital
  - Public **Emergency / Ambulance SOS** request form with live Socket.IO dispatch status board
  - Staff stock editor and emergency dispatch controls (`Requested` → `Dispatched` → `Arrived` → `Resolved`)
- **Admin Console**
  - Live stats overview, active DB mode indicator, add hospitals/doctors, activate/deactivate accounts, and full security audit log

## Dual-Mode Database (MongoDB + Automatic Local Fallback)

- All 10 **Mongoose schemas** live in `server/src/db/models.js`: `users`, `hospitals`, `doctors`, `appointments`, `queues`, `prescriptions`, `medicalRecords`, `resourceStatuses`, `emergencyRequests`, `auditLogs`.
- Set `MONGO_URI` in `server/.env` to connect to MongoDB directly.
- When `MONGO_URI` is not set (or unreachable), the server automatically uses a file-persisted JSON store at `server/data/db.json` and auto-seeds realistic bilingual data on first boot.

## Demo Accounts (Password: `password123`)

| Role | Name | Mobile Number |
| --- | --- | --- |
| Patient | Ramesh Kumar | `9000000004` |
| Receptionist | Sunita Verma | `9000000002` |
| Doctor | Dr. Rajesh Sharma | `9000000003` |
| Admin | Priyanshu Sonker | `9000000001` |

## Run Locally

```bash
# 1. Install dependencies
npm run install:all

# 2. Start Backend (Express + Socket.IO on port 5000)
npm run dev:server

# 3. Start Frontend (Vite + React on port 5173) in another terminal
npm run dev:client

# Optional: Reset & re-seed demo data
npm --prefix server run seed -- --force
```
