# 🏠 Flatmate Finder

> Find a flatmate who fits your budget, habits and vibe.

A full-stack flatmate and roommate matchmaking web app, inspired by Shaadi.com's detailed profiles and Bumble's mutual matching.

**🔗 Live Demo:** [flatematfinder-uxnz.vercel.app](https://flatematfinder-uxnz.vercel.app/)

**Status:** 🚧 In development

---

## 📌 Table of Contents
- [Problem](#-problem)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [How It Works](#-how-it-works)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [Database Design](#-database-design)
- [Security](#-security)
- [Deployment](#-deployment)
- [Roadmap](#-roadmap)
- [Author](#-author)

---

## ❓ Problem
Students and working professionals often choose flatmates through random groups or brokers, knowing little about their habits. Flatmate Finder compares lifestyle as well as rent and location.

## ✨ Features
These are the planned features. Tick each one once it works.

- [ ] Email signup and login
- [ ] Profile with photo, budget, location and lifestyle habits
- [ ] Search filters: city, budget, gender, habits
- [ ] Rule-based compatibility score
- [ ] Send, accept or reject interest requests
- [ ] Real-time chat after a mutual match
- [ ] Block and report users
- [ ] Responsive design

## 🛠 Tech Stack
| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| Icons | Lucide React |
| Backend | Supabase (Auth, Postgres, Storage, Realtime) |
| Hosting | Vercel |

## 🔄 How It Works
1. Sign up and create your profile.
2. Browse and filter potential flatmates.
3. Check the compatibility score.
4. Send an interest request.
5. Chat once the other person accepts.

## 🚀 Getting Started

### Prerequisites
- Node.js (current LTS) and npm
- Git
- A free Supabase account

### Installation
```bash
git clone https://github.com/vishalpatelspidermangit/<repository-name>.git
cd <repository-name>
npm install
```

### Environment Variables
Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_project_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Add `.env` to `.gitignore`. Never put the `service_role` key in frontend code.

### Database Setup
Run your SQL schema in the Supabase SQL Editor, then create a storage bucket for profile photos.

### Run Locally
```bash
npm run dev
```
Open the URL shown in the terminal (usually `http://localhost:5173`).

## 📁 Project Structure
Suggested layout:

```text
src/
├── components/   # Reusable UI
├── pages/        # Landing, Login, Profile, Browse, Matches, Chat
├── context/      # Auth state
├── lib/          # Supabase client, compatibility logic
├── App.jsx       # Routes
└── main.jsx      # Entry point
```

## 🗄 Database Design
Proposed tables:

| Table | Purpose | Key columns |
|---|---|---|
| `profiles` | User details | id, name, age, gender, city, locality, budget, habits, photo_url |
| `interests` | Requests | sender_id, receiver_id, status |
| `messages` | Chat | sender_id, receiver_id, content, created_at |
| `blocks` | Blocked users | blocker_id, blocked_id |
| `reports` | Safety reports | reporter_id, reported_id, reason |

## 🧮 Compatibility Score
A simple rule-based score out of 100:

| Factor | Weight |
|---|---|
| Budget | 25 |
| Location | 20 |
| Cleanliness | 20 |
| Sleep timing | 15 |
| Food habits | 10 |
| Smoking | 10 |

## 🔒 Security
- Enable Row Level Security on every table.
- Users can edit only their own profile.
- Only matched users can message each other.
- Phone numbers and emails are never shown publicly.

## 🌐 Deployment
1. Push the code to GitHub.
2. Import the repository into Vercel.
3. Add both environment variables.
4. Deploy, then add the live URL to Supabase Auth's URL settings.

## 🗺 Roadmap
- Verified profiles
- Room and flat listings with photos
- Notifications
- Map-based search

## 👨‍💻 Author
**Vishal Patel**
B.Tech Computer Science, CDGI Indore

- GitHub: [vishalpatelspidermangit](https://github.com/vishalpatelspidermangit)
- LinkedIn: [vishal-patel-589046360](https://linkedin.com/in/vishal-patel-589046360)
