/**
 * @file assistantPipeline.service.js
 * @description Entry point for the AI assistant (`No'ta`) generation pipeline.
 * Receives the authenticated user, the active AssistantSession, the new user
 * message, and the pruned context window (up to 5 user + 5 assistant = 10 messages).
 *
 * TODO: Implement the LLM / tool-calling AI pipeline here.
 */

const BRAIN_OFFLINE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

/**
 * Starts the AI assistant pipeline for an incoming user message.
 *
 * @param {Object} params
 * @param {Object} params.user - Authenticated user (`_id`, `role`, `fullName`, `studentProfile`).
 * @param {import("mongoose").Document} params.session - Current `AssistantSession` document.
 * @param {string} params.message - Newly submitted user message.
 * @param {Array<{ role: "user" | "assistant", content: string }>} params.contextWindow - Up to 10 rolling messages.
 * @returns {Promise<{
 *   implemented: boolean,
 *   reply: {
 *     content: string,
 *     mood: "ok" | "bad" | "plain",
 *     link?: { label: string, to: string },
 *     metadata?: Record<string, unknown>
 *   }
 * }>}
 */
const runAssistantPipeline = async ({
  user: _user,
  session: _session,
  message: _message,
  contextWindow: _contextWindow,
}) => {
  // Placeholder until the LLM / RAG workflow is connected.
  return {
    implemented: false,
    reply: {
      content: BRAIN_OFFLINE_MESSAGE,
      mood: "bad",
      metadata: { pipelineStatus: "NOT_IMPLEMENTED" },
    },
  };
};

module.exports = {
  BRAIN_OFFLINE_MESSAGE,
  runAssistantPipeline,
};
