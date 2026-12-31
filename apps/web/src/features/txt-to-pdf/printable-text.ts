export const textFrameHtml = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Document TXT</title>
<style>
  body { margin: 0; color: #17233c; background: white; }
  pre {
    margin: 0;
    font: 10.5pt/1.5 ui-monospace, monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    tab-size: 4;
  }
  @media screen { body { padding: clamp(1rem, 5vw, 2rem); } }
  @page { size: A4; margin: 17mm; }
</style></head>
<body><main><pre id="text-document"></pre></main></body></html>`;
