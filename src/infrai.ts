type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string; hint?: string } };

const BASE_URL = "https://api.infrai.cc";
const KEY = process.env.INFRAI_API_KEY;

if (!KEY) throw new Error("Set INFRAI_API_KEY before running the service");

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(BASE_URL + path, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const envelope = await response.json() as Envelope<T>;
    if (!envelope.ok) {
      if (response.status === 429 && attempt < 3) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "0");
        const delay = retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw new Error(envelope.error?.message ?? envelope.error?.code ?? "Infrai request rejected");
    }
    return envelope.data as T;
  }
  throw new Error("Infrai request could not be completed");
}

export const infrai = {
  storage: {
    bucket: {
      create: (body: { name: string }) => call("POST", "/v1/storage/bucket/create", body),
      set_lifecycle: (bucket: string, body: { rules: unknown }) => call("POST", `/v1/storage/bucket/set_lifecycle/${bucket}`, body),
    },
    object: {
      presign: (bucket: string, key: string, body: { op: "get" | "put"; expires_seconds?: number; content_type?: string; max_bytes?: number; response_disposition?: string; idempotency_key?: string }) =>
        call("POST", `/v1/storage/object/presign/${bucket}/${key}`, body),
    },
  },
  cron: {
    create: (body: { cron_expr: string; task: string }) => call("POST", "/v1/cron/create", body),
  },
};
