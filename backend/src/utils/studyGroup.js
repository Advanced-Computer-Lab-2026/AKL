/**
 * @file studyGroup.js
 * @description The study group a student is actually in, taken from their
 * current-term schedule rather than the `studentProfile.studyGroup` text, which
 * is set once at import and never changes when a coordinator assigns or swaps
 * a tutorial.
 */

/**
 * "Group 1 · Tutorial 3", "Group 2" or "Tutorial 3", the same label the schedule
 * pages show; null when the schedule carries no group.
 *
 * @param {{ groupNumber?: number|null, tutorial?: string|null }} [group]
 * @returns {string|null}
 */
const formatStudyGroup = ({ groupNumber, tutorial } = {}) => {
  const parts = [
    groupNumber !== undefined && groupNumber !== null ? `Group ${groupNumber}` : null,
    tutorial ? `Tutorial ${tutorial}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/**
 * The study group to show: the current schedule's group when it has one,
 * otherwise the stored value (a student with no group schedule yet).
 *
 * @param {{ groupNumber?: number|null, tutorial?: string|null }|null|undefined} scheduleGroup
 * @param {string} [storedStudyGroup] - `studentProfile.studyGroup`.
 * @returns {string|undefined}
 */
const resolveStudyGroup = (scheduleGroup, storedStudyGroup) =>
  formatStudyGroup(scheduleGroup ?? {}) ?? storedStudyGroup;

module.exports = { formatStudyGroup, resolveStudyGroup };
