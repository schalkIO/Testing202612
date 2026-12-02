const headers = { "Cache-Control": "no-store" };
const schema = `CREATE TABLE IF NOT EXISTS click_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total INTEGER NOT NULL CHECK (total >= 0)
)`;

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/counter") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "GET" && request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, {
        status: 405,
        headers: { ...headers, Allow: "GET, POST" },
      });
    }

    if (request.method === "POST" && request.headers.get("Origin") !== new URL(request.url).origin) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    }

    const query = request.method === "POST"
      ? `INSERT INTO click_counter (id, total) VALUES (1, 1)
         ON CONFLICT (id) DO UPDATE SET total = total + 1
         RETURNING total`
      : "SELECT total FROM click_counter WHERE id = 1";

    try {
      const [, result] = await env.DB.batch([env.DB.prepare(schema), env.DB.prepare(query)]);
      return Response.json({ total: result.results[0]?.total ?? 0 }, { headers });
    } catch (error) {
      console.error("D1 counter unavailable", error);
      return Response.json({ error: "Counter unavailable" }, { status: 503, headers });
    }
  },
};
