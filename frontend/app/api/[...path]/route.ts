import { shopApiOrigin } from "@/api/server";

type Context = { params: Promise<{ path: string[] }> };
const requestHeaders = ["accept", "authorization", "content-type", "if-none-match", "if-modified-since", "range"];
const responseHeaders = ["content-type", "content-disposition", "cache-control", "etag",
  "last-modified", "accept-ranges", "content-range", "retry-after"];

async function proxy(request: Request, { params }: Context) {
  const { path } = await params;
  if (path.some((part) => part === "." || part === "..")) return new Response(null, { status: 400 });
  const url = new URL("/api/" + path.map(encodeURIComponent).join("/"), shopApiOrigin());
  url.search = new URL(request.url).search;
  const headers = new Headers();
  for (const name of requestHeaders) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }

  try {
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const response = await fetch(url, {
      method: request.method, headers, body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual", signal: request.signal, cache: "no-store",
    });
    const forwarded = new Headers();
    for (const name of responseHeaders) {
      const value = response.headers.get(name);
      if (value !== null) forwarded.set(name, value);
    }
    const location = response.headers.get("location");
    if (location?.startsWith("/") && !location.startsWith("//")) forwarded.set("location", location);
    if (headers.has("authorization")) forwarded.set("cache-control", "private, no-store");
    const empty = request.method === "HEAD" || [204, 205, 304].includes(response.status);
    return new Response(empty ? null : response.body, { status: response.status, headers: forwarded });
  } catch {
    return Response.json({ message: "Сервис магазина временно недоступен." }, { status: 502 });
  }
}

export {
  proxy as GET, proxy as HEAD, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE, proxy as OPTIONS,
};
