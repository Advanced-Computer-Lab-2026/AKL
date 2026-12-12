import { apiRequest, apiRequestPage, type PageMeta } from "@/lib/api";

import type {
  ApplicationDecision,
  CourseOptions,
  ListQuery,
  MySessions,
  NewSessionInput,
  OfferApplicationInput,
  OfferInput,
  OfferStatus,
  PartnersOverview,
  Partnership,
  PeerProfile,
  PeerSession,
  SessionDetail,
  SessionInput,
  TutorApplicationRow,
  TutorDetail,
  TutorOffer,
} from "./types";

const BASE = "/peer-tutoring";
const id = (value: string) => encodeURIComponent(value);

function listParams({ course, q, page, limit }: ListQuery) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (course) params.set("course", course);
  if (q.trim()) params.set("q", q.trim());
  return params.toString();
}

export const fetchCourseOptions = (token: string) =>
  apiRequest<CourseOptions>(`${BASE}/courses`, { token });

export const fetchProfile = (token: string) =>
  apiRequest<PeerProfile>(`${BASE}/profile`, { token });

export const saveProfile = (
  token: string,
  body: { seekingCourseIds: string[]; isPartnerVisible: boolean; bio: string },
) => apiRequest<PeerProfile>(`${BASE}/profile`, { method: "PUT", body, token });

export const fetchTutors = (token: string, query: ListQuery) =>
  apiRequestPage<TutorOffer>(`${BASE}/tutors?${listParams(query)}`, { token });

export const fetchTutor = (token: string, offerId: string) =>
  apiRequest<TutorDetail>(`${BASE}/tutors/${id(offerId)}`, { token });

export const fetchMyOffers = (token: string) =>
  apiRequest<TutorOffer[]>(`${BASE}/offers/mine`, { token });

export const createOffer = (token: string, body: OfferApplicationInput) =>
  apiRequest<TutorOffer>(`${BASE}/offers`, { method: "POST", body, token });

export const updateOffer = (
  token: string,
  offerId: string,
  body: Partial<OfferInput> & { status?: OfferStatus },
) => apiRequest<TutorOffer>(`${BASE}/offers/${id(offerId)}`, { method: "PATCH", body, token });

export const deleteOffer = (token: string, offerId: string) =>
  apiRequest<{ id: string }>(`${BASE}/offers/${id(offerId)}`, { method: "DELETE", token });

export const fetchOpenSessions = (token: string, query: ListQuery) =>
  apiRequestPage<PeerSession>(`${BASE}/sessions?${listParams(query)}`, { token });

export const fetchMySessions = (token: string) =>
  apiRequest<MySessions>(`${BASE}/sessions/mine`, { token });

export const fetchSession = (token: string, sessionId: string) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}`, { token });

export const createSession = (token: string, body: NewSessionInput) =>
  apiRequest<SessionDetail>(`${BASE}/sessions`, { method: "POST", body, token });

export const updateSession = (token: string, sessionId: string, body: Partial<SessionInput>) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}`, { method: "PATCH", body, token });

export const cancelSession = (token: string, sessionId: string, reason: string) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}/cancel`, {
    method: "POST",
    body: reason.trim() ? { reason: reason.trim() } : {},
    token,
  });

export const joinSession = (token: string, sessionId: string) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}/join`, { method: "POST", token });

export const leaveSession = (token: string, sessionId: string) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}/join`, { method: "DELETE", token });

export const reviewSession = (
  token: string,
  sessionId: string,
  body: { rating: number; comment: string },
) =>
  apiRequest<SessionDetail>(`${BASE}/sessions/${id(sessionId)}/review`, {
    method: "PUT",
    body,
    token,
  });

export const fetchPartners = (token: string) =>
  apiRequest<PartnersOverview>(`${BASE}/partners`, { token });

export const requestPartner = (
  token: string,
  body: { recipientId: string; offeredCourseId: string; wantedCourseId: string; message: string },
) => apiRequest<Partnership>(`${BASE}/partners/requests`, { method: "POST", body, token });

export const respondToPartner = (
  token: string,
  requestId: string,
  decision: "ACCEPTED" | "DECLINED",
) =>
  apiRequest<Partnership>(`${BASE}/partners/requests/${id(requestId)}/respond`, {
    method: "POST",
    body: { decision },
    token,
  });

export const cancelPartnerRequest = (token: string, requestId: string) =>
  apiRequest<Partnership>(`${BASE}/partners/requests/${id(requestId)}/cancel`, {
    method: "POST",
    token,
  });

export const endPartnership = (token: string, requestId: string) =>
  apiRequest<Partnership>(`${BASE}/partners/requests/${id(requestId)}/end`, {
    method: "POST",
    token,
  });

const APPLICATIONS = "/tutor-applications";

/** Coordinator: requests to tutor a course. `query` is a URLSearchParams string. */
export const fetchTutorApplications = (token: string, query: string) =>
  apiRequestPage<TutorApplicationRow, PageMeta & { counts: { pending: number } }>(`${APPLICATIONS}?${query}`, { token });

export const decideTutorApplication = (token: string, offerId: string, body: ApplicationDecision) =>
  apiRequest<TutorApplicationRow>(`${APPLICATIONS}/${id(offerId)}/decision`, { method: "POST", body, token });
