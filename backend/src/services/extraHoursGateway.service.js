const { randomUUID, createHmac, timingSafeEqual } = require("crypto");
const env = require("../config/env");
const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const service = require("./extraHours.service");
const stripe = async (path, body, key) => {
  if (!env.stripeSecretKey)
    R.fail(
      "Configure STRIPE_SECRET_KEY with a sandbox key to use hosted payment.",
      "GATEWAY_NOT_CONFIGURED",
      503,
    );
  let response;
  try {
    response = await fetch(`https://api.stripe.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${env.stripeSecretKey}`,
        "Stripe-Version": "2026-10-28.endive",
        ...(body
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: body ? new URLSearchParams(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    R.fail(
      "Gateway temporarily unavailable. Retry the same checkout.",
      "GATEWAY_UNAVAILABLE",
      502,
    );
  }
  const data = await response.json();
  if (!response.ok)
    R.fail(
      "Gateway rejected the operation. Retry or contact the coordinator.",
      [400, 401, 402, 403, 404, 422].includes(response.status)
        ? "GATEWAY_REJECTED"
        : "GATEWAY_ERROR",
      502,
    );
  if (data.livemode)
    R.fail("Live payments are disabled.", "LIVE_PAYMENT_DISABLED");
  return data;
};
const start = async (actor, id) => {
  if (!env.stripeSecretKey)
    R.fail(
      "Stripe sandbox has not been configured.",
      "GATEWAY_NOT_CONFIGURED",
      503,
    );
  if (actor.role !== E.Role.STUDENT)
    R.fail("Student access required.", "FORBIDDEN", 403);
  const attempt = await R.transaction(async (session) => {
    const request = await service.getRequest(actor, id, session);
    if (
      request.decision !== E.ExtraHoursDecision.APPROVED ||
      request.activatedAt
    )
      R.fail("Only an unsettled approved request can be paid.");
    const existing = await M.GatewayAttempt.findOne({
      request: id,
      status: E.GatewayStatus.PROCESSING,
    }).session(session);
    if (existing) return existing;
    const schedule = await service.scheduleFor(request, session);
    await service.checkQuote(request, schedule, session);
    const [created] = await M.GatewayAttempt.create(
      [
        {
          request: id,
          student: actor._id,
          reference: randomUUID(),
          amountCents: request.amountCents,
        },
      ],
      { session },
    );
    request.settlementOption = E.SettlementOption.GATEWAY;
    request.settlementStatus = E.SettlementStatus.PROCESSING;
    await R.audit(actor, request, "GATEWAY_STARTED", undefined, session);
    await request.save({ session });
    await R.fence(schedule, actor, session);
    return created;
  });
  if (attempt.sessionId) return attempt;
  // An ambiguous network failure intentionally keeps PROCESSING and reuses this key.
  let checkout;
  try {
    checkout = await stripe(
      "checkout/sessions",
      {
        mode: "payment",
        "allowed_payment_method_types[0]": "card",
        client_reference_id: attempt.reference,
        "metadata[attempt]": String(attempt._id),
        "line_items[0][price_data][currency]": "egp",
        "line_items[0][price_data][product_data][name]":
          "Jadwal extra credit hours",
        "line_items[0][price_data][unit_amount]": String(attempt.amountCents),
        "line_items[0][quantity]": "1",
        success_url: `${env.clientOrigin}/student/financials/extra-hours?request=${id}`,
        cancel_url: `${env.clientOrigin}/student/financials/extra-hours?request=${id}&cancelled=1`,
      },
      attempt.reference,
    );
  } catch (error) {
    if (error.code === "GATEWAY_REJECTED")
      await R.transaction(async (session) => {
        const current = await M.GatewayAttempt.findById(attempt._id).session(
          session,
        );
        if (current.status !== E.GatewayStatus.PROCESSING || current.sessionId)
          return;
        const request = await M.ExtraHoursRequest.findById(
          current.request,
        ).session(session);
        current.status = E.GatewayStatus.FAILED;
        current.failureReason = "Gateway rejected checkout creation";
        request.settlementStatus = E.SettlementStatus.FAILED;
        await R.audit(
          actor,
          request,
          "GATEWAY_FAILED",
          current.failureReason,
          session,
        );
        await current.save({ session });
        await request.save({ session });
      });
    throw error;
  }
  await M.GatewayAttempt.updateOne(
    { _id: attempt._id },
    { $set: { sessionId: checkout.id, checkoutUrl: checkout.url } },
  );
  return {
    ...attempt.toObject(),
    sessionId: checkout.id,
    checkoutUrl: checkout.url,
  };
};
const reconcile = async (actor, attemptId, cancel = false) => {
  const attempt = await M.GatewayAttempt.findById(attemptId);
  if (!attempt) R.fail("Payment attempt not found.", "NOT_FOUND", 404);
  if (String(attempt.student) !== String(actor._id))
    R.fail("Payment attempt not found.", "NOT_FOUND", 404);
  if (!attempt.sessionId)
    R.fail("Retry starting this checkout to recover its gateway session.");
  let checkout = await stripe(
    `checkout/sessions/${encodeURIComponent(attempt.sessionId)}`,
  );
  if (cancel && checkout.status === "open")
    checkout = await stripe(
      `checkout/sessions/${encodeURIComponent(attempt.sessionId)}/expire`,
      {},
      `${attempt.reference}-expire`,
    );
  return complete(attempt, checkout);
};
const complete = (attempt, checkout) =>
  R.transaction(async (session) => {
    const current = await M.GatewayAttempt.findById(attempt._id).session(
      session,
    );
    if (current.status !== E.GatewayStatus.PROCESSING) return current;
    if (
      checkout.id !== current.sessionId ||
      checkout.client_reference_id !== current.reference ||
      checkout.amount_total !== current.amountCents ||
      checkout.currency !== "egp" ||
      checkout.livemode !== false
    )
      R.fail("Gateway verification failed.", "GATEWAY_MISMATCH");
    const actor = await M.User.findById(current.student).session(session);
    const request = await M.ExtraHoursRequest.findById(current.request).session(
      session,
    );
    if (checkout.payment_status === "paid") {
      try {
        await service.activate(
          actor,
          request,
          E.SettlementOption.GATEWAY,
          session,
          checkout.payment_intent || checkout.id,
        );
      } catch (error) {
        // A paid checkout can arrive after a deadline or a catalogue change.
        // Return captured funds to the wallet atomically instead of losing the payment.
        if (!error.statusCode || error.statusCode >= 500) throw error;
        const settlement = new M.ExtraHoursSettlement({
          request: request._id,
          student: request.student,
          method: E.SettlementOption.GATEWAY,
          status: E.SettlementStatus.REFUNDED,
          amountCents: current.amountCents,
          reference: checkout.payment_intent || checkout.id,
          settledAt: new Date(),
          reversedAt: new Date(),
        });
        await require("./walletTransaction.service").recordTransaction({
          studentId: request.student,
          type: E.WalletTxType.REFUND_CREDIT,
          amount: (current.amountCents / 100).toFixed(2),
          related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
          session,
        });
        request.decision = E.ExtraHoursDecision.CANCELLED;
        request.open = false;
        request.settlementStatus = E.SettlementStatus.REFUNDED;
        await R.audit(
          actor,
          request,
          "REFUNDED",
          `Gateway payment could not activate courses: ${error.message}`,
          session,
        );
        await settlement.save({ session });
        await request.save({ session });
        await require("./notification.service").notifyStudent({
          studentId: request.student,
          studentType: E.StudentType.ADVISING,
          type: E.NotificationType.REFUND_ISSUED,
          title: "Refund credited to wallet",
          message: `Your gateway payment of ${(current.amountCents / 100).toFixed(2)} EGP could not activate extra-hours courses and has been refunded to your student wallet.`,
          related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
          session,
        });
      }
      current.status = E.GatewayStatus.PAID;
    } else if (checkout.status === "expired") {
      current.status = E.GatewayStatus.CANCELLED;
      request.settlementStatus = E.SettlementStatus.CANCELLED;
      await R.audit(actor, request, "GATEWAY_CANCELLED", undefined, session);
      await request.save({ session });
    } else return current;
    await current.save({ session });
    return current;
  });
const verifyWebhook = (raw, signature) => {
  if (!env.stripeWebhookSecret)
    R.fail("Webhook is not configured.", "GATEWAY_NOT_CONFIGURED", 503);
  const parts = (signature || "").split(",").map((v) => v.split("="));
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  if (
    !timestamp ||
    !/^\d+$/.test(timestamp) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  )
    R.fail("Invalid webhook timestamp.", "INVALID_SIGNATURE", 400);
  const expected = createHmac("sha256", env.stripeWebhookSecret)
    .update(`${timestamp}.`)
    .update(raw)
    .digest();
  if (
    !parts.some(
      ([k, v]) =>
        k === "v1" &&
        /^[a-f0-9]{64}$/i.test(v) &&
        timingSafeEqual(expected, Buffer.from(v, "hex")),
    )
  )
    R.fail("Invalid webhook signature.", "INVALID_SIGNATURE", 400);
  return JSON.parse(raw.toString("utf8"));
};
const webhook = async (raw, signature) => {
  const event = verifyWebhook(raw, signature);
  if (
    ![
      "checkout.session.completed",
      "checkout.session.expired",
      "checkout.session.async_payment_failed",
    ].includes(event.type)
  )
    return;
  const checkout = event.data.object;
  let attempt = await M.GatewayAttempt.findOne({ sessionId: checkout.id });
  // Checkout may complete after creation succeeded but before our session ID write.
  if (!attempt && /^[a-f\d]{24}$/i.test(checkout.metadata?.attempt || "")) {
    attempt = await M.GatewayAttempt.findById(checkout.metadata.attempt);
  }
  if (!attempt) return;
  // Retrieve authoritative status even after a valid signature; never trust browser redirects.
  const verified = await stripe(
    `checkout/sessions/${encodeURIComponent(checkout.id)}`,
  );
  if (
    verified.client_reference_id !== attempt.reference ||
    verified.amount_total !== attempt.amountCents ||
    verified.currency !== "egp" ||
    verified.livemode !== false
  ) {
    R.fail("Gateway verification failed.", "GATEWAY_MISMATCH");
  }
  if (!attempt.sessionId) {
    const bound = await M.GatewayAttempt.updateOne(
      { _id: attempt._id, sessionId: { $exists: false } },
      { $set: { sessionId: verified.id } },
    );
    if (bound.modifiedCount !== 1)
      R.fail("Gateway binding changed; retry callback.", "CONFLICT");
    attempt.sessionId = verified.id;
  }
  if (
    event.type === "checkout.session.async_payment_failed" &&
    verified.payment_status !== "paid"
  ) {
    await R.transaction(async (session) => {
      const current = await M.GatewayAttempt.findById(attempt._id).session(
        session,
      );
      if (current.status !== E.GatewayStatus.PROCESSING) return;
      const request = await M.ExtraHoursRequest.findById(
        current.request,
      ).session(session);
      const actor = await M.User.findById(current.student).session(session);
      current.status = E.GatewayStatus.FAILED;
      request.settlementStatus = E.SettlementStatus.FAILED;
      await R.audit(actor, request, "GATEWAY_FAILED", undefined, session);
      await current.save({ session });
      await request.save({ session });
    });
  } else await complete(attempt, verified);
};
module.exports = { start, reconcile, webhook, verifyWebhook };
