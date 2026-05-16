const request = require("supertest");
const app = require("../src/app");
const { resetStore } = require("../src/data/store");
const { sendRegistrationEmail } = require("../src/utils/email");

// Mock the email utility
jest.mock("../src/utils/email", () => ({
  sendRegistrationEmail: jest.fn().mockResolvedValue({ success: true, messageId: "mock-id" }),
}));

beforeEach(() => {
  resetStore();
  jest.clearAllMocks();
});

// ─── Helper Functions ───

async function registerUser(userData) {
  return request(app).post("/register").send(userData);
}

async function loginUser(credentials) {
  return request(app).post("/login").send(credentials);
}

async function getOrganizerToken() {
  await registerUser({ name: "Organizer", email: "org@test.com", password: "pass123", role: "organizer" });
  const res = await loginUser({ email: "org@test.com", password: "pass123" });
  return res.body.token;
}

async function getAttendeeToken() {
  await registerUser({ name: "Attendee", email: "att@test.com", password: "pass123", role: "attendee" });
  const res = await loginUser({ email: "att@test.com", password: "pass123" });
  return res.body.token;
}

// ─── User Registration Tests ───

describe("POST /register", () => {
  it("should register a new user successfully", async () => {
    const res = await registerUser({ name: "John", email: "john@test.com", password: "pass123" });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe("User registered successfully.");
    expect(res.body.user).toHaveProperty("id");
    expect(res.body.user.email).toBe("john@test.com");
    expect(res.body.user.role).toBe("attendee");
    expect(res.body.user).not.toHaveProperty("password");
  });

  it("should register a user as organizer when role is specified", async () => {
    const res = await registerUser({ name: "Jane", email: "jane@test.com", password: "pass123", role: "organizer" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("organizer");
  });

  it("should default to attendee for invalid role", async () => {
    const res = await registerUser({ name: "Bob", email: "bob@test.com", password: "pass123", role: "admin" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("attendee");
  });

  it("should reject duplicate email", async () => {
    await registerUser({ name: "John", email: "john@test.com", password: "pass123" });
    const res = await registerUser({ name: "John2", email: "john@test.com", password: "pass456" });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("User with this email already exists.");
  });

  it("should reject registration with missing fields", async () => {
    const res = await registerUser({ name: "John" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Name, email, and password are required.");
  });
});

// ─── User Login Tests ───

describe("POST /login", () => {
  beforeEach(async () => {
    await registerUser({ name: "John", email: "john@test.com", password: "pass123" });
  });

  it("should login successfully with valid credentials", async () => {
    const res = await loginUser({ email: "john@test.com", password: "pass123" });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Login successful.");
    expect(res.body).toHaveProperty("token");
  });

  it("should reject login with wrong password", async () => {
    const res = await loginUser({ email: "john@test.com", password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password.");
  });

  it("should reject login with non-existent email", async () => {
    const res = await loginUser({ email: "nobody@test.com", password: "pass123" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password.");
  });

  it("should reject login with missing fields", async () => {
    const res = await loginUser({ email: "john@test.com" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Email and password are required.");
  });
});

// ─── Event CRUD Tests ───

describe("Event Management", () => {
  let organizerToken;

  beforeEach(async () => {
    organizerToken = await getOrganizerToken();
  });

  describe("POST /events", () => {
    it("should create an event as organizer", async () => {
      const res = await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Tech Talk", description: "A tech talk", date: "2026-06-15", time: "14:00", location: "Online" });
      expect(res.status).toBe(201);
      expect(res.body.event.title).toBe("Tech Talk");
      expect(res.body.event.participants).toEqual([]);
    });

    it("should reject event creation without auth", async () => {
      const res = await request(app)
        .post("/events")
        .send({ title: "Tech Talk", date: "2026-06-15", time: "14:00" });
      expect(res.status).toBe(401);
    });

    it("should reject event creation by attendee", async () => {
      const attendeeToken = await getAttendeeToken();
      const res = await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${attendeeToken}`)
        .send({ title: "Tech Talk", date: "2026-06-15", time: "14:00" });
      expect(res.status).toBe(403);
    });

    it("should reject event creation with missing required fields", async () => {
      const res = await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Tech Talk" });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /events", () => {
    it("should return all events", async () => {
      await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Event 1", date: "2026-06-15", time: "14:00" });
      await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Event 2", date: "2026-07-20", time: "10:00" });

      const res = await request(app).get("/events");
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toHaveProperty("participantCount");
    });

    it("should return empty array when no events exist", async () => {
      const res = await request(app).get("/events");
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe("GET /events/:id", () => {
    it("should return a single event", async () => {
      await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Event 1", date: "2026-06-15", time: "14:00" });

      const res = await request(app).get("/events/1");
      expect(res.status).toBe(200);
      expect(res.body.title).toBe("Event 1");
    });

    it("should return 404 for non-existent event", async () => {
      const res = await request(app).get("/events/999");
      expect(res.status).toBe(404);
    });
  });

  describe("PUT /events/:id", () => {
    beforeEach(async () => {
      await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Original", date: "2026-06-15", time: "14:00" });
    });

    it("should update an event", async () => {
      const res = await request(app)
        .put("/events/1")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Updated Title", date: "2026-07-01" });
      expect(res.status).toBe(200);
      expect(res.body.event.title).toBe("Updated Title");
      expect(res.body.event.date).toBe("2026-07-01");
    });

    it("should return 404 for non-existent event", async () => {
      const res = await request(app)
        .put("/events/999")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "Updated" });
      expect(res.status).toBe(404);
    });

    it("should reject update by different organizer", async () => {
      await registerUser({ name: "Org2", email: "org2@test.com", password: "pass123", role: "organizer" });
      const loginRes = await loginUser({ email: "org2@test.com", password: "pass123" });
      const otherToken = loginRes.body.token;

      const res = await request(app)
        .put("/events/1")
        .set("Authorization", `Bearer ${otherToken}`)
        .send({ title: "Hijacked" });
      expect(res.status).toBe(403);
    });
  });

  describe("DELETE /events/:id", () => {
    beforeEach(async () => {
      await request(app)
        .post("/events")
        .set("Authorization", `Bearer ${organizerToken}`)
        .send({ title: "To Delete", date: "2026-06-15", time: "14:00" });
    });

    it("should delete an event", async () => {
      const res = await request(app)
        .delete("/events/1")
        .set("Authorization", `Bearer ${organizerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Event deleted successfully.");

      const getRes = await request(app).get("/events");
      expect(getRes.body).toHaveLength(0);
    });

    it("should return 404 for non-existent event", async () => {
      const res = await request(app)
        .delete("/events/999")
        .set("Authorization", `Bearer ${organizerToken}`);
      expect(res.status).toBe(404);
    });

    it("should reject delete by different organizer", async () => {
      await registerUser({ name: "Org2", email: "org2@test.com", password: "pass123", role: "organizer" });
      const loginRes = await loginUser({ email: "org2@test.com", password: "pass123" });
      const otherToken = loginRes.body.token;

      const res = await request(app)
        .delete("/events/1")
        .set("Authorization", `Bearer ${otherToken}`);
      expect(res.status).toBe(403);
    });
  });
});

// ─── Participant Registration Tests ───

describe("POST /events/:id/register", () => {
  let organizerToken, attendeeToken;

  beforeEach(async () => {
    organizerToken = await getOrganizerToken();
    attendeeToken = await getAttendeeToken();

    await request(app)
      .post("/events")
      .set("Authorization", `Bearer ${organizerToken}`)
      .send({ title: "Workshop", date: "2026-06-15", time: "10:00" });
  });

  it("should register an attendee for an event", async () => {
    const res = await request(app)
      .post("/events/1/register")
      .set("Authorization", `Bearer ${attendeeToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Successfully registered for the event.");
    expect(res.body.emailSent).toBe(true);
    expect(sendRegistrationEmail).toHaveBeenCalledWith("att@test.com", "Workshop");
  });

  it("should prevent duplicate registration", async () => {
    await request(app)
      .post("/events/1/register")
      .set("Authorization", `Bearer ${attendeeToken}`);
    const res = await request(app)
      .post("/events/1/register")
      .set("Authorization", `Bearer ${attendeeToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("You are already registered for this event.");
  });

  it("should return 404 for non-existent event", async () => {
    const res = await request(app)
      .post("/events/999/register")
      .set("Authorization", `Bearer ${attendeeToken}`);
    expect(res.status).toBe(404);
  });

  it("should reject registration without auth", async () => {
    const res = await request(app).post("/events/1/register");
    expect(res.status).toBe(401);
  });

  it("should add participant to event's participant list", async () => {
    await request(app)
      .post("/events/1/register")
      .set("Authorization", `Bearer ${attendeeToken}`);

    const eventRes = await request(app).get("/events/1");
    expect(eventRes.body.participants).toHaveLength(1);
    expect(eventRes.body.participants[0].email).toBe("att@test.com");
  });
});

// ─── Auth Middleware Tests ───

describe("Authentication Middleware", () => {
  it("should reject requests with no token", async () => {
    const res = await request(app).post("/events").send({ title: "Test" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Access denied. No token provided.");
  });

  it("should reject requests with invalid token", async () => {
    const res = await request(app)
      .post("/events")
      .set("Authorization", "Bearer invalidtoken123")
      .send({ title: "Test" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid or expired token.");
  });
});
