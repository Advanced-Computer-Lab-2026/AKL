const { z } = require("zod");
const { paginationQuery } = require("./common");
const { SettlementStatus } = require("../models/enums");

module.exports = z
  .object({
    ...paginationQuery,
    q: z.string().trim().max(100).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    settlementOption: z.enum(["WALLET", "GATEWAY", "INSTALLMENT"]).optional(),
    status: z
      .enum([
        SettlementStatus.PROCESSING,
        SettlementStatus.PAID,
        SettlementStatus.DEFERRED,
        SettlementStatus.FAILED,
        SettlementStatus.CANCELLED,
        SettlementStatus.REFUNDED,
      ])
      .optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: "From date must be on or before the to date.",
    path: ["to"],
  });
