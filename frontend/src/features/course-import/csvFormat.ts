/** The columns the backend accepts (courseImport.service.js), for the help table. */
export const CSV_COLUMNS = [
  {
    name: "code",
    isRequired: true,
    description: "Course code, e.g. CSEN 301",
  },
  { name: "name", isRequired: true, description: "Course name" },
  { name: "lectureHours", isRequired: false, description: "A number of 0 or more; defaults to 0" },
  { name: "tutorialHours", isRequired: false, description: "A number of 0 or more; defaults to 0" },
  { name: "labHours", isRequired: false, description: "A number of 0 or more; defaults to 0" },
  {
    name: "courseType",
    isRequired: true,
    description: "CORE, ELECTIVE or HUMA",
  },
  {
    name: "faculty",
    isRequired: false,
    description: "MET (the default when left empty)",
  },
  { name: "majors", isRequired: true, description: "CS, DMET, or both" },
  {
    name: "recommendedSemester",
    isRequired: true,
    description: "A whole number from 1 to 10",
  },
  {
    name: "offeringSeasons",
    isRequired: true,
    description: "WINTER, SPRING and/or SUMMER",
  },
  {
    name: "prerequisites",
    isRequired: false,
    description: "Course codes, from the file or the catalogue",
  },
] as const;

/** Must match the backend's limits. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 1000;

const TEMPLATE_CSV = [
  CSV_COLUMNS.map((column) => column.name).join(","),
  "CSEN 202,Introduction to Computer Programming,2,2,2,CORE,MET,CS;DMET,2,SPRING,CSEN 102",
  "CSEN 301,Data Structures and Algorithms,2,2,2,CORE,MET,CS;DMET,3,WINTER,CSEN 102;CSEN 202",
].join("\n");

/** Downloads an example file with every column and two rows. */
export function downloadTemplate() {
  const url = URL.createObjectURL(
    new Blob([TEMPLATE_CSV], { type: "text/csv" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "course-import-template.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
