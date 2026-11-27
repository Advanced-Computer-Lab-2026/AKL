const { z } = require("zod");
const { paginationQuery } = require("./common");
const { SettlementStatus } = require("../models/enums");

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

module.exports = z
  .object({
    ...paginationQuery,
    q: z.string().trim().max(100).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    settlementOption: z.preprocess(
      toArray,
      z.array(z.enum(["WALLET", "GATEWAY", "INSTALLMENT"])).min(1).optional(),
    ),
    status: z.preprocess(
      toArray,
      z
        .array(
          z.enum([
            SettlementStatus.PROCESSING,
            SettlementStatus.PAID,
            SettlementStatus.DEFERRED,
            SettlementStatus.FAILED,
            SettlementStatus.CANCELLED,
            SettlementStatus.REFUNDED,
          ]),
        )
        .min(1)
        .optional(),
    ),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: "From date must be on or before the to date.",
    path: ["to"],
  });
