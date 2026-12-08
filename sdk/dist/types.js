export var PaymentStatus;
(function (PaymentStatus) {
    PaymentStatus[PaymentStatus["None"] = 0] = "None";
    PaymentStatus[PaymentStatus["Paid"] = 1] = "Paid";
    PaymentStatus[PaymentStatus["Held"] = 2] = "Held";
    PaymentStatus[PaymentStatus["Released"] = 3] = "Released";
    PaymentStatus[PaymentStatus["Disputed"] = 4] = "Disputed";
    PaymentStatus[PaymentStatus["Expired"] = 5] = "Expired";
})(PaymentStatus || (PaymentStatus = {}));
export var HoldReason;
(function (HoldReason) {
    HoldReason[HoldReason["None"] = 0] = "None";
    HoldReason[HoldReason["PayeeChanged"] = 1] = "PayeeChanged";
    HoldReason[HoldReason["PayeeUnknown"] = 2] = "PayeeUnknown";
    HoldReason[HoldReason["OverLimit"] = 3] = "OverLimit";
    HoldReason[HoldReason["DailyCap"] = 4] = "DailyCap";
    HoldReason[HoldReason["Flagged"] = 5] = "Flagged";
})(HoldReason || (HoldReason = {}));
export var Verdict;
(function (Verdict) {
    Verdict[Verdict["Approved"] = 0] = "Approved";
    Verdict[Verdict["Paused"] = 1] = "Paused";
    Verdict[Verdict["DuplicateInvoice"] = 2] = "DuplicateInvoice";
    Verdict[Verdict["ZeroAmount"] = 3] = "ZeroAmount";
    Verdict[Verdict["NoActivePayee"] = 4] = "NoActivePayee";
    Verdict[Verdict["PayeeMismatch"] = 5] = "PayeeMismatch";
    Verdict[Verdict["OverInvoiceLimit"] = 6] = "OverInvoiceLimit";
    Verdict[Verdict["DailyCapExceeded"] = 7] = "DailyCapExceeded";
    Verdict[Verdict["InsufficientBalance"] = 8] = "InsufficientBalance";
})(Verdict || (Verdict = {}));
export var Decision;
(function (Decision) {
    Decision[Decision["Paid"] = 0] = "Paid";
    Decision[Decision["Held"] = 1] = "Held";
    Decision[Decision["Released"] = 2] = "Released";
    Decision[Decision["Disputed"] = 3] = "Disputed";
    Decision[Decision["Expired"] = 4] = "Expired";
})(Decision || (Decision = {}));
export const PERMISSION_PAY = 1;
export const PERMISSION_HOLD = 2;
