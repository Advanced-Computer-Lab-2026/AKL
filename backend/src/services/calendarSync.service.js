/**
 * @file calendarSync.service.js
 * @description OAuth 2.0 third-party calendar connection and processed schedule synchronization
 * for Normal and Advising students (SchemaPlan.md section 8, Req 116).
 * Never requests or stores a calendar password.
 */

const jwt = require("jsonwebtoken");
const env = require("../config/env");
const {
  CalendarConnection,
  Schedule,
  SlotGroup,
  Course,
  CourseOffering,
  Instructor,
  ActivityLog,
} = require("../models");
const {
  CalendarProvider,
  ScheduleType,
  NormalWorkflowStatus,
  AdvisingWorkflowStatus,
  Day,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");

const SLOT_FIELDS = [
  "lectureSlot",
  "tutorialSlot",
  "labSlot",
  "lectureSlot2",
  "tutorialSlot2",
  "labSlot2",
];

const HIDDEN_FROM_STUDENT = new Set([
  AdvisingWorkflowStatus.NOT_STARTED,
  AdvisingWorkflowStatus.DRAFT,
  AdvisingWorkflowStatus.REOPENED,
]);

const PROCESSED_NORMAL_STATUSES = new Set([
  NormalWorkflowStatus.SCHEDULE_ASSIGNED,
  NormalWorkflowStatus.SWAP_COMPLETED,
  NormalWorkflowStatus.SWAP_WITHDRAWN,
  NormalWorkflowStatus.SWAP_EXPIRED,
]);

/** Maps Day enum values to UTC/local weekday index (0 = Sunday .. 6 = Saturday) and RFC 5545 BYDAY code. */
const DAY_META = Object.freeze({
  [Day.SUNDAY]: { jsDay: 0, byDay: "SU", outlookDay: "sunday" },
  [Day.MONDAY]: { jsDay: 1, byDay: "MO", outlookDay: "monday" },
  [Day.TUESDAY]: { jsDay: 2, byDay: "TU", outlookDay: "tuesday" },
  [Day.WEDNESDAY]: { jsDay: 3, byDay: "WE", outlookDay: "wednesday" },
  [Day.THURSDAY]: { jsDay: 4, byDay: "TH", outlookDay: "thursday" },
  [Day.FRIDAY]: { jsDay: 5, byDay: "FR", outlookDay: "friday" },
  [Day.SATURDAY]: { jsDay: 6, byDay: "SA", outlookDay: "saturday" },
});

const OAUTH_SCOPES = Object.freeze({
  [CalendarProvider.GOOGLE]: [
    "openid",
    "email",
    "profile",
    "https://www.googleapis.com/auth/calendar.events",
  ],
  [CalendarProvider.MICROSOFT]: [
    "offline_access",
    "User.Read",
    "Calendars.ReadWrite",
  ],
});

/**
 * Checks whether a student's schedule is finalized/processed and eligible for calendar synchronization.
 *
 * @param {{ scheduleType: string, workflowStatus: string } | null} schedule
 * @returns {boolean}
 */
const isScheduleProcessed = (schedule) => {
  if (!schedule) return false;
  if (schedule.scheduleType === ScheduleType.STANDARD) {
    return PROCESSED_NORMAL_STATUSES.has(schedule.workflowStatus);
  }
  if (schedule.scheduleType === ScheduleType.ADVISING) {
    return schedule.workflowStatus === AdvisingWorkflowStatus.PROCESSED;
  }
  return false;
};

/**
 * Formats a Date into YYYY-MM-DD in the given IANA timezone.
 *
 * @param {Date|string} dateInput
 * @param {string} timeZone
 * @returns {string}
 */
const formatDateInTimeZone = (dateInput, timeZone) => {
  const date = new Date(dateInput);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
};

/**
 * Computes the first occurrence date (YYYY-MM-DD) on or after `teachingStart` matching `slotDay`.
 *
 * @param {Date|string} teachingStart
 * @param {string} slotDay - Day enum value (e.g. "SUNDAY").
 * @param {string} timeZone
 * @returns {string} YYYY-MM-DD
 */
const firstOccurrenceDate = (teachingStart, slotDay, timeZone) => {
  const startYmd = formatDateInTimeZone(teachingStart, timeZone);
  const [year, month, day] = startYmd.split("-").map(Number);
  const baseUtc = new Date(Date.UTC(year, month - 1, day));
  const targetDay = DAY_META[slotDay]?.jsDay ?? 0;
  const currentDay = baseUtc.getUTCDay();
  const deltaDays = (targetDay - currentDay + 7) % 7;
  baseUtc.setUTCDate(baseUtc.getUTCDate() + deltaDays);
  return baseUtc.toISOString().slice(0, 10);
};

/**
 * Formats `teachingEnd` as an RFC 5545 UTC UNTIL timestamp (YYYYMMDDT235959Z).
 *
 * @param {Date|string} teachingEnd
 * @param {string} timeZone
 * @returns {string}
 */
const formatUntilUtc = (teachingEnd, timeZone) => {
  const endYmd = formatDateInTimeZone(teachingEnd, timeZone).replaceAll("-", "");
  return `${endYmd}T235959Z`;
};

/**
 * Resolves the default redirect URI for a provider.
 *
 * @param {string} provider
 * @param {string} [overrideRedirectUri]
 * @returns {string}
 */
const resolveRedirectUri = (provider, overrideRedirectUri) => {
  if (overrideRedirectUri) return overrideRedirectUri;
  if (provider === CalendarProvider.MICROSOFT && env.microsoftCalendarRedirectUri) {
    return env.microsoftCalendarRedirectUri;
  }
  if (provider === CalendarProvider.GOOGLE && env.googleCalendarRedirectUri) {
    return env.googleCalendarRedirectUri;
  }
  return `${env.clientOrigin.replace(/\/$/, "")}/schedule`;
};

/**
 * Returns the student's current third-party calendar connection status without exposing OAuth tokens.
 *
 * @param {{ _id: any }} student
 * @returns {Promise<Object>}
 */
const getConnectionStatus = async (student) => {
  const connections = await CalendarConnection.find({ student: student._id })
    .sort({ updatedAt: -1 })
    .lean();

  const active = connections[0] ?? null;
  return {
    connected: Boolean(active),
    provider: active?.provider ?? null,
    connectedEmail: active?.connectedEmail ?? null,
    calendarId: active?.calendarId ?? null,
    lastSyncedAt: active?.lastSyncedAt ?? null,
    lastSyncedTermId: active?.lastSyncedTerm ? String(active.lastSyncedTerm) : null,
    syncedEventsCount: active?.syncedEvents?.length ?? 0,
    connections: connections.map((conn) => ({
      provider: conn.provider,
      connectedEmail: conn.connectedEmail ?? null,
      lastSyncedAt: conn.lastSyncedAt ?? null,
      lastSyncedTermId: conn.lastSyncedTerm ? String(conn.lastSyncedTerm) : null,
      syncedEventsCount: conn.syncedEvents?.length ?? 0,
    })),
    supportedProviders: Object.values(CalendarProvider),
    universityTimezone: env.universityTimezone,
  };
};

/**
 * Generates an OAuth 2.0 authorization URL for the chosen provider.
 * Never requests or accepts a user's calendar password.
 *
 * @param {{ _id: any, email: string }} student
 * @param {{ provider?: string, redirectUri?: string }} options
 * @returns {Promise<{ provider: string, authorizationUrl: string, state: string, mode: string }>}
 */
const getAuthorizationUrl = async (student, { provider = CalendarProvider.GOOGLE, redirectUri } = {}) => {
  const resolvedUri = resolveRedirectUri(provider, redirectUri);
  const state = jwt.sign(
    {
      sub: String(student._id),
      provider,
      redirectUri: resolvedUri,
      purpose: "CALENDAR_OAUTH",
    },
    env.jwtSecret,
    { expiresIn: "15m" },
  );

  if (provider === CalendarProvider.GOOGLE && env.googleCalendarClientId) {
    const params = new URLSearchParams({
      client_id: env.googleCalendarClientId,
      redirect_uri: resolvedUri,
      response_type: "code",
      scope: OAUTH_SCOPES[CalendarProvider.GOOGLE].join(" "),
      access_type: "offline",
      prompt: "select_account consent",
      include_granted_scopes: "true",
      state,
    });
    return {
      provider,
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      state,
      mode: "live",
    };
  }

  if (provider === CalendarProvider.MICROSOFT && env.microsoftCalendarClientId) {
    const params = new URLSearchParams({
      client_id: env.microsoftCalendarClientId,
      redirect_uri: resolvedUri,
      response_type: "code",
      response_mode: "query",
      scope: OAUTH_SCOPES[CalendarProvider.MICROSOFT].join(" "),
      prompt: "select_account",
      state,
    });
    return {
      provider,
      authorizationUrl: `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`,
      state,
      mode: "live",
    };
  }

  // Sandbox OAuth redirect when live provider credentials are not configured in .env.
  const separator = resolvedUri.includes("?") ? "&" : "?";
  const sandboxCode = `sandbox_oauth_${provider.toLowerCase()}_code`;
  return {
    provider,
    authorizationUrl: `${resolvedUri}${separator}code=${encodeURIComponent(sandboxCode)}&state=${encodeURIComponent(state)}`,
    state,
    mode: "sandbox",
  };
};

/**
 * Exchanges an OAuth 2.0 authorization code for tokens against Google or Microsoft,
 * or completes a sandbox token exchange when no external client credentials are configured.
 *
 * @param {{ provider: string, code: string, redirectUri: string, studentEmail: string }} params
 * @returns {Promise<{ accessToken: string, refreshToken: string | null, tokenExpiresAt: Date, scopes: string[], connectedEmail: string }>}
 */
const exchangeCodeForTokens = async ({ provider, code, redirectUri, studentEmail }) => {
  const isSandboxCode = code.startsWith("sandbox_oauth_");

  if (!isSandboxCode && provider === CalendarProvider.GOOGLE && env.googleCalendarClientId && env.googleCalendarClientSecret) {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.googleCalendarClientId,
        client_secret: env.googleCalendarClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      const errBody = await tokenRes.json().catch(() => ({}));
      const detail = errBody?.error_description || errBody?.error || "";
      throw new AppError(
        `Failed to exchange Google OAuth authorization code.${detail ? ` (${detail})` : ""}`,
        400,
        "OAUTH_TOKEN_EXCHANGE_FAILED",
      );
    }
    const tokenData = await tokenRes.json();
    let connectedEmail = null;

    if (tokenData.id_token) {
      const idPayload = jwt.decode(tokenData.id_token);
      if (idPayload && typeof idPayload === "object" && idPayload.email) {
        connectedEmail = String(idPayload.email).toLowerCase();
      }
    }

    if (!connectedEmail) {
      try {
        const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (userRes.ok) {
          const profile = await userRes.json();
          if (profile.email) connectedEmail = String(profile.email).toLowerCase();
        }
      } catch {
        // Fallback below if userinfo endpoint is unreachable
      }
    }

    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      tokenExpiresAt: new Date(Date.now() + Number(tokenData.expires_in || 3600) * 1000),
      scopes: tokenData.scope ? String(tokenData.scope).split(" ") : OAUTH_SCOPES[CalendarProvider.GOOGLE],
      connectedEmail: connectedEmail || studentEmail,
    };
  }

  if (!isSandboxCode && provider === CalendarProvider.MICROSOFT && env.microsoftCalendarClientId && env.microsoftCalendarClientSecret) {
    const tokenRes = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.microsoftCalendarClientId,
        client_secret: env.microsoftCalendarClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        scope: OAUTH_SCOPES[CalendarProvider.MICROSOFT].join(" "),
      }),
    });
    if (!tokenRes.ok) {
      throw new AppError("Failed to exchange Microsoft OAuth authorization code.", 400, "OAUTH_TOKEN_EXCHANGE_FAILED");
    }
    const tokenData = await tokenRes.json();
    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      tokenExpiresAt: new Date(Date.now() + Number(tokenData.expires_in || 3600) * 1000),
      scopes: tokenData.scope ? String(tokenData.scope).split(" ") : OAUTH_SCOPES[CalendarProvider.MICROSOFT],
      connectedEmail: studentEmail,
    };
  }

  return {
    accessToken: `sandbox_access_${provider.toLowerCase()}_${Date.now()}`,
    refreshToken: `sandbox_refresh_${provider.toLowerCase()}_${Date.now()}`,
    tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
    scopes: OAUTH_SCOPES[provider] ?? [],
    connectedEmail: studentEmail || `student@${provider === CalendarProvider.GOOGLE ? "gmail.com" : "outlook.com"}`,
  };
};

/**
 * Verifies the signed OAuth state parameter, exchanges the authorization code for OAuth tokens,
 * and saves the CalendarConnection record for the authenticated student.
 *
 * @param {{ _id: any, email: string }} student
 * @param {{ code: string, state: string, redirectUri?: string }} payload
 * @returns {Promise<Object>}
 */
const handleOAuthCallback = async (student, { code, state, redirectUri }) => {
  let decoded;
  try {
    decoded = jwt.verify(state, env.jwtSecret);
  } catch {
    throw new AppError("Invalid or expired OAuth state token. Please try connecting again.", 400, "INVALID_OAUTH_STATE");
  }

  if (
    !decoded ||
    decoded.purpose !== "CALENDAR_OAUTH" ||
    String(decoded.sub) !== String(student._id) ||
    !Object.values(CalendarProvider).includes(decoded.provider)
  ) {
    throw new AppError("OAuth state does not match the signed-in student.", 403, "OAUTH_STATE_MISMATCH");
  }

  const provider = decoded.provider;
  const resolvedUri = redirectUri || decoded.redirectUri || resolveRedirectUri(provider);
  const tokens = await exchangeCodeForTokens({
    provider,
    code,
    redirectUri: resolvedUri,
    studentEmail: student.email,
  });

  await CalendarConnection.findOneAndUpdate(
    { student: student._id, provider },
    {
      $set: {
        connectedEmail: tokens.connectedEmail,
        calendarId: "primary",
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiresAt: tokens.tokenExpiresAt,
        scopes: tokens.scopes,
      },
    },
    { upsert: true, new: true },
  );

  return getConnectionStatus(student);
};

/**
 * Disconnects the student's third-party calendar connection and deletes stored OAuth tokens.
 *
 * @param {{ _id: any }} student
 * @param {{ provider?: string }} [options]
 * @returns {Promise<Object>}
 */
const disconnectCalendar = async (student, { provider } = {}) => {
  const filter = { student: student._id };
  if (provider) filter.provider = provider;
  await CalendarConnection.deleteMany(filter);
  return getConnectionStatus(student);
};

/**
 * Builds recurring calendar events for all slots in a student's processed schedule
 * across the current term's teaching period (`teachingStart` to `teachingEnd`) in `env.universityTimezone`.
 * Each event includes course code, course name, slot type, time, room, and instructor(s) when available.
 *
 * @param {Object} schedule - Schedule document or lean object.
 * @param {Object} term - AcademicTerm document or lean object.
 * @returns {Promise<Object[]>}
 */
const buildRecurringEventsForSchedule = async (schedule, term) => {
  const entries = schedule.entries ?? [];
  if (entries.length === 0) return [];

  const slotIds = entries.flatMap((entry) =>
    SLOT_FIELDS.map((field) => entry[field]).filter(Boolean).map(String),
  );
  const courseIds = entries.map((entry) => entry.course).filter(Boolean);
  const offeringIds = entries.map((entry) => entry.offering).filter(Boolean);

  const [slots, courses, offerings] = await Promise.all([
    SlotGroup.find({ _id: { $in: slotIds } }).lean(),
    Course.find({ _id: { $in: courseIds } }).select("code name").lean(),
    CourseOffering.find({
      $or: [
        ...(offeringIds.length > 0 ? [{ _id: { $in: offeringIds } }] : []),
        ...(courseIds.length > 0 ? [{ course: { $in: courseIds }, term: term._id }] : []),
      ],
    })
      .select("course instructors")
      .lean(),
  ]);

  const instructorIds = [
    ...new Set(
      offerings.flatMap((offering) => (offering.instructors ?? []).map(String)),
    ),
  ];
  const instructors =
    instructorIds.length > 0
      ? await Instructor.find({ _id: { $in: instructorIds }, isActive: { $ne: false } })
          .select("fullName email")
          .lean()
      : [];

  const slotById = new Map(slots.map((s) => [String(s._id), s]));
  const courseById = new Map(courses.map((c) => [String(c._id), c]));
  const instructorById = new Map(instructors.map((i) => [String(i._id), i]));

  const offeringById = new Map(offerings.map((o) => [String(o._id), o]));
  const offeringByCourseId = new Map(offerings.map((o) => [String(o.course), o]));

  const timeZone = env.universityTimezone;
  const untilUtc = formatUntilUtc(term.teachingEnd, timeZone);
  const teachingStartYmd = formatDateInTimeZone(term.teachingStart, timeZone);
  const teachingEndYmd = formatDateInTimeZone(term.teachingEnd, timeZone);

  const events = [];

  for (const entry of entries) {
    const course = courseById.get(String(entry.course));
    if (!course) continue;

    const offering =
      (entry.offering && offeringById.get(String(entry.offering))) ||
      offeringByCourseId.get(String(entry.course)) ||
      null;

    const instructorNames = (offering?.instructors ?? [])
      .map((id) => instructorById.get(String(id))?.fullName)
      .filter(Boolean);

    for (const field of SLOT_FIELDS) {
      const slotId = entry[field];
      if (!slotId) continue;
      const slot = slotById.get(String(slotId));
      if (!slot) continue;

      const firstDate = firstOccurrenceDate(term.teachingStart, slot.day, timeZone);
      const dayMeta = DAY_META[slot.day] ?? DAY_META[Day.SUNDAY];
      const rrule = `RRULE:FREQ=WEEKLY;BYDAY=${dayMeta.byDay};UNTIL=${untilUtc}`;

      const descriptionLines = [
        `Course: ${course.code} — ${course.name}`,
        `Slot Type: ${slot.type} (Group ${slot.groupNumber})`,
        `Time: ${slot.day} ${slot.startTime}–${slot.endTime} (${timeZone})`,
        `Room: ${slot.room}`,
      ];
      if (instructorNames.length > 0) {
        descriptionLines.push(`Instructor: ${instructorNames.join(", ")}`);
      }

      events.push({
        slotGroupId: String(slot._id),
        summary: `${course.code} — ${course.name} (${slot.type})`,
        location: slot.room,
        description: descriptionLines.join("\n"),
        start: {
          dateTime: `${firstDate}T${slot.startTime}:00`,
          timeZone,
        },
        end: {
          dateTime: `${firstDate}T${slot.endTime}:00`,
          timeZone,
        },
        recurrence: [rrule],
        teachingPeriod: {
          teachingStart: teachingStartYmd,
          teachingEnd: teachingEndYmd,
          timeZone,
        },
        courseCode: course.code,
        courseName: course.name,
        slotType: slot.type,
        groupNumber: slot.groupNumber,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
        instructors: instructorNames,
      });
    }
  }

  return events;
};

/**
 * Refreshes an expired Google OAuth access token using the stored refresh token.
 *
 * @param {Object} connection - CalendarConnection document including `refreshToken`.
 * @returns {Promise<string | null>}
 */
const refreshGoogleAccessToken = async (connection) => {
  if (
    !connection.refreshToken ||
    !env.googleCalendarClientId ||
    !env.googleCalendarClientSecret
  ) {
    return null;
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.googleCalendarClientId,
      client_secret: env.googleCalendarClientSecret,
      refresh_token: connection.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!tokenRes.ok) return null;
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) return null;

  connection.accessToken = tokenData.access_token;
  connection.tokenExpiresAt = new Date(
    Date.now() + Number(tokenData.expires_in || 3600) * 1000,
  );
  await CalendarConnection.updateOne(
    { _id: connection._id },
    {
      $set: {
        accessToken: connection.accessToken,
        tokenExpiresAt: connection.tokenExpiresAt,
      },
    },
  );
  return connection.accessToken;
};

/**
 * Extracts a readable error message from a failed Google Calendar API response.
 *
 * @param {Response} res
 * @returns {Promise<string>}
 */
const readGoogleApiError = async (res) => {
  try {
    const body = await res.json();
    const message = body?.error?.message || body?.error_description || body?.error;
    if (message) return `HTTP ${res.status}: ${message}`;
  } catch {
    // Fallback to HTTP status
  }
  return `HTTP ${res.status} ${res.statusText || ""}`.trim();
};

/**
 * Pushes recurring events to the external calendar provider (or generates deterministic sandbox IDs
 * when using sandbox tokens), replacing any previously synced events for idempotency.
 *
 * @param {Object} connection - CalendarConnection document including `accessToken`.
 * @param {Object[]} events - Prepared recurring events from `buildRecurringEventsForSchedule`.
 * @param {Object} term - Current AcademicTerm.
 * @returns {Promise<Array<{ slotGroup: string, externalEventId: string }>>}
 */
const pushEventsToProvider = async (connection, events, term) => {
  const isSandboxToken = String(connection.accessToken || "").startsWith("sandbox_access_");

  if (!isSandboxToken && connection.provider === CalendarProvider.GOOGLE) {
    if (
      Array.isArray(connection.scopes) &&
      connection.scopes.length > 0 &&
      !connection.scopes.some((s) => s.includes("calendar"))
    ) {
      throw new AppError(
        "Google Calendar permission was not granted. Disconnect and verify again while allowing calendar access.",
        403,
        "CALENDAR_PERMISSION_MISSING",
      );
    }

    if (
      connection.tokenExpiresAt &&
      new Date(connection.tokenExpiresAt).getTime() <= Date.now() + 60_000
    ) {
      await refreshGoogleAccessToken(connection);
    }

    const calendarId = encodeURIComponent(connection.calendarId || "primary");

    // Best-effort cleanup of previously synced events so re-syncing does not duplicate calendar items
    for (const prev of connection.syncedEvents ?? []) {
      try {
        await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(prev.externalEventId)}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${connection.accessToken}` },
          },
        );
      } catch {
        // Ignore already-deleted events on the remote calendar
      }
    }

    const createGoogleEvent = (event) =>
      fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: event.summary,
          location: event.location,
          description: event.description,
          start: event.start,
          end: event.end,
          recurrence: event.recurrence,
        }),
      });

    const synced = [];
    for (const event of events) {
      let res = await createGoogleEvent(event);
      if (res.status === 401) {
        const refreshed = await refreshGoogleAccessToken(connection);
        if (refreshed) {
          res = await createGoogleEvent(event);
        }
      }
      if (!res.ok) {
        const googleDetail = await readGoogleApiError(res);
        console.error("Google Calendar event creation failed:", googleDetail, {
          summary: event.summary,
          start: event.start,
          end: event.end,
          recurrence: event.recurrence,
        });
        throw new AppError(
          `Failed to create recurring event in Google Calendar (${googleDetail}).`,
          502,
          "CALENDAR_PROVIDER_ERROR",
          { providerStatus: res.status, googleError: googleDetail },
        );
      }
      const created = await res.json();
      synced.push({
        slotGroup: event.slotGroupId,
        externalEventId: created.id || `gcal_${term._id}_${event.slotGroupId}`,
      });
    }
    return synced;
  }

  if (!isSandboxToken && connection.provider === CalendarProvider.MICROSOFT) {
    for (const prev of connection.syncedEvents ?? []) {
      try {
        await fetch(
          `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(prev.externalEventId)}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${connection.accessToken}` },
          },
        );
      } catch {
        // Ignore already-deleted events
      }
    }

    const synced = [];
    for (const event of events) {
      const dayMeta = DAY_META[event.day] ?? DAY_META[Day.SUNDAY];
      const res = await fetch("https://graph.microsoft.com/v1.0/me/events", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${connection.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject: event.summary,
          body: { contentType: "text", content: event.description },
          location: { displayName: event.location },
          start: event.start,
          end: event.end,
          recurrence: {
            pattern: {
              type: "weekly",
              interval: 1,
              daysOfWeek: [dayMeta.outlookDay],
            },
            range: {
              type: "endDate",
              startDate: event.start.dateTime.slice(0, 10),
              endDate: event.teachingPeriod.teachingEnd,
              recurrenceTimeZone: event.start.timeZone,
            },
          },
        }),
      });
      if (!res.ok) {
        throw new AppError("Failed to create recurring event in Microsoft Outlook Calendar.", 502, "CALENDAR_PROVIDER_ERROR");
      }
      const created = await res.json();
      synced.push({
        slotGroup: event.slotGroupId,
        externalEventId: created.id || `mscal_${term._id}_${event.slotGroupId}`,
      });
    }
    return synced;
  }

  return events.map((event) => ({
    slotGroup: event.slotGroupId,
    externalEventId: `cal_${connection.provider.toLowerCase()}_${term._id}_${event.slotGroupId}`,
  }));
};

/**
 * Synchronizes the authenticated student's processed schedule for the current term
 * to their connected third-party calendar.
 *
 * @param {{ _id: any, fullName: string, email: string, role: string }} student
 * @param {{ provider?: string }} [options]
 * @returns {Promise<Object>}
 */
const syncMyProcessedSchedule = async (student, { provider } = {}) => {
  const connectionQuery = { student: student._id };
  if (provider) connectionQuery.provider = provider;

  const connection = await CalendarConnection.findOne(connectionQuery)
    .select("+accessToken +refreshToken")
    .sort({ updatedAt: -1 });

  if (!connection) {
    throw new AppError(
      "Connect your calendar account using OAuth before synchronizing your schedule.",
      409,
      "CALENDAR_NOT_CONNECTED",
    );
  }

  const term = await getCurrentTerm();
  const schedule = await Schedule.findOne({ student: student._id, term: term._id });
  if (!schedule || HIDDEN_FROM_STUDENT.has(schedule.workflowStatus)) {
    throw new AppError("No schedule is available for this student yet.", 404, "SCHEDULE_NOT_FOUND");
  }

  if (!isScheduleProcessed(schedule)) {
    throw new AppError(
      "Only a processed schedule can be synchronized to your calendar.",
      409,
      "SCHEDULE_NOT_PROCESSED",
    );
  }

  const events = await buildRecurringEventsForSchedule(schedule, term);
  const syncedEvents = await pushEventsToProvider(connection, events, term);
  const now = new Date();

  await CalendarConnection.updateOne(
    { _id: connection._id },
    {
      $set: {
        lastSyncedTerm: term._id,
        lastSyncedAt: now,
        syncedEvents,
      },
    },
  );

  try {
    await ActivityLog.create({
      actor: student._id,
      actorSnapshot: {
        fullName: student.fullName,
        email: student.email,
        role: student.role,
      },
      action: "CALENDAR_SCHEDULE_SYNCED",
      entityType: "schedules",
      entityId: schedule._id,
      student: student._id,
      term: term._id,
      details: {
        provider: connection.provider,
        syncedEventsCount: syncedEvents.length,
        timeZone: env.universityTimezone,
      },
    });
  } catch {
    // Non-fatal audit logging
  }

  return {
    provider: connection.provider,
    connectedEmail: connection.connectedEmail ?? null,
    syncedEventsCount: syncedEvents.length,
    timeZone: env.universityTimezone,
    teachingStart: formatDateInTimeZone(term.teachingStart, env.universityTimezone),
    teachingEnd: formatDateInTimeZone(term.teachingEnd, env.universityTimezone),
    lastSyncedAt: now,
    events,
  };
};

module.exports = {
  isScheduleProcessed,
  getConnectionStatus,
  getAuthorizationUrl,
  handleOAuthCallback,
  disconnectCalendar,
  buildRecurringEventsForSchedule,
  syncMyProcessedSchedule,
};
