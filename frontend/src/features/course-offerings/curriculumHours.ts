/**
 * Curriculum contact hours (Lecture, Tutorial, Lab) based on the GUC MET & DMET Curriculum specification.
 * Each 2 hours = 1 lecture/tutorial/lab session (e.g. 4 lecture hours = 2 lectures/week).
 */

export interface ComponentHours {
  lectureHours: number;
  tutorialHours: number;
  labHours: number;
  totalHours: number;
}

export const CURRICULUM_HOURS_MAP: Record<
  string,
  { lecture: number; tutorial: number; lab: number }
> = {
  // Semester 1
  "CSEN 102": { lecture: 2, tutorial: 2, lab: 2 },
  "MATH 103": { lecture: 4, tutorial: 4, lab: 0 },
  "CHEMp 102": { lecture: 0, tutorial: 0, lab: 2 },
  "CHEMt 102": { lecture: 2, tutorial: 2, lab: 0 },
  "CHEM 102": { lecture: 2, tutorial: 2, lab: 2 },
  "PHYS 101": { lecture: 3, tutorial: 2, lab: 0 },
  "EDPT 201": { lecture: 1, tutorial: 2, lab: 0 },
  "MATH 101": { lecture: 4, tutorial: 4, lab: 0 },
  "PHYS 101P": { lecture: 0, tutorial: 0, lab: 2 },
  "CHEM 101": { lecture: 2, tutorial: 2, lab: 2 },
  "CSEN 101": { lecture: 2, tutorial: 2, lab: 2 },
  "ENGD 101": { lecture: 1, tutorial: 2, lab: 0 },
  "HUMA 101": { lecture: 2, tutorial: 2, lab: 0 },

  // Semester 2
  "MATH 203": { lecture: 4, tutorial: 4, lab: 0 },
  "MATH 201": { lecture: 4, tutorial: 4, lab: 0 },
  "PHYS 202": { lecture: 3, tutorial: 2, lab: 0 },
  "PHYS 201": { lecture: 3, tutorial: 2, lab: 0 },
  "CSEN 202": { lecture: 2, tutorial: 2, lab: 2 },
  "CSEN 201": { lecture: 2, tutorial: 2, lab: 2 },
  "ENGD 301": { lecture: 1, tutorial: 2, lab: 0 },
  "ELCT 201": { lecture: 2, tutorial: 2, lab: 0 },
  "MECH 201": { lecture: 2, tutorial: 2, lab: 0 },
  "HUMA 201": { lecture: 2, tutorial: 2, lab: 0 },

  // Semester 3
  "MATH 301": { lecture: 4, tutorial: 4, lab: 0 },
  "PHYSp 301": { lecture: 0, tutorial: 0, lab: 2 },
  "PHYSt 301": { lecture: 3, tutorial: 2, lab: 0 },
  "PHYSP 301": { lecture: 0, tutorial: 0, lab: 2 },
  "PHYST 301": { lecture: 3, tutorial: 2, lab: 0 },
  "ELCT 301": { lecture: 2, tutorial: 2, lab: 2 },
  "CSEN 301": { lecture: 2, tutorial: 2, lab: 2 },

  // Semester 4
  "MATH 401": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 403": { lecture: 2, tutorial: 2, lab: 0 },
  "CSIS 402": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 401": { lecture: 2, tutorial: 0, lab: 2 },
  "CSEN 402": { lecture: 2, tutorial: 2, lab: 0 },
  "ELCT 401": { lecture: 2, tutorial: 2, lab: 2 },
  "COMM 401": { lecture: 2, tutorial: 2, lab: 2 },
  "DMET 401": { lecture: 2, tutorial: 2, lab: 2 },

  // Semester 5
  "MATH 501": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 501": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 501": { lecture: 2, tutorial: 2, lab: 2 },
  "CSEN 503": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 605": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 502": { lecture: 4, tutorial: 2, lab: 0 },
  "DMET 502": { lecture: 2, tutorial: 2, lab: 2 },

  // Semester 6
  "CSEN 601": { lecture: 2, tutorial: 2, lab: 2 },
  "CSEN 602": { lecture: 2, tutorial: 2, lab: 0 },
  "MNGT 601": { lecture: 2, tutorial: 0, lab: 0 },
  "MGMT 601": { lecture: 2, tutorial: 0, lab: 0 },
  "DMET 602": { lecture: 2, tutorial: 0, lab: 2 },
  "CSEN 603": { lecture: 2, tutorial: 0, lab: 2 },
  "CSEN 604": { lecture: 2, tutorial: 0, lab: 2 },
  "DMET 601": { lecture: 2, tutorial: 0, lab: 2 },
  "DMET 603": { lecture: 2, tutorial: 2, lab: 0 },

  // Semester 7
  "CSEN 701": { lecture: 3, tutorial: 2, lab: 0 },
  "CSEN 702": { lecture: 3, tutorial: 2, lab: 0 },
  "CSEN 703": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 704": { lecture: 0, tutorial: 0, lab: 4 },
  "DMET 701": { lecture: 2, tutorial: 2, lab: 2 },
  "DMET 702": { lecture: 3, tutorial: 2, lab: 2 },
  "DMET 703": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 704": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 706": { lecture: 0, tutorial: 0, lab: 4 },
  "HUMA 701": { lecture: 2, tutorial: 2, lab: 0 },

  // Semester 9 & 10
  "DMET 901": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 901": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 903": { lecture: 0, tutorial: 0, lab: 4 },
  "DMET 902": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 904": { lecture: 0, tutorial: 0, lab: 4 },
  "HUMA 1001": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 1001": { lecture: 2, tutorial: 2, lab: 0 },
  "CSEN 1002": { lecture: 0, tutorial: 0, lab: 4 },
  "CSEN 1003": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 1001": { lecture: 2, tutorial: 2, lab: 0 },
  "DMET 1002": { lecture: 0, tutorial: 0, lab: 4 },
  "DMET 1003": { lecture: 2, tutorial: 2, lab: 0 },
};

/**
 * Normalizes course code lookup (ignoring extra spaces and casing).
 */
export function getCourseHours(
  courseCode?: string,
  creditHours?: number,
  course?: { lectureHours?: number; tutorialHours?: number; labHours?: number },
): ComponentHours {
  if (
    course &&
    typeof course.lectureHours === "number" &&
    typeof course.tutorialHours === "number" &&
    typeof course.labHours === "number"
  ) {
    return {
      lectureHours: course.lectureHours,
      tutorialHours: course.tutorialHours,
      labHours: course.labHours,
      totalHours: course.lectureHours + course.tutorialHours + course.labHours,
    };
  }

  if (!courseCode) {
    const defaultCredits = creditHours ?? 4;
    return {
      lectureHours: 2,
      tutorialHours: 2,
      labHours: 0,
      totalHours: defaultCredits,
    };
  }

  const normalized = courseCode.trim().replace(/\s+/g, " ").toUpperCase();
  const directMatch = CURRICULUM_HOURS_MAP[normalized];
  if (directMatch) {
    return {
      lectureHours: directMatch.lecture,
      tutorialHours: directMatch.tutorial,
      labHours: directMatch.lab,
      totalHours: directMatch.lecture + directMatch.tutorial + directMatch.lab,
    };
  }

  // Also try case-insensitive key search
  for (const [key, val] of Object.entries(CURRICULUM_HOURS_MAP)) {
    if (key.toUpperCase().replace(/\s+/g, "") === normalized.replace(/\s+/g, "")) {
      return {
        lectureHours: val.lecture,
        tutorialHours: val.tutorial,
        labHours: val.lab,
        totalHours: val.lecture + val.tutorial + val.lab,
      };
    }
  }

  // Default fallback estimation based on credit hours
  const total = creditHours ?? 4;
  return {
    lectureHours: total >= 6 ? 2 : 2,
    tutorialHours: total >= 4 ? 2 : 0,
    labHours: total >= 6 ? 2 : 0,
    totalHours: total,
  };
}
