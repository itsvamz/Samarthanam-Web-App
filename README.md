# Samarthanam Web App

**Volunteer and event management platform for [Samarthanam Trust for the Disabled](https://samarthanam.org)**

> 🏆 **Finalist project, Morgan Stanley Code to Give.** Built for Samarthanam Trust, a non-profit that works with people with disabilities, to help it run events, manage volunteers and participants, and keep volunteers engaged.

**Live demo:** https://samarthanam-web-app.vercel.app (auto-deployed from `main` on Vercel)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@samarthanam.org` | `admin123` |
| Volunteer | `volunteer@example.com` | `volunteer123` |
| Participant | `participant@example.com` | `participant123` |

---

## Contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Data model](#data-model)
- [Key flows](#key-flows)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Running locally](#running-locally)
- [Deployment and demo mode](#deployment-and-demo-mode)

---

## What it does

Samarthanam runs many events, including blind cricket, education workshops, cultural programmes and career fairs, and each one needs volunteers. Before this app, events, sign-ups and volunteer hours were tracked by hand. The app brings all of it into one platform that is accessible by design.

**For participants** (people with disabilities)
- Browse events and register with accessibility needs recorded
- A profile that holds disability type, special needs and emergency contact
- Event feedback

**For volunteers**
- Browse and filter events (upcoming, ongoing, completed) and view them on a calendar
- Register for events, log volunteer hours, and download certificates
- **Gamification:** points, levels, badges and a public leaderboard
- Event recommendations based on skills and interests

**For admins**
- A dashboard with key numbers on events, volunteers and donations
- Create, edit, publish and delete events, and see who is registered
- Volunteer management, messaging, feedback review, donations and reports

**Accessibility (built in on every page)**
- A floating accessibility widget with **text-to-speech**, **high-contrast mode**, font-size controls and **multi-language translation**
- MUI components with ARIA labels and keyboard navigation

**Extras**
- `ChatBot/`: a chatbot prototype that guides users through registration
- `word_cloud/`: sentiment analysis and word-cloud notebook over chatbot feedback

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript |
| UI | Material UI 6, MUI X Charts / Date Pickers, Chart.js, Tailwind CSS 4 |
| State | Redux Toolkit |
| HTTP | Axios with JWT interceptor |
| Accessibility | meSpeak (text-to-speech), custom accessibility widget |
| Backend | Python Flask REST API, Flask-CORS |
| Auth | JWT (PyJWT) and bcrypt password hashing |
| Database | MongoDB (PyMongo) |
| Hosting | Vercel (frontend) |

---

## Architecture

### System overview

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["Next.js App Router pages<br/>(Events, Calendar, Leaderboard,<br/>Dashboards, Profile, Donate)"]
        A11y["Accessibility widget<br/>TTS · contrast · translation"]
        Store["Redux Toolkit store<br/>auth · events · user"]
        API["Axios API client<br/>src/utils/api.js"]
        Demo["Demo backend adapter<br/>src/utils/demoBackend.js<br/>(localStorage)"]
        UI --> Store
        UI --> API
        A11y -.-> UI
    end

    subgraph Server["Flask REST API  :5001/api"]
        Auth["/auth<br/>login · register · validate"]
        Events["/events<br/>CRUD · register · cancel"]
        Users["/users<br/>profile · leaderboard · admin"]
        JWT["JWT + bcrypt<br/>auth_utils.py"]
        Auth --- JWT
        Events --- JWT
        Users --- JWT
    end

    DB[("MongoDB<br/>samarthanam db<br/>users · events")]

    API -- "HTTPS + Bearer JWT<br/>(full-stack mode)" --> Server
    API -. "demo mode<br/>(no backend)" .-> Demo
    Server --> DB
```

### Frontend layers

```mermaid
flowchart TB
    Pages["Pages: src/app/*<br/>events · calendar · leaderboard · admin/* · volunteer/* · profile · login"]
    Components["Components: src/components/*<br/>layout · events · certificates · testimonials · accessibility"]
    Redux["Redux: src/redux/*<br/>slices (auth, event, user) + async actions"]
    Utils["Utils: src/utils/*<br/>api client · points calculator · event helpers · auth"]
    Theme["Theme: src/theme/theme.ts (MUI)"]

    Pages --> Components
    Pages --> Redux
    Pages --> Utils
    Redux --> Utils
    Components --> Theme
    Pages --> Theme
```

### Backend layers

```mermaid
flowchart TB
    Run["run.py<br/>create_app()"] --> App["app/__init__.py<br/>Flask · CORS · Bcrypt · Mongo client"]
    App --> R1["routes/auth.py"]
    App --> R2["routes/events.py"]
    App --> R3["routes/user.py"]
    R1 & R2 & R3 --> U["utils/auth_utils.py<br/>generate_token · @token_required · @admin_required"]
    R1 & R3 --> M1["models/user.py"]
    R2 --> M2["models/event.py"]
    M1 & M2 --> DB[("MongoDB")]
```

### Role-based navigation

```mermaid
flowchart LR
    Login(["/login"]) --> Check{role?}
    Check -- admin --> Admin["/admin dashboard"]
    Check -- volunteer --> Vol["/volunteer dashboard"]
    Check -- participant --> Prof["/profile"]

    Admin --> AE["/admin/events"] & AV["/admin/volunteers"] & AM["/admin/messaging"] & AD["/admin/donations"] & AF["/admin/feedback"] & AR["/admin/reports"]
    Vol --> VH["/volunteer/log-hours"] & EV["/events"] & LB["/leaderboard"]
    Prof --> EV
    EV --> ED["/events/[id]"] --> REG["register · participant-register"] & CERT["certificate"] & FB["feedback"]
```

---

## Data model

```mermaid
erDiagram
    USER ||--o{ PARTICIPATION : "registers for"
    EVENT ||--o{ PARTICIPATION : "has"

    USER {
        ObjectId _id
        string name
        string email
        string password "bcrypt hash"
        string role "admin | volunteer | participant"
        object profile "role-specific fields"
        date created_at
        date last_login
        bool is_active
    }
    EVENT {
        ObjectId _id
        string event_name
        string description
        string start_date
        string end_date
        string location
        string category
        string status "Upcoming | Ongoing | Completed"
        bool publish_event
        int points_awarded
        int hours_required
        int participant_limit
        string event_image
        array requirements
        array skills_needed
    }
    PARTICIPATION {
        string user_id
        string role
        string status "confirmed"
    }
```

The `profile` object depends on the role:
- **Volunteer:** skills, interests, bio, availability, `points`, `hours_contributed`, `events_participated`, badges, certificates
- **Participant:** disability_type, special_needs, emergency_contact, interests, `events_attended`
- **Admin:** department, permissions

Participations are embedded in each event's `participants` array. Event IDs are also mirrored on the user's profile.

---

## Key flows

### Login and authenticated requests

```mermaid
sequenceDiagram
    actor U as User
    participant P as Login page
    participant R as Redux store
    participant C as Axios client
    participant F as Flask /api/auth
    participant D as MongoDB

    U->>P: email + password
    P->>C: POST /auth/login
    C->>F: request
    F->>D: find user by email
    D-->>F: user document
    F->>F: bcrypt verify, sign JWT (user_id, role)
    F-->>C: { user, token }
    C-->>P: response
    P->>P: localStorage.setItem("token")
    P->>R: dispatch(login(user))
    P->>U: redirect by role

    Note over C,F: Every later request:<br/>interceptor adds the JWT as a Bearer token
```

### Volunteer registers for an event

```mermaid
sequenceDiagram
    actor V as Volunteer
    participant E as /events/[id]
    participant F as Flask /api/events
    participant D as MongoDB

    V->>E: Click "Register"
    E->>F: POST /events/{id}/register (JWT)
    F->>F: @token_required, check published + capacity
    F->>D: push participant into event
    F->>D: add event id to user profile
    F-->>E: 200 Successfully registered
    E-->>V: Confirmation + points preview
```

### Points and levels

Points come from logged hours plus event bonuses (`src/utils/pointsCalculator.ts`). Volunteers level up at these thresholds:

| Level | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Points | 0 | 100 | 250 | 500 | 1000+ |

---

## API reference

Base URL: `http://localhost:5001/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | none | Create an account (returns a JWT) |
| POST | `/auth/login` | none | Log in (returns user + JWT) |
| GET | `/auth/validate-token` | JWT | Check a token and return the user |
| GET | `/events` | optional | List events (`status`, `category`, `published` filters; admins also see unpublished) |
| GET | `/events/{id}` | none | Event details |
| POST | `/events` | admin | Create an event |
| PUT | `/events/{id}` | admin | Update an event |
| DELETE | `/events/{id}` | admin | Delete an event |
| POST | `/events/{id}/register` | JWT | Register for an event |
| POST | `/events/{id}/cancel` | JWT | Cancel a registration |
| GET | `/events/{id}/participants` | JWT | List registered users |
| GET / PUT | `/users/profile` | JWT | Get or update your own profile |
| GET | `/users/events` | JWT | Your registered events |
| GET | `/users/leaderboard` | JWT | Top 20 volunteers by points |
| GET | `/users` | admin | List users (`role` filter) |
| GET | `/users/{id}` | admin | User details |

---

## Project structure

```
├── src/
│   ├── app/                 # Next.js App Router pages
│   │   ├── admin/           # dashboard, events, volunteers, messaging, donations, feedback, reports
│   │   ├── events/          # list, create, [id] (details, register, certificate, feedback)
│   │   ├── volunteer/       # dashboard, log-hours
│   │   ├── calendar/  leaderboard/  donate/  profile/  login/
│   ├── components/          # layout, events, certificates, testimonials, accessibility
│   ├── redux/               # store, slices, async actions
│   ├── utils/               # api.js, demoBackend.js, pointsCalculator.ts, eventHelpers.ts
│   └── theme/               # MUI theme
├── backend/
│   ├── app/
│   │   ├── routes/          # auth.py, events.py, user.py
│   │   ├── models/          # user.py, event.py
│   │   └── utils/           # auth_utils.py (JWT decorators)
│   ├── init_db.py           # seeds sample users + events
│   └── run.py               # starts the API on :5001
├── ChatBot/                 # chatbot prototype (React)
├── word_cloud/              # feedback sentiment + word cloud notebook
└── public/images/           # event and brand images
```

---

## Running locally

### Prerequisites
- Node.js 18+
- Python 3.8+
- MongoDB (local install or MongoDB Atlas)

### Backend

```bash
cd backend
./setup.sh          # Windows: setup.bat. Creates venv, installs deps, seeds the DB
source venv/bin/activate
python run.py       # http://localhost:5001/api
```

`backend/.env` needs:

```
MONGO_URI=mongodb://localhost:27017/samarthanam
JWT_SECRET_KEY=<any-long-random-string>
```

### Frontend

```bash
npm install
npm run dev         # http://localhost:3000
```

On `localhost`, the frontend talks to the real Flask backend automatically.

---

## Deployment and demo mode

The frontend is deployed on **Vercel**. It has two modes, chosen in `src/utils/api.js`:

| Mode | When | Data source |
|---|---|---|
| **Full-stack** | `NEXT_PUBLIC_API_URL` is set, or running on localhost | Flask API + MongoDB |
| **Demo** | Deployed with no `NEXT_PUBLIC_API_URL` (the live link above) | `src/utils/demoBackend.js`: an in-browser mock of the API, seeded with the same data as `init_db.py` and saved in `localStorage` |

Demo mode keeps the same API contract, so login, event registration, the calendar, the leaderboard and admin event management all work with no server. To force a mode, set `NEXT_PUBLIC_DEMO_MODE=true` or `false`. To connect the deployed site to a hosted backend (for example Render or Railway, with MongoDB Atlas), set `NEXT_PUBLIC_API_URL=https://<your-backend>/api` in Vercel.

---

## Acknowledgements

Built for **Samarthanam Trust for the Disabled** as part of **Morgan Stanley Code to Give**, where the project was a finalist.
