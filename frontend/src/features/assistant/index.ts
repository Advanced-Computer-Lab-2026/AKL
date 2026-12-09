export {
  ASSISTANT_UNAVAILABLE_MESSAGE,
  ASSISTANT_UNAVAILABLE_REPLY,
  buildEntriesFromMessages,
  confirmAssistantToolCall,
  fetchAssistantSession,
  getOrCreateAssistantSessionId,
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
  canRoleUseAssistantTool,
  CHANGE_THEME_TOOL,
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
