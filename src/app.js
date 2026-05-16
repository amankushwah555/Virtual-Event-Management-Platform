const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const authRoutes = require("./routes/auth");
const eventRoutes = require("./routes/events");

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Virtual Event Management Platform API" });
});

app.use("/", authRoutes);
app.use("/events", eventRoutes);

module.exports = app;
