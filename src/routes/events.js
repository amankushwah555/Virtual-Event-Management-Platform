const express = require("express");
const { events, getNextEventId } = require("../data/store");
const { authenticate, authorizeOrganizer } = require("../middleware/auth");
const { sendRegistrationEmail } = require("../utils/email");

const router = express.Router();

// GET /events - List all events (public)
router.get("/", (req, res) => {
  const publicEvents = events.map(({ id, title, description, date, time, location, organizerId, participants }) => ({
    id,
    title,
    description,
    date,
    time,
    location,
    organizerId,
    participantCount: participants.length,
  }));
  res.status(200).json(publicEvents);
});

// GET /events/:id - Get single event (public)
router.get("/:id", (req, res) => {
  const event = events.find((e) => e.id === parseInt(req.params.id));
  if (!event) {
    return res.status(404).json({ error: "Event not found." });
  }
  res.status(200).json(event);
});

// POST /events - Create event (organizers only)
router.post("/", authenticate, authorizeOrganizer, (req, res) => {
  const { title, description, date, time, location } = req.body;

  if (!title || !date || !time) {
    return res.status(400).json({ error: "Title, date, and time are required." });
  }

  const newEvent = {
    id: getNextEventId(),
    title,
    description: description || "",
    date,
    time,
    location: location || "",
    organizerId: req.user.id,
    participants: [],
  };

  events.push(newEvent);
  res.status(201).json({ message: "Event created successfully.", event: newEvent });
});

// PUT /events/:id - Update event (organizer who created it)
router.put("/:id", authenticate, authorizeOrganizer, (req, res) => {
  const event = events.find((e) => e.id === parseInt(req.params.id));
  if (!event) {
    return res.status(404).json({ error: "Event not found." });
  }

  if (event.organizerId !== req.user.id) {
    return res.status(403).json({ error: "You can only update your own events." });
  }

  const { title, description, date, time, location } = req.body;
  if (title) event.title = title;
  if (description !== undefined) event.description = description;
  if (date) event.date = date;
  if (time) event.time = time;
  if (location !== undefined) event.location = location;

  res.status(200).json({ message: "Event updated successfully.", event });
});

// DELETE /events/:id - Delete event (organizer who created it)
router.delete("/:id", authenticate, authorizeOrganizer, (req, res) => {
  const eventIndex = events.findIndex((e) => e.id === parseInt(req.params.id));
  if (eventIndex === -1) {
    return res.status(404).json({ error: "Event not found." });
  }

  if (events[eventIndex].organizerId !== req.user.id) {
    return res.status(403).json({ error: "You can only delete your own events." });
  }

  const deleted = events.splice(eventIndex, 1)[0];
  res.status(200).json({ message: "Event deleted successfully.", event: deleted });
});

// POST /events/:id/register - Register for an event (authenticated users)
router.post("/:id/register", authenticate, async (req, res) => {
  try {
    const event = events.find((e) => e.id === parseInt(req.params.id));
    if (!event) {
      return res.status(404).json({ error: "Event not found." });
    }

    const alreadyRegistered = event.participants.find((p) => p.userId === req.user.id);
    if (alreadyRegistered) {
      return res.status(409).json({ error: "You are already registered for this event." });
    }

    event.participants.push({
      userId: req.user.id,
      email: req.user.email,
      registeredAt: new Date().toISOString(),
    });

    // Send confirmation email asynchronously
    const emailResult = await sendRegistrationEmail(req.user.email, event.title);

    res.status(200).json({
      message: "Successfully registered for the event.",
      event: { id: event.id, title: event.title },
      emailSent: emailResult.success,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error." });
  }
});

module.exports = router;
