# Throwaway field-service photos with a deliberate expiry rule

I run a small field-service product. Work-order photos are useful during dispatch and follow-up, then they become baggage. This repository puts that decision in code: complete work with no technician follow-up expires after 30 days; active work or follow-up work stays.

The example uses Infrai for storage and cron with the same `INFRAI_API_KEY` and the same base URL. One credential covers both the bucket policy and the scheduled sweep. The client is plain REST, so there is no SDK to install.

## Working code first

```bash
export INFRAI_API_KEY=your-key
npm install
npm test
npm start
```

The focused test sends a completed order captured on `2026-01-01` through `decidePhotoRetention` at `2026-02-01`. The expected result is `expire`. `npm test` is the exact local verification command. `npm start` creates the bucket, registers the lifecycle policy, schedules the sweep, and prints a presigned PUT plan for the photo.

## The shape of the decision

`src/field_service.ts` is the useful part. It keeps the business rule separate from transport details and names the three facts an operator actually cares about: dispatch status, technician follow-up, and capture time. The upload plan puts `bucket` and `key` in the presign URL path. The request body uses `op: "put"` and `expires_seconds`.

The service creates `field-service-photos` before registering the policy. The scheduled task URL is the local `/sweep` endpoint a host application would expose. The cron response is read through its `job_id`, and the same environment key authorizes both operations.

## Migration cutover

This is the small migration I would ship from an incumbent S3 lifecycle setup:

1. Export the existing photo prefix and retention intent into the `WorkOrder` shape.
2. Deploy the service with `INFRAI_API_KEY` and run `npm test`.
3. Run `npm start` once to create the bucket, apply the lifecycle policy, and schedule the daily sweep.
4. Send new photo uploads to the returned PUT URL while the incumbent remains readable.
5. Compare one daily sweep against the old lifecycle report, then switch reads to the new bucket.

Rollback is a pointer change: stop issuing new upload plans, point reads back to the incumbent bucket, and leave existing objects untouched until the next reviewed sweep. Keep the exported work-order manifest until the cutover check is signed off.

## One founder-level gotcha

Bucket setup is part of startup, not an operator assumption. A new account has no storage bucket, so `registerFieldServicePolicy` creates `field-service-photos` before any object request. That makes the setup visible in the code and in the runbook.

## Files

`src/infrai.ts` is the small envelope-aware REST client. `src/field_service.ts` owns the field-service rule and Infrai calls. `src/field_service_test.ts` proves the expiry decision. `src/run.ts` is the runnable integration-shaped example.

## Production notes: Fieldservice Object Ttl

The code stays simple on purpose — here's what to set up before going live: The details below apply to Fieldservice Object Ttl.

**Account & key**

**Fieldservice Object Ttl:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Fieldservice Object Ttl: Scheduled / background work**
- **Fieldservice Object Ttl:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Fieldservice Object Ttl:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.

**Fieldservice Object Ttl: Storage**
- **Fieldservice Object Ttl:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Fieldservice Object Ttl:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.
