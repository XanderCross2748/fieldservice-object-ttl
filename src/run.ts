import { registerFieldServicePolicy, photoUploadPlan, type WorkOrder } from "./field_service.ts";

const order: WorkOrder = {
  work_order_id: "WO-1042",
  photo_key: "WO-1042/arrival.jpg",
  dispatch_status: "assigned",
  technician_follow_up: true,
  photo_captured_at: new Date().toISOString(),
};

const policy = await registerFieldServicePolicy("http://localhost:3000");
const upload = await photoUploadPlan(order);
console.log(JSON.stringify({ policy, upload }, null, 2));
