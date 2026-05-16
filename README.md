# Virtual Event Management Platform

A Node.js/Express backend system for managing virtual events, featuring user authentication, event scheduling, and participant management using in-memory data structures.

## Features

- **User Authentication** — Registration and login with bcrypt password hashing and JWT session tokens
- **Role-Based Access** — Organizer and attendee roles with protected routes
- **Event CRUD** — Create, read, update, and delete events (organizers only)
- **Participant Registration** — Attendees can register for events with email confirmation
- **Async Email Notifications** — Confirmation emails sent on event registration via Nodemailer

## Tech Stack

- Node.js, Express.js
- bcryptjs (password hashing)
- jsonwebtoken (JWT authentication)
- nodemailer (email notifications)
- jest + supertest (testing)

## Getting Started

### Prerequisites

- Node.js (v16+)

### Installation

```bash
git clone https://github.com/amankushwah555/Virtual-Event-Management-Platform.git
cd Virtual-Event-Management-Platform
npm install
```

### Environment Variables

Create a `.env` file in the root:

```
PORT=3000
JWT_SECRET=your_secret_key
EMAIL_HOST=smtp.ethereal.email
EMAIL_PORT=587
EMAIL_USER=your_email@ethereal.email
EMAIL_PASS=your_email_password
```

### Run the Server

```bash
npm start
```

Server starts at `http://localhost:3000`.

### Run Tests

```bash
npm run test
```

## API Endpoints

### Authentication

| Method | Endpoint    | Description         | Auth Required |
|--------|-------------|---------------------|---------------|
| POST   | `/register` | Register a new user | No            |
| POST   | `/login`    | Login and get JWT   | No            |

### Events

| Method | Endpoint                | Description              | Auth Required       |
|--------|-------------------------|--------------------------|---------------------|
| GET    | `/events`               | List all events          | No                  |
| GET    | `/events/:id`           | Get event details        | No                  |
| POST   | `/events`               | Create a new event       | Yes (Organizer)     |
| PUT    | `/events/:id`           | Update an event          | Yes (Owner)         |
| DELETE | `/events/:id`           | Delete an event          | Yes (Owner)         |
| POST   | `/events/:id/register`  | Register for an event    | Yes (Authenticated) |

### Request/Response Examples

**Register:**
```json
POST /register
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepass",
  "role": "organizer"
}
```

**Login:**
```json
POST /login
{ "email": "john@example.com", "password": "securepass" }

// Response: { "message": "Login successful.", "token": "eyJhb..." }
```

**Create Event** (include `Authorization: Bearer <token>` header):
```json
POST /events
{
  "title": "Tech Talk",
  "description": "A talk on Node.js",
  "date": "2026-06-15",
  "time": "14:00",
  "location": "Online"
}
```

**Register for Event:**
```
POST /events/1/register
Authorization: Bearer <token>
```

## Project Structure

```
├── src/
│   ├── app.js              # Express app setup
│   ├── server.js           # Server entry point
│   ├── data/
│   │   └── store.js        # In-memory data store
│   ├── middleware/
│   │   └── auth.js         # JWT auth & role middleware
│   ├── routes/
│   │   ├── auth.js         # Registration & login routes
│   │   └── events.js       # Event CRUD & registration routes
│   └── utils/
│       └── email.js        # Email notification utility
├── tests/
│   └── app.test.js         # Test suite (30 tests)
├── .env                    # Environment variables
├── .gitignore
├── package.json
└── README.md
```
