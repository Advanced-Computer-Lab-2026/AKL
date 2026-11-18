/**
 * @file fixSlotDurations.js
 * @description One-off: realign slotGroups to the university periods shown on the schedule axis
 * (13:30-15:00 -> 13:45-15:15, 15:15-16:45 -> 15:45-17:15), and stretch any slot shorter than 90 minutes to 90.
 * Usage: node src/scripts/fixSlotDurations.js          (dry run)
 *        node src/scripts/fixSlotDurations.js --apply
 */
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { SlotGroup } = require("../models");

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toHHmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const SHIFT = { "13:30": "13:45", "15:15": "15:45" };

(async () => {
  await connectDB();
  const apply = process.argv.includes("--apply");
  const ops = [];
  for (const s of await SlotGroup.find().lean()) {
    const start = SHIFT[s.startTime] ?? s.startTime;
    const end = toHHmm(toMin(start) + Math.max(90, toMin(s.endTime) - toMin(s.startTime)));
    if (start === s.startTime && end === s.endTime) continue;
    ops.push({ updateOne: { filter: { _id: s._id }, update: { $set: { startTime: start, endTime: end } } } });
  }
  if (apply && ops.length) await SlotGroup.bulkWrite(ops);
  console.log(`${ops.length} slot(s) ${apply ? "updated" : "would be updated (rerun with --apply)"} in "${mongoose.connection.name}"`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
