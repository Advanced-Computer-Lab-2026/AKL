import type { jsPDF } from "jspdf";

import { type Day, type ScheduleView } from "../types";
import {
  visibleScheduleDays,
  courseSlot,
  DAY_LABEL,
  hourRange,
  scheduleGroupLabel,
  toHours,
} from "../utils";
import { resolvePdfColors, type PdfColors, type Rgb } from "./resolveColors";
import { formatClockRange } from "@/lib/dateTime";

// A4 landscape, in millimetres.
const PAGE = { width: 297, height: 210, margin: 14 };
const TIME_COLUMN = 14;
const DAY_HEADER = 9;
const MAX_HOUR_HEIGHT = 20;

const FULL_DAY: Record<Day, string> = {
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
};

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const fill = (doc: jsPDF, { r, g, b }: Rgb) => doc.setFillColor(r, g, b);
const stroke = (doc: jsPDF, { r, g, b }: Rgb) => doc.setDrawColor(r, g, b);
const ink = (doc: jsPDF, { r, g, b }: Rgb) => doc.setTextColor(r, g, b);

/** Cuts text to the given number of lines that fit the width, adding "…" if it was cut. */
function fitLines(doc: jsPDF, text: string, width: number, maxLines: number) {
  const lines: string[] = doc.splitTextToSize(text, width);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, "")}…`;
  return kept;
}

function drawHeader(
  doc: jsPDF,
  schedule: ScheduleView,
  colors: PdfColors,
  now: Date,
) {
  const { margin, width } = PAGE;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  ink(doc, colors.text);
  doc.text("My schedule", margin, margin + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  const details = [
    schedule.student.fullName,
    scheduleGroupLabel(schedule),
    formatStatus(schedule.workflowStatus),
  ].filter(Boolean);
  ink(doc, colors.muted);
  doc.text(details.join("  ·  "), margin, margin + 13);

  doc.setFontSize(9);
  doc.text(
    `Jadwal  ·  Generated ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
    width - margin,
    margin + 6,
    { align: "right" },
  );
}

function drawTimetable(
  doc: jsPDF,
  schedule: ScheduleView,
  colors: PdfColors,
  top: number,
  bottom: number,
) {
  const { start, end } = hourRange(schedule);
  const hours = end - start;
  const days = visibleScheduleDays(schedule);
  const gridLeft = PAGE.margin + TIME_COLUMN;
  const gridWidth = PAGE.width - PAGE.margin - gridLeft;
  const dayWidth = gridWidth / days.length;
  const bodyTop = top + DAY_HEADER;
  const hourHeight = Math.min(MAX_HOUR_HEIGHT, (bottom - bodyTop) / hours);
  const gridBottom = bodyTop + hours * hourHeight;

  // Day headings.
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  days.forEach((day, index) => {
    const x = gridLeft + index * dayWidth;
    fill(doc, colors.header);
    doc.roundedRect(x + 1, top, dayWidth - 2, DAY_HEADER - 2, 1.5, 1.5, "F");
    ink(doc, colors.headerText);
    doc.text(FULL_DAY[day], x + dayWidth / 2, top + 5.4, { align: "center" });
  });

  // Hour lines and labels.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setLineWidth(0.15);
  stroke(doc, colors.line);
  for (let i = 0; i <= hours; i += 1) {
    const y = bodyTop + i * hourHeight;
    doc.line(gridLeft, y, gridLeft + gridWidth, y);
    if (i < hours) {
      ink(doc, colors.muted);
      doc.text(
        `${String(start + i).padStart(2, "0")}:00`,
        gridLeft - 2,
        y + 3,
        { align: "right" },
      );
    }
  }
  for (let i = 0; i <= days.length; i += 1) {
    const x = gridLeft + i * dayWidth;
    doc.line(x, bodyTop, x, gridBottom);
  }

  // Sessions.
  days.forEach((day, index) => {
    for (const session of schedule.week[day]) {
      const x = gridLeft + index * dayWidth + 1;
      const y =
        bodyTop + (toHours(session.startTime) - start) * hourHeight + 0.5;
      const height =
        (toHours(session.endTime) - toHours(session.startTime)) * hourHeight -
        1;
      const width = dayWidth - 2;
      const slot = colors.slot[courseSlot(schedule, session.courseCode)];

      fill(doc, slot.fill);
      doc.roundedRect(x, y, width, height, 1.5, 1.5, "F");

      ink(doc, slot.text);
      const textWidth = width - 4;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(session.courseCode, x + 2, y + 4.4);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      const type = session.type[0] + session.type.slice(1).toLowerCase();
      const time = formatClockRange(session.startTime, session.endTime);
      const lines = [
        ...(height > 18 ? fitLines(doc, session.courseName, textWidth, 2) : []),
        `${type} · ${session.room}`,
        ...(height > 12 ? [time] : []),
      ];
      lines.forEach((line, lineIndex) => {
        const lineY = y + 8.6 + lineIndex * 3.4;
        if (lineY < y + height - 0.5) doc.text(line, x + 2, lineY);
      });
    }
  });

  return gridBottom;
}

function drawCourses(
  doc: jsPDF,
  schedule: ScheduleView,
  colors: PdfColors,
  top: number,
) {
  const { margin, width } = PAGE;
  let y = top;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");

  const columnWidth = (width - 2 * margin) / 2;
  schedule.courses.forEach(({ course }, index) => {
    const column = index % 2;
    const x = margin + column * columnWidth;
    const slot = colors.slot[courseSlot(schedule, course.code)];
    fill(doc, slot.fill);
    doc.roundedRect(x, y - 2.8, 3.6, 3.6, 0.8, 0.8, "F");
    ink(doc, colors.text);
    doc.text(`${course.code}  ${course.name}`, x + 6, y);
    if (column === 1) y += 5;
  });
  if (schedule.courses.length % 2 === 1) y += 5;

  ink(doc, colors.muted);
  const daysOff =
    schedule.daysOff.length > 0
      ? schedule.daysOff.map((day) => DAY_LABEL[day]).join(", ")
      : "none";
  doc.text(`Days off: ${daysOff}`, margin, y + 1);
}

/**
 * Builds the student's weekly timetable as an A4 landscape PDF and downloads
 * it. jsPDF is loaded on demand, so it isn't part of the main bundle.
 */
export async function downloadSchedulePdf(
  schedule: ScheduleView,
  now = new Date(),
) {
  const { jsPDF: PdfDocument } = await import("jspdf");
  const colors = resolvePdfColors();
  const doc = new PdfDocument({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  drawHeader(doc, schedule, colors, now);

  const courseRows = Math.ceil(schedule.courses.length / 2);
  const coursesHeight = courseRows * 5 + 9;
  const gridBottom = drawTimetable(
    doc,
    schedule,
    colors,
    PAGE.margin + 20,
    PAGE.height - PAGE.margin - coursesHeight,
  );
  drawCourses(doc, schedule, colors, gridBottom + 9);

  doc.setProperties({ title: `My schedule · ${schedule.student.fullName}` });
  doc.save(`my-schedule-${slug(schedule.student.fullName) || "student"}.pdf`);
}
