import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { marked } from 'marked';

const port = 4173;
const read = (path) => readFile(new URL('../' + path, import.meta.url));
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('Cache-Control', 'no-store');
    if (/^\/profile\/cards\/[a-z-]+\.svg$/.test(url.pathname)) {
      const content = await read(url.pathname.slice(1));
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.end(content);
    }
    if (url.pathname !== '/') throw Error();
    const mode = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
    const other = mode === 'light' ? 'dark' : 'light';
    const compact = url.searchParams.has('mobile');
    const html = marked
      .parse(String(await read('README.md')))
      .replaceAll(/<source media="([^"]+)" srcset="([^"]+)">/g, (_, media, path) => {
        if (!media.includes('scheme: ' + mode)) return '';
        const cond = media
          .split(' and ')
          .filter((s) => !s.includes('scheme:') && !(compact && s.includes('max-width')))
          .join(' and ');
        return '<source media="' + (cond || 'all') + '" srcset="' + path + '">';
      });
    res.setHeader('Content-Type', 'text/html;charset=utf-8');
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oussama Touate · README preview</title>
    <style>
    *{box-sizing:border-box}body{color-scheme:${mode};margin:0;color:light-dark(#1f2328,#e6edf3);background:light-dark(white,#0d1117);font:16px/1.5 system-ui,sans-serif}
    header{border-bottom:1px solid light-dark(#d1d9e0,#30363d);margin-bottom:20px}
    nav,main{max-width:914px;margin:auto;padding:0 16px}nav{display:flex;gap:16px;align-items:center;font-size:14px;padding-block:12px}
    nav strong{margin-right:auto}a{color:light-dark(#0969da,#58a6ff)}nav a{font-weight:600;text-decoration:none}
    main{max-width:${compact ? 390 : 914}px;margin-bottom:48px}summary{cursor:pointer}details{margin:14px 0}p{margin:0 0 16px}
    img{max-width:100%;height:auto;vertical-align:middle}p[align]{line-height:0}p[align] a{text-decoration:none}
    @media(max-width:500px){main{padding:0 10px}nav{gap:10px}body{font-size:14px}}
    </style>
    <header><nav><strong>README.md</strong><a href="?theme=${other}${compact ? '&mobile' : ''}">${other === 'light' ? 'Light' : 'Dark'} mode</a>
    <a href="?theme=${mode}${compact ? '' : '&mobile'}">${compact ? 'Desktop' : 'Mobile'}</a></nav></header>
    <main>${html}</main></html>`);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
