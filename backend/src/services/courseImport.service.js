/**
 * @file courseImport.service.js
 * @description Req 47 (128): an administrator imports course records into the
 * catalogue from a CSV file.
 */

const mongoose = require("mongoose");
const { parse } = require("csv-parse/sync");
const { Course } = require("../models");
const { CourseType, Faculty, Major, Season } = require("../models/enums");
const AppError = require("../utils/AppError");

const MAX_ROWS = 1000;
const LIST_SEPARATOR = /[;|]/;
const SEASON_ORDER = Object.values(Season);

/** Each field's accepted header spellings, normalized (lowercase letters/digits only). */
const COLUMNS = Object.freeze([
  { field: "code", required: true, aliases: ["code", "coursecode"] },
  { field: "name", required: true, aliases: ["name", "coursename"] },
  { field: "creditHours", required: true, aliases: ["credithours", "credits"] },
  { field: "courseType", required: true, aliases: ["coursetype", "type"] },
  { field: "faculty", required: false, aliases: ["faculty"] },
  { field: "majors", required: true, aliases: ["majors", "major"] },
  {
    field: "recommendedSemester",
    required: true,
    aliases: ["recommendedsemester", "semester"],
  },
  {
    field: "offeringSeasons",
    required: true,
    aliases: ["offeringseasons", "offeringseason", "seasons", "season"],
  },
  {
    field: "prerequisites",
    required: false,
    aliases: ["prerequisites", "prerequisite", "prereqs"],
  },
]);

const Action = Object.freeze({ CREATED: "CREATED", UPDATED: "UPDATED" });

const normalizeHeader = (header) =>
  String(header)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const normalizeCode = (code) => code.trim().replace(/\s+/g, " ").toUpperCase();
const splitList = (cell) => [
  ...new Set(
    cell
      .split(LIST_SEPARATOR)
      .map((value) => value.trim())
      .filter(Boolean),
  ),
];
const sharesMajor = (a, b) => a.some((major) => b.includes(major));

const validationFailed = (details) =>
  new AppError(
    "The CSV file has errors. Nothing was imported; fix the file and upload it again.",
    400,
    "CSV_VALIDATION_FAILED",
    details,
  );

/**
 * Maps header cells to fields.
 * @returns {{ columnIndex: Object<string, number>, columnErrors: Array<Object> }}
 */
const mapHeader = (headerCells) => {
  const columnIndex = {};
  const columnErrors = [];

  headerCells.forEach((cell, index) => {
    const normalized = normalizeHeader(cell);
    if (!normalized) return;
    const column = COLUMNS.find(({ aliases }) => aliases.includes(normalized));
    if (!column) {
      columnErrors.push({ column: cell, message: `Unknown column "${cell}".` });
    } else if (column.field in columnIndex) {
      columnErrors.push({
        column: cell,
        message: `Column "${column.field}" appears more than once.`,
      });
    } else {
      columnIndex[column.field] = index;
    }
  });

  COLUMNS.filter(
    ({ required, field }) => required && !(field in columnIndex),
  ).forEach(({ field }) =>
    columnErrors.push({
      column: field,
      message: `Required column "${field}" is missing.`,
    }),
  );

  return { columnIndex, columnErrors };
};

/** Validates one enum-list cell (majors, offeringSeasons). */
const parseEnumList = (cell, allowed, label, addError) => {
  const values = splitList(cell).map((value) => value.toUpperCase());
  if (values.length === 0) {
    addError(`${label} is required.`);
    return null;
  }
  const invalid = values.filter((value) => !allowed.includes(value));
  if (invalid.length) {
    addError(
      `Invalid ${label} "${invalid.join(", ")}". Allowed: ${allowed.join(", ")}.`,
    );
    return null;
  }
  return values;
};

/**
 * Validates one data row's cells, independent of other rows and the database.
 * @returns {{ course: Object|null, errors: Array<Object> }}
 */
const parseRow = (cells, columnIndex, row) => {
  const errors = [];
  const cell = (field) =>
    field in columnIndex ? String(cells[columnIndex[field]] ?? "").trim() : "";
  const errorFor = (column) => (message) =>
    errors.push({ row, column, value: cell(column), message });

  const code = normalizeCode(cell("code"));
  if (!code) errorFor("code")("Course code is required.");

  const name = cell("name");
  if (!name) errorFor("name")("Course name is required.");

  let creditHours = null;
  if (!/^\d+(\.\d+)?$/.test(cell("creditHours"))) {
    errorFor("creditHours")("Credit hours must be a number of 0 or more.");
  } else {
    creditHours = Number(cell("creditHours"));
  }

  const courseType = cell("courseType").toUpperCase();
  if (!Object.values(CourseType).includes(courseType)) {
    errorFor("courseType")(
      `Course type must be one of ${Object.values(CourseType).join(", ")}.`,
    );
  }

  const faculty = cell("faculty").toUpperCase() || Faculty.MET;
  if (!Object.values(Faculty).includes(faculty)) {
    errorFor("faculty")(
      `Faculty must be one of ${Object.values(Faculty).join(", ")}.`,
    );
  }

  const majors = parseEnumList(
    cell("majors"),
    Object.values(Major),
    "major",
    errorFor("majors"),
  );

  let recommendedSemester = null;
  const semester = Number(cell("recommendedSemester"));
  if (
    !/^\d+$/.test(cell("recommendedSemester")) ||
    semester < 1 ||
    semester > 10
  ) {
    errorFor("recommendedSemester")(
      "Recommended semester must be a whole number from 1 to 10.",
    );
  } else {
    recommendedSemester = semester;
  }

  const offeringSeasons = parseEnumList(
    cell("offeringSeasons"),
    SEASON_ORDER,
    "offering season",
    errorFor("offeringSeasons"),
  );

  const prerequisites = splitList(cell("prerequisites")).map(normalizeCode);
  if (code && prerequisites.includes(code)) {
    errorFor("prerequisites")("A course cannot be its own prerequisite.");
  }

  if (errors.length) return { course: null, errors };
  return {
    course: {
      row,
      code,
      name,
      creditHours,
      courseType,
      faculty,
      majors: [...majors].sort(),
      recommendedSemester,
      offeringSeasons: [...offeringSeasons].sort(
        (a, b) => SEASON_ORDER.indexOf(a) - SEASON_ORDER.indexOf(b),
      ),
      prerequisites,
    },
    errors,
  };
};

/** Existing courses that a row would update: same code and semester, a shared major (see header). */
const findExistingMatches = (row, existingCourses) =>
  existingCourses.filter(
    (course) =>
      course.code === row.code &&
      course.recommendedSemester === row.recommendedSemester &&
      sharesMajor(course.majors, row.majors),
  );

const describe = (course) =>
  `${course.code} (${course.majors.join("/")}, semester ${course.recommendedSemester})`;

/**
 * Resolves a row's prerequisite codes to course ids. Candidates are the
 * catalogue AFTER the import (file rows replace the courses they update).
 * A prerequisite must share a major with the course; if several do, the one
 * recommended in an earlier semester is used, and anything still ambiguous is
 * an error.
 */
const resolvePrerequisites = (row, catalogue, addError) =>
  row.prerequisites
    .map((prerequisiteCode) => {
      let candidates = catalogue.filter(
        (course) =>
          course.code === prerequisiteCode &&
          sharesMajor(course.majors, row.majors),
      );
      if (candidates.length === 0) {
        addError(
          `Prerequisite "${prerequisiteCode}" was not found for major ${row.majors.join("/")} (in the file or the catalogue).`,
        );
        return null;
      }
      if (candidates.length > 1) {
        candidates = candidates.filter(
          (course) => course.recommendedSemester < row.recommendedSemester,
        );
      }
      if (candidates.length !== 1) {
        addError(
          `Prerequisite "${prerequisiteCode}" is ambiguous: more than one course with that code fits this course's majors and semester.`,
        );
        return null;
      }
      if (String(candidates[0]._id) === String(row._id)) {
        addError("A course cannot be its own prerequisite.");
        return null;
      }
      return candidates[0]._id;
    })
    .filter(Boolean);

/** Parses the CSV text into a header and data rows with their file line numbers. */
const readCsv = (csvText) => {
  let records;
  try {
    records = parse(csvText, {
      bom: true,
      info: true,
      relax_column_count: true,
      skip_empty_lines: true,
    });
  } catch (error) {
    throw new AppError(
      `The file is not a valid CSV: ${error.message}`,
      400,
      "INVALID_CSV",
    );
  }

  const rows = records.filter(({ record }) =>
    record.some((cell) => String(cell).trim() !== ""),
  );
  if (rows.length === 0) {
    throw new AppError("The CSV file is empty.", 400, "EMPTY_CSV");
  }
  const [header, ...data] = rows;
  if (data.length === 0) {
    throw new AppError(
      "The CSV file has a header row but no courses.",
      400,
      "EMPTY_CSV",
    );
  }
  if (data.length > MAX_ROWS) {
    throw new AppError(
      `The CSV file has ${data.length} courses; import at most ${MAX_ROWS} at a time.`,
      400,
      "TOO_MANY_ROWS",
    );
  }
  return {
    header: header.record,
    data: data.map(({ record, info }) => ({ cells: record, line: info.lines })),
  };
};

/**
 * Validates the whole file against itself and the catalogue, and builds the
 * write plan. Reads only.
 * @returns {Promise<Array<Object>>} One planned course per row, in file order.
 * @throws {AppError} CSV_VALIDATION_FAILED with `{ columnErrors, rowErrors }`.
 */
const buildPlan = async (csvText) => {
  const { header, data } = readCsv(csvText);

  const { columnIndex, columnErrors } = mapHeader(header);
  if (columnErrors.length)
    throw validationFailed({ columnErrors, rowErrors: [] });

  const rowErrors = [];
  const rows = [];
  data.forEach(({ cells, line }) => {
    const { course, errors } = parseRow(cells, columnIndex, line);
    rowErrors.push(...errors);
    if (course) rows.push(course);
  });

  // Two rows that the database would treat as the same course.
  rows.forEach((row, index) => {
    const earlier = rows
      .slice(0, index)
      .find((other) => findExistingMatches(row, [other]).length);
    if (earlier) {
      rowErrors.push({
        row: row.row,
        column: "code",
        value: row.code,
        message: `Duplicates row ${earlier.row} (same code and semester, shared major). Keep one row per course.`,
      });
    }
  });

  const codes = [
    ...new Set(rows.flatMap((row) => [row.code, ...row.prerequisites])),
  ];
  const existing = codes.length
    ? await Course.find({ code: { $in: codes } })
        .select("code majors recommendedSemester")
        .lean()
    : [];

  const replacedIds = new Set();
  rows.forEach((row) => {
    const matches = findExistingMatches(row, existing);
    if (matches.length > 1) {
      rowErrors.push({
        row: row.row,
        column: "majors",
        value: row.majors.join(";"),
        message: `Matches ${matches.length} existing courses (${matches.map(describe).join(", ")}). Use one row per existing course.`,
      });
      return;
    }
    row.action = matches.length ? Action.UPDATED : Action.CREATED;
    row._id = matches.length ? matches[0]._id : new mongoose.Types.ObjectId();
    if (matches.length) replacedIds.add(String(matches[0]._id));
  });

  const catalogue = [
    ...existing.filter((course) => !replacedIds.has(String(course._id))),
    ...rows.filter((row) => row._id),
  ];
  rows
    .filter((row) => row._id)
    .forEach((row) => {
      row.prerequisiteIds = resolvePrerequisites(row, catalogue, (message) =>
        rowErrors.push({
          row: row.row,
          column: "prerequisites",
          value: row.prerequisites.join(";"),
          message,
        }),
      );
    });

  if (rowErrors.length) {
    rowErrors.sort((a, b) => a.row - b.row);
    throw validationFailed({ columnErrors: [], rowErrors });
  }
  return rows;
};

const toFields = (row) => ({
  code: row.code,
  name: row.name,
  creditHours: row.creditHours,
  courseType: row.courseType,
  faculty: row.faculty,
  majors: row.majors,
  recommendedSemester: row.recommendedSemester,
  offeringSeasons: row.offeringSeasons,
  prerequisites: row.prerequisiteIds,
});

/** Writes the whole plan in one transaction: every row or none. */
const writePlan = async (plan, actorId) => {
  const operations = plan.map((row) =>
    row.action === Action.CREATED
      ? {
          insertOne: {
            document: { _id: row._id, ...toFields(row), createdBy: actorId },
          },
        }
      : {
          updateOne: {
            filter: { _id: row._id },
            update: { $set: { ...toFields(row), updatedBy: actorId } },
          },
        },
  );

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(() =>
      Course.bulkWrite(operations, { session, ordered: true }),
    );
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(
        "The course catalogue changed while importing. Nothing was imported; upload the file again.",
        409,
        "IMPORT_CONFLICT",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

/**
 * @param {string} csvText - The raw CSV file contents.
 * @param {Object} options
 * @param {import("mongoose").Types.ObjectId|string} options.actorId - The administrator (createdBy / updatedBy).
 * @param {boolean} [options.dryRun=false] - Validate and report the plan without writing.
 * @returns {Promise<Object>} `{ dryRun, totalRows, created, updated, courses }`
 * @throws {AppError} 400 invalid/empty file or CSV_VALIDATION_FAILED (row-level errors), 409 on a write conflict.
 */
const importCoursesFromCsv = async (csvText, { actorId, dryRun = false }) => {
  if (typeof csvText !== "string" || csvText.trim() === "") {
    throw new AppError(
      "Send the CSV file as the request body with Content-Type: text/csv.",
      400,
      "EMPTY_CSV",
    );
  }

  const plan = await buildPlan(csvText);
  if (!dryRun) await writePlan(plan, actorId);

  return {
    dryRun,
    totalRows: plan.length,
    created: plan.filter((row) => row.action === Action.CREATED).length,
    updated: plan.filter((row) => row.action === Action.UPDATED).length,
    courses: plan.map((row) => ({
      row: row.row,
      courseId: String(row._id),
      courseCode: row.code,
      majors: row.majors,
      recommendedSemester: row.recommendedSemester,
      action: row.action,
    })),
  };
};

module.exports = { importCoursesFromCsv, MAX_ROWS };
