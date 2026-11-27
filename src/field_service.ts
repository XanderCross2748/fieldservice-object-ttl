import { infrai } from "./infrai.ts";
import { z } from "zod";

export const workOrderBody = z.object({
  work_order_id: z.string().min(1),
  photo_key: z.string().min(1),
  dispatch_status: z.enum(["assigned", "en_route", "complete"]),
  technician_follow_up: z.boolean(),
  photo_captured_at: z.string().datetime(),
});

export type WorkOrder = {
  work_order_id: string;
  photo_key: string;
  dispatch_status: "assigned" | "en_route" | "complete";
  technician_follow_up: boolean;
  photo_captured_at: string;
};

export type PhotoDecision = { action: "retain" | "expire"; reason: string };

export function decidePhotoRetention(order: WorkOrder, now: Date, ttlDays = 30): PhotoDecision {
  const age = now.getTime() - new Date(order.photo_captured_at).getTime();
  const expired = age >= ttlDays * 24 * 60 * 60 * 1000;
  if (!expired || order.dispatch_status !== "complete" || order.technician_follow_up) {
    return { action: "retain", reason: "completed work with follow-up or within the retention window" };
  }
  return { action: "expire", reason: "completed work photo is past the retention window" };
}

export async function registerFieldServicePolicy(baseUrl: string) {
  const bucket = "field-service-photos";
  await infrai.storage.bucket.create({ name: bucket });
  await infrai.storage.bucket.set_lifecycle(bucket, { rules: [{ prefix: "", expiration_days: 30 }] });
  const sweep = await infrai.cron.create({ cron_expr: "0 3 * * *", task: `${baseUrl}/sweep` }) as { job_id: string };
  return { bucket, job_id: sweep.job_id };
}

export async function photoUploadPlan(order: WorkOrder) {
  const checkedOrder = workOrderBody.parse(order);
  const result = await infrai.storage.object.presign("field-service-photos", order.photo_key, {
    op: "put",
    expires_seconds: 600,
    content_type: "image/jpeg",
    idempotency_key: `photo-${checkedOrder.work_order_id}`,
  }) as { url: string };
  return { work_order_id: order.work_order_id, upload_url: result.url, method: "PUT" };
}
