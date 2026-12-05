// fetch with timeout, retries on 429/5xx (honouring Retry-After) and errors that never echo credentials.

export class HttpError extends Error {
  constructor(status, statusText, url, body) {
    super(`${status} ${statusText} from ${redactUrl(url)}${body ? `: ${String(body).slice(0, 500)}` : ""}`);
    this.name = "HttpError";
    this.status = status;
  }
}

export function redactUrl(url) {
  try {
    const u = new URL(url);
    u.username = "";
    u.password = "";
    for (const k of [...u.searchParams.keys()]) if (/token|key|secret|auth/i.test(k)) u.searchParams.set(k, "***");
    return u.toString();
  } catch {
    return "<invalid url>";
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} url
 * @param {{method?: string, headers?: Record<string,string>, body?: any, timeoutMs?: number,
 *          retries?: number, retryBaseMs?: number, raw?: boolean, fetchImpl?: typeof fetch}} opts
 */
export async function request(url, opts = {}) {
  const { method = "GET", headers = {}, body, timeoutMs = 20000, retries = 2, retryBaseMs = 800, raw = false } = opts;
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  let attempt = 0;
  for (;;) {
    let res;
    try {
      res = await fetchImpl(url, {
        method,
        headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      if (attempt < retries) {
        await sleep(retryBaseMs * 2 ** attempt++);
        continue;
      }
      const reason = e?.name === "TimeoutError" ? `timed out after ${timeoutMs} ms` : e?.message;
      throw new Error(`Request to ${redactUrl(url)} failed: ${reason}`);
    }
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 30) * 1000 : retryBaseMs * 2 ** attempt);
      attempt++;
      continue;
    }
    if (!res.ok) {
      let text = "";
      try {
        text = await res.text();
      } catch {}
      throw new HttpError(res.status, res.statusText, url, text);
    }
    if (raw) return res;
    if (res.status === 204) return null;
    const ct = res.headers.get("content-type") ?? "";
    return ct.includes("json") ? res.json() : res.text();
  }
}
