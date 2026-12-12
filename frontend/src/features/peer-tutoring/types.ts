export interface PeerCourse {
  id: string;
  code: string;
  name: string;
}

export interface PeerStudent {
  id: string;
  fullName: string;
  major: string | null;
  semester: number | null;
}

export interface TeachableCourse extends PeerCourse {
  /** The student's final grade, e.g. "A+". */
  grade: string | null;
  /** Their offer for this course, if they already tutor it or asked to. */
  offerId: string | null;
  /** That offer's status; a REJECTED course can be applied for again. */
  offerStatus: OfferStatus | null;
}

export interface SeekableCourse extends PeerCourse {
  semester: number;
}

export interface CourseWithTutors extends PeerCourse {
  tutors: number;
}

export interface CourseOptions {
  teachable: TeachableCourse[];
  seekable: SeekableCourse[];
  withTutors: CourseWithTutors[];
}

/** PENDING waits for a coordinator; ACTIVE and PAUSED are approved; REJECTED was turned down. */
export type OfferStatus = "PENDING" | "ACTIVE" | "PAUSED" | "REJECTED";

/** What the student told the coordinator, and the answer. Only sent to the tutor. */
export interface TutorApplication {
  qualifications: string;
  experience: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string;
}

export interface TutorOffer {
  id: string;
  course: PeerCourse;
  tutor: PeerStudent;
  isMine: boolean;
  description: string;
  showGrade: boolean;
  grade: string | null;
  status: OfferStatus;
  rating: { average: number | null; count: number; score: number };
  sessionsHeld: number;
  upcomingSessions: number;
  /** True for an offer that never had a session (only those can be removed). */
  canRemove: boolean;
  /** Place among the course's active tutors; null while paused. */
  courseRank: { rank: number; of: number } | null;
  createdAt: string;
  /** Only on the student's own offers. */
  application: TutorApplication | null;
}

export interface TutorReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface TutorDetail extends TutorOffer {
  ratingBreakdown: { stars: number; count: number }[];
  /** Its upcoming sessions, soonest first. */
  sessions: PeerSession[];
  reviews: TutorReview[];
}

export type SessionMode = "IN_PERSON" | "ONLINE";
export type SessionStatus = "SCHEDULED" | "CANCELLED";
export type SessionPhase = "UPCOMING" | "LIVE" | "ENDED" | "CANCELLED";

export interface PeerSession {
  id: string;
  offerId: string;
  title: string;
  description: string;
  course: PeerCourse;
  tutor: PeerStudent;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  mode: SessionMode;
  /** Hidden (null) for an online session the student hasn't joined. */
  location: string | null;
  capacity: number;
  attendeeCount: number;
  seatsLeft: number;
  status: SessionStatus;
  phase: SessionPhase;
  isMine: boolean;
  isJoined: boolean;
  cancelReason: string | null;
}

export interface ReviewSummary {
  count: number;
  average: number | null;
}

export interface MyReview {
  rating: number;
  comment: string;
}

export interface MySession extends PeerSession {
  role: "HOST" | "ATTENDEE";
}

export interface MyPastSession extends MySession {
  myReview: MyReview | null;
  canReview: boolean;
  reviewSummary: ReviewSummary | null;
}

export interface MySessions {
  upcoming: MySession[];
  past: MyPastSession[];
}

export interface SessionAttendee extends PeerStudent {
  email: string;
  joinedAt: string;
}

export interface SessionDetail extends PeerSession {
  tutorEmail: string | null;
  attendees: SessionAttendee[] | null;
  reviewSummary: ReviewSummary;
  myReview: MyReview | null;
  canReview: boolean;
}

export interface PeerProfile {
  seekingCourses: PeerCourse[];
  isPartnerVisible: boolean;
  bio: string;
}

export interface PartnerMatch {
  student: PeerStudent;
  bio: string;
  canHelpYou: PeerCourse[];
  youCanHelp: PeerCourse[];
  isMutual: boolean;
  openRequest: { id: string; status: PartnershipStatus } | null;
}

export type PartnershipStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "ENDED";

export interface Partnership {
  id: string;
  status: PartnershipStatus;
  direction: "INCOMING" | "OUTGOING";
  partner: PeerStudent & { email: string | null };
  youExplain: PeerCourse;
  theyExplain: PeerCourse;
  message: string;
  createdAt: string;
  respondedAt: string | null;
  endedAt: string | null;
}

export interface PartnersOverview {
  isPartnerVisible: boolean;
  strengths: PeerCourse[];
  seeking: PeerCourse[];
  matches: PartnerMatch[];
  incoming: Partnership[];
  outgoing: Partnership[];
  active: Partnership[];
  history: Partnership[];
}

export interface ListQuery {
  course: string;
  q: string;
  page: number;
  limit: number;
}

export interface OfferInput {
  description: string;
  showGrade: boolean;
}

/** POST /offers: an application to tutor a course. */
export interface OfferApplicationInput extends OfferInput {
  courseId: string;
  qualifications: string;
  experience: string;
}

/** The coordinator's view of a request to tutor a course. */
export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ApplicationFilter = ApplicationStatus | "ALL";

export interface TutorApplicationRow {
  id: string;
  status: ApplicationStatus;
  /** Approved, then paused by the tutor. */
  isPaused: boolean;
  student: {
    id: string;
    fullName: string;
    email: string;
    studentId: string | null;
    major: string | null;
    semester: number | null;
    gpa: number | null;
    isActive: boolean;
  };
  course: PeerCourse;
  /** Their final grade in the course (the coordinator always sees it). */
  grade: string | null;
  qualifications: string;
  experience: string;
  /** What students will read on the tutor card. */
  description: string;
  submittedAt: string;
  review: { by: string | null; at: string; note: string } | null;
  rating: { average: number | null; count: number };
}

export interface ApplicationDecision {
  decision: Exclude<ApplicationStatus, "PENDING">;
  note: string;
}

export interface SessionInput {
  title: string;
  description: string;
  mode: SessionMode;
  /** The room; left out for online sessions, which use the chat's video call. */
  location?: string;
  capacity: number;
}

export interface NewSessionInput extends SessionInput {
  offerId: string;
  startsAt: string;
  durationMinutes: number;
}
