/**
 * Creates the reservable rooms: every room name used by class slots that has a reservable type,
 * plus the new circuits and computer labs, which are open only on some days and periods.
 * Safe to run again: rooms are matched by name.
 *
 *   npm run seed:rooms
 */
require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const { Room, SlotGroup } = require("../models");
const { NEW_ROOMS, roomTypeForName } = require("../config/roomCatalogue");

const openPeriodsOf = (open) =>
  Object.entries(open).flatMap(([day, [from, to]]) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      day,
      period: from + i,
    })),
  );

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const names = await SlotGroup.distinct("room");
  let added = 0;
  for (const name of names) {
    const type = roomTypeForName(name);
    if (!type) continue;
    const result = await Room.updateOne(
      { name },
      { $set: { type }, $unset: { openPeriods: "" } },
      { upsert: true },
    );
    if (result.upsertedCount) added += 1;
  }
  for (const { name, type, open } of NEW_ROOMS) {
    const result = await Room.updateOne(
      { name },
      { $set: { type, openPeriods: openPeriodsOf(open) } },
      { upsert: true },
    );
    if (result.upsertedCount) added += 1;
  }
  const counts = await Room.aggregate([
    { $group: { _id: "$type", rooms: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  console.log(`Rooms added: ${added}`);
  for (const { _id, rooms } of counts) console.log(`  ${_id}: ${rooms}`);
  await mongoose.disconnect();
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
