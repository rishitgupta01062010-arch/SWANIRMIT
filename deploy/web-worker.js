// Serves the `expo export` static build. Expo writes one HTML file per route
// (e.g. /home -> home.html), so map extensionless paths to their .html file
// and fall back to index.html for client-side routes.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) return response;

    if (!/\.[a-z0-9]+$/i.test(url.pathname)) {
      const html = await env.ASSETS.fetch(new URL(`${url.pathname.replace(/\/$/, '')}.html`, url));
      if (html.status !== 404) return html;
    }
    const shell = await env.ASSETS.fetch(new URL('/index.html', url));
    return new Response(shell.body, { status: 200, headers: shell.headers });
  },
};
