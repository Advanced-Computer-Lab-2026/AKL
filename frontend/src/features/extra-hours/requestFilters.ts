/** The extra-hours list's filters (#86); [] means any. */
export interface ExtraHoursRequestFilters {
  requestedBy: string[];
  decision: string[];
  settlementOption: string[];
  settlementStatus: string[];
}

export const NO_REQUEST_FILTERS: ExtraHoursRequestFilters = {
  requestedBy: [],
  decision: [],
  settlementOption: [],
  settlementStatus: [],
};
