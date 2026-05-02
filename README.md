# SportsCourts.jo — All-in-One Sports Booking Platform (Jordan)

> **Graduation Project** by Amjad Abu ali  
> Stack: Node.js + Firestore · React (Web Portal) · React Native/Expo (Mobile)

---

## 🗂️ Project Structure

```
Project/
├── backend/          ← Node.js + Express REST API + Firestore
├── web-portal/       ← React (Vite) — Owner & Admin portal
├── mobile-app/       ← React Native (Expo) — Player mobile app
└── docs/             ← Swagger YAML, Postman collection
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js LTS** (v18+)
- **Git**
- For mobile: **Android Studio** (emulator) or real Android phone
- **Google Cloud** project with Firestore enabled (see step below)

---

## 🔑 Google Cloud / Firestore Setup (One-time)

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project (e.g. `sports-courts-jo`)
3. Enable **Cloud Firestore** → Create database → **Native mode**
4. Go to **IAM & Admin → Service Accounts** → Create service account
5. Grant role: **Editor** (or Firestore Admin)
6. Create JSON key file → download it
7. Rename the file to `serviceAccountKey.json` and place it in `/backend/`

---

## 🚀 Backend — Run Locally

```bash
cd backend
# 1. Install dependencies
npm install

# 2. Copy and configure environment
copy .env.example .env
# Edit .env: set FIRESTORE_PROJECT_ID=your-project-id, change JWT_SECRET

# 3. Seed database with Jordan data + sample facilities
npm run seed

# 4. Start dev server
npm run dev
```

**Verify:** Open http://localhost:5000/health → `{ "status": "OK" }`  
**API Docs:** Open http://localhost:5000/api/docs (Swagger UI)

### 🔐 Seeded Demo Credentials

| Role   | Email                        | Password   |
|--------|------------------------------|------------|
| Admin  | admin@sportscourts.jo        | Admin@123  |
| Owner  | owner@sportscourts.jo        | Owner@123  |
| Player | player@sportscourts.jo       | Player@123 |

---

## 🌐 Web Portal (Owner + Admin) — Run Locally

```bash
cd web-portal
npm install
npm run dev
```

Opens at: **http://localhost:3000**

- Log in as **Owner** → manage facilities, courts, schedule, reservations, analytics
- Log in as **Admin** → approve owners/facilities, manage users, system settings

---

## 📱 Mobile App (Players) — Run Locally

```bash
cd mobile-app
npm install
npx expo start
```

Then press **`a`** to open on Android emulator, or scan QR with **Expo Go** on your phone.

> **Note for Physical Devices:**  
> 1. Edit `mobile-app/src/api.js`: Set `BASE_URL` to your **PC's local IP** (e.g. `http://192.168.0.108:5000/api`).  
> 2. Run Expo with the tunnel flag: `npx expo start --tunnel`.  
> 3. Scan the QR code with **Expo Go**.  

---

## 📋 API Reference

Full Swagger docs available at: `http://localhost:5000/api/docs`

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register player or owner |
| POST | `/api/auth/login` | Login |
| GET | `/api/sports` | List sport categories |
| GET | `/api/facilities` | List/filter facilities |
| GET | `/api/facilities/:id` | Facility details |
| GET | `/api/facilities/:id/availability?date=` | Availability by court |
| POST | `/api/bookings` | Book a slot (atomic, no double-booking) |
| GET | `/api/bookings/my` | My bookings |
| PATCH | `/api/bookings/:id/cancel` | Cancel booking |
| GET | `/api/facilities/:id/reviews` | Facility reviews |
| POST | `/api/facilities/:id/reviews` | Submit review |
| GET | `/api/stores` | Sports stores list |
| GET | `/api/team-posts` | Team matching posts |
| POST | `/api/team-posts` | Create team post |
| POST | `/api/team-posts/:id/join-request` | Request to join team |
| GET | `/api/chats` | My chats |
| POST | `/api/chats/:id/messages` | Send chat message |
| GET | `/api/owner/analytics/:facilityId` | Owner analytics |
| GET | `/api/admin/owners` | Admin: list owners |
| PATCH | `/api/admin/facilities/:id` | Admin: approve/feature facility |

---

## 🔒 Key Technical Highlights

- **Double-booking prevention:** Firestore atomic transactions in `POST /api/bookings`
- **RBAC:** JWT middleware with role guards (player / owner / admin)
- **Real-time chat ready:** Messages stored in Firestore sub-collection for easy listener attachment
- **Rating system:** Auto-updated on each review submission
- **Seed data:** 7 sports categories, 5 facilities, 3 users, sports stores, Jordan cities

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---------|----------|
| Mobile can't reach backend | Use PC IP instead of `localhost`, check firewall allows port 5000 |
| GOOGLE_APPLICATION_CREDENTIALS error | Confirm `serviceAccountKey.json` is in `/backend/` directory |
| Firestore permission denied | Check service account role is Editor or Firestore Admin |
| Duplicate booking error | Expected behavior — slot is already taken, choose another time |

---

## 🚢 Production Deployment

| Component | Platform |
|-----------|----------|
| Backend | Google Cloud Run |
| Web Portal | Firebase Hosting or Cloud Run |
| Database | Cloud Firestore (already managed) |
| Images | Firebase Storage / Cloud Storage |

```bash
# Backend: build Docker image + deploy
gcloud run deploy sports-booking-backend --source ./backend --region me-central1

# Web portal: build + deploy to Firebase Hosting
cd web-portal && npm run build
firebase deploy --only hosting
```

---

## ✅ Acceptance Criteria

- [x] Player can register/login from mobile
- [x] Player can filter sports facilities and open details
- [x] Player can see available slots and successfully book without double booking
- [x] Owner can login on web and manage schedule + reservations
- [x] Stores list works (display only)
- [x] Team post + join + group chat works
- [x] Admin can approve facility/owner and manage content
