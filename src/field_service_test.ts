import { decidePhotoRetention, type WorkOrder } from "./field_service.ts";

const order: WorkOrder = {
  work_order_id: "WO-1042",
  photo_key: "WO-1042/arrival.jpg",
  dispatch_status: "complete",
  technician_follow_up: false,
  photo_captured_at: "2026-01-01T00:00:00.000Z",
};
const result = decidePhotoRetention(order, new Date("2026-02-01T00:00:00.000Z"));
if (result.action !== "expire") throw new Error(`Expected expire, got ${result.action}`);
console.log("field-service TTL decision: expire");
