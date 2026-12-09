const messaging = require("../services/messaging.service");

const send = (fn, status = 200) => async (req, res) =>
  res.status(status).json({ success: true, data: await fn(req) });

module.exports = {
  conversations: send((req) => messaging.listConversations(req.user)),
  openAdvising: send((req) => messaging.openAdvisingChat(req.user, req.body)),
  openSession: send((req) => messaging.openSessionChat(req.user, req.body.sessionId)),
  messages: send((req) => messaging.listMessages(req.user, req.params.conversationId, req.query)),
  sendMessage: send(
    (req) => messaging.sendMessage(req.user, req.params.conversationId, req.body),
    201,
  ),
  read: send((req) => messaging.markRead(req.user, req.params.conversationId)),
  leave: send((req) => messaging.leaveChat(req.user, req.params.conversationId)),
  remove: send((req) => messaging.deleteChat(req.user, req.params.conversationId)),
};
