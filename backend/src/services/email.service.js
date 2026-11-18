/**
 * @file email.service.js
 * @description Sends email over SMTP and records it in the append-only EmailLog.
 */

const nodemailer = require("nodemailer");
const env = require("../config/env");
const { EmailLog } = require("../models");

const transporter = nodemailer.createTransport({
  host: env.smtpHost,
  port: env.smtpPort,
  auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
});

/**
 * Sends one email to one user and logs the outcome (SENT or FAILED).
 * Never throws on delivery failure, so callers can't leak account existence via errors.
 *
 * @param {{ user: { _id: any, email: string }, subject: string, text: string, template: string }} mail
 * @returns {Promise<void>}
 */
const sendMail = async ({
  user,
  subject,
  text,
  html,
  template,
  relatedEntityType,
  relatedEntityId,
  sentBy,
}) => {
  let status = "SENT";
  try {
    await transporter.sendMail({ from: env.smtpFrom, to: user.email, subject, text, html });
  } catch (err) {
    status = "FAILED";
    console.error(`[email] ${template} to user ${user._id} failed: ${err.message}`);
  }
  await EmailLog.create({
    recipients: [user._id],
    toSnapshot: [user.email],
    subject,
    template,
    ...(relatedEntityType ? { relatedEntityType } : {}),
    ...(relatedEntityId ? { relatedEntityId } : {}),
    ...(sentBy ? { sentBy } : {}),
    sentAt: new Date(),
    status,
  });
  return { status };
};

module.exports = { sendMail };
