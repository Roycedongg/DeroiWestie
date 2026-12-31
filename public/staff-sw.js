// Staff records, signed images and API responses must never enter Cache Storage.
// Only handle document loads. Next.js requests, mutations and all other pages pass through.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (
    url.origin !== scope.origin ||
    (url.pathname !== scope.pathname && !url.pathname.startsWith(scope.pathname + "/"))
  )
    return;

  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>网络已断开 · DeRoi Staff</title>
    <style>
      body{margin:0;background:#f4f7f2;color:#173d2b;font:16px/1.6 system-ui;display:grid;min-height:100dvh;place-items:center}
      main{padding:28px;max-width:24rem}h1{font-size:26px}p{margin-bottom:28px}
      a{display:inline-block;background:#173d2b;color:white;padding:12px 20px;text-decoration:none;border-radius:12px}
    </style></head><body><main><strong>DeRoi Staff</strong><h1>暂时无法连接工作台</h1>
    <p>查看预约和狗狗档案需要网络连接。请检查网络后重试。</p>
    <a href="">重新加载</a></main></body></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
        ),
    ),
  );
});
