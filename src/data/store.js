const users = [];
const events = [];

let userIdCounter = 1;
let eventIdCounter = 1;

function getNextUserId() {
  return userIdCounter++;
}

function getNextEventId() {
  return eventIdCounter++;
}

function resetStore() {
  users.length = 0;
  events.length = 0;
  userIdCounter = 1;
  eventIdCounter = 1;
}

module.exports = { users, events, getNextUserId, getNextEventId, resetStore };
