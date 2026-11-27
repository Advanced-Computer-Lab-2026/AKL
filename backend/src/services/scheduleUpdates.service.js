const mongoose = require("mongoose");

// One database-backed stream per server process. MongoDB change streams deliver
// committed changes across server instances, including coordinator edits.
const listeners = new Set();
let stream;
let pending;

const stop = () => {
  clearTimeout(pending);
  pending = undefined;
  const previous = stream;
  stream = undefined;
  if (previous) void previous.close().catch(() => {});
};

const subscribe = (response) => {
  listeners.add(response);
  if (!stream) {
    stream = mongoose.connection.db.watch([
      { $match: { "ns.coll": { $in: ["schedules", "scheduleSwapRequests"] } } },
    ]);
    stream.on("change", () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = undefined;
        // No identities, request ids or schedule contents are broadcast.
        for (const client of listeners)
          client.write("event: schedule-updated\ndata: {}\n\n");
      }, 20);
    });
    stream.on("error", () => {
      for (const client of listeners) client.end();
      listeners.clear();
      stop();
    });
  }
  return () => {
    listeners.delete(response);
    if (!listeners.size) stop();
  };
};

module.exports = { subscribe };
