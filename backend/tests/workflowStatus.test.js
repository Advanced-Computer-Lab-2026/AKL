const { calculateWorkflowStatus, calculatedStatusExpression, REFINABLE_STATUSES } = require("../src/utils/workflowStatus");

const pending = { open: true, decision: "PENDING", settlementStatus: "NOT_APPLICABLE" };
const approved = { open: true, decision: "APPROVED", settlementStatus: "AWAITING_PAYMENT_CHOICE" };
const paying = { open: true, decision: "APPROVED", settlementStatus: "PROCESSING" };
const deferred = { open: false, decision: "APPROVED", settlementStatus: "DEFERRED" };
const paid = { open: false, decision: "APPROVED", settlementStatus: "PAID" };

describe("the calculated schedule status (Req 59)", () => {
  test("a draft with nothing waiting stays a draft", () => {
    expect(calculateWorkflowStatus("DRAFT", [])).toBe("DRAFT");
    expect(calculateWorkflowStatus("DRAFT")).toBe("DRAFT");
    expect(calculateWorkflowStatus("REOPENED", [paid])).toBe("REOPENED");
  });

  test("a pending extra-hours approval makes it Pending approval", () => {
    expect(calculateWorkflowStatus("DRAFT", [pending])).toBe("PENDING_APPROVAL");
    expect(calculateWorkflowStatus("REOPENED", [pending])).toBe("PENDING_APPROVAL");
  });

  test("an approved request the student hasn't settled makes it Awaiting payment choice, including a running payment", () => {
    expect(calculateWorkflowStatus("DRAFT", [approved])).toBe("AWAITING_PAYMENT_CHOICE");
    expect(calculateWorkflowStatus("DRAFT", [paying])).toBe("AWAITING_PAYMENT_CHOICE");
  });

  test("a deferred charge makes it Deferred to next installment", () => {
    expect(calculateWorkflowStatus("DRAFT", [deferred])).toBe("DEFERRED_TO_NEXT_INSTALLMENT");
  });

  test("what still needs a decision outranks what was already deferred", () => {
    expect(calculateWorkflowStatus("DRAFT", [deferred, pending])).toBe("PENDING_APPROVAL");
    expect(calculateWorkflowStatus("DRAFT", [deferred, approved])).toBe("AWAITING_PAYMENT_CHOICE");
  });

  test.each(["NOT_STARTED", "READY_FOR_STUDENT_REVIEW", "CHANGE_REQUEST_PENDING", "PROCESSED", "SCHEDULE_ASSIGNED"])(
    "%s is already where it is: requests don't change it",
    (status) => {
      expect(calculateWorkflowStatus(status, [pending, approved, deferred])).toBe(status);
    },
  );

  test("only an unreleased draft is refined", () => {
    expect([...REFINABLE_STATUSES].sort()).toEqual(["DRAFT", "REOPENED"]);
  });

  test("the aggregation expression covers the same three outcomes in the same order", () => {
    const expression = calculatedStatusExpression();
    expect(expression.$cond[0]).toEqual({ $in: ["$workflowStatus", ["DRAFT", "REOPENED"]] });
    expect(expression.$cond[2]).toBe("$workflowStatus");
    const { branches, default: fallback } = expression.$cond[1].$switch;
    expect(branches.map((branch) => branch.then)).toEqual([
      "PENDING_APPROVAL",
      "AWAITING_PAYMENT_CHOICE",
      "DEFERRED_TO_NEXT_INSTALLMENT",
    ]);
    expect(fallback).toBe("$workflowStatus");
  });
});
