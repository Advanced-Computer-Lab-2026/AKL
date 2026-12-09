export {
  ASSISTANT_PROCESSING_ERROR_MESSAGE,
  ASSISTANT_PROCESSING_ERROR_REPLY,
  ASSISTANT_TIMEOUT_MESSAGE,
  ASSISTANT_TIMEOUT_MS,
  ASSISTANT_TIMEOUT_REPLY,
  ASSISTANT_UNAVAILABLE_MESSAGE,
  ASSISTANT_UNAVAILABLE_REPLY,
  buildEntriesFromMessages,
  confirmAssistantToolCall,
  fetchAssistantSession,
  getOrCreateAssistantSessionId,
  resetAssistantSessionId,
  restoreAssistantChatBackup,
  revertAssistantSnapshot,
  sendAssistantMessage,
  sendAssistantTurn,
  type AssistantSessionMessage,
  type AssistantSessionResponse,
  type AssistantTurnResult,
} from "./api";
export { AssistantDock } from "./components/AssistantDock";
export {
  extractAssistantRouteContext,
  type AssistantRouteContext,
} from "./context";
export {
  ASSISTANT_DATA_CHANGED_EVENT,
  dispatchAssistantDataChanged,
  type AssistantDataChangedDetail,
} from "./events";
export {
  canRoleUseAssistantTool,
  CHANGE_THEME_TOOL,
  NAVIGATE_TO_PAGE_TOOL,
  evaluateAssistantToolCall,
  getRegisteredAssistantTool,
  getRegisteredToolsForRole,
  registerAssistantTool,
  revertFrontendToolSnapshot,
  unregisterAssistantTool,
  type AssistantToolCallDescriptor,
  type AssistantToolConfirmation,
  type AssistantToolContext,
  type AssistantToolDefinition,
  type ToolExecutionOutcome,
} from "./tools";
export type {
  AssistantPage,
  AssistantReply,
  AssistantRevertInfo,
  ChatEntry,
  ReplyMood,
} from "./types";
