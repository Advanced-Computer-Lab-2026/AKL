const mongoose = require("mongoose");
const SlotChangeRequest = require("../src/models/SlotChangeRequest.model");
const ref = () => new mongoose.Types.ObjectId();
const base = () => ({ student: ref(), term: ref(), schedule: ref(), course: ref(), offering: ref(), currentSlot: ref() });

test("student requests expose the canonical staff fields without losing their original fields", async () => {
  const request = new SlotChangeRequest({ ...base(), componentType: "LECTURE", slotField: "lectureSlot2", preferenceNote: "Tuesday please" });
  await request.validate();
  expect(request.slotType).toBe("LECTURE");
  expect(request.note).toBe("Tuesday please");
  expect(request.slotField).toBe("lectureSlot2");
  expect(request.statusUpdatedAt).toBeInstanceOf(Date);
});

test("staff decisions expose the response and replacement to the student API", async () => {
  const request = new SlotChangeRequest({ ...base(), slotType: "TUTORIAL", note: "Later please" });
  await request.validate();
  request.status = "APPROVED";
  request.responseNote = "Wednesday approved";
  request.decidedBy = ref();
  request.decidedAt = new Date();
  request.replacementSlot = ref();
  await request.validate();
  expect(request.componentType).toBe("TUTORIAL");
  expect(request.preferenceNote).toBe("Later please");
  expect(request.response).toBe("Wednesday approved");
  expect(String(request.respondedBy)).toBe(String(request.decidedBy));
  expect(request.respondedAt).toEqual(request.decidedAt);
});

test.each(["student", "staff"])("reads older %s records in both API shapes", side => {
  const fields = side === "student" ? { componentType: "LAB", preferenceNote: "Friday", response: "Approved" } : { slotType: "LAB", note: "Friday", responseNote: "Approved" };
  const request = SlotChangeRequest.hydrate({ _id: ref(), ...base(), ...fields, status: "APPROVED" });
  expect(request.slotType).toBe("LAB");
  expect(request.componentType).toBe("LAB");
  expect(request.note).toBe("Friday");
  expect(request.preferenceNote).toBe("Friday");
  expect(request.response).toBe("Approved");
  expect(request.responseNote).toBe("Approved");
});
