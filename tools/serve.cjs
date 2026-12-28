// node tools/serve.cjs  —  http://127.0.0.1:8767/?scene=12
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = {
  html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript',
  webp:'image/webp', jpg:'image/jpeg', gif:'image/gif', ogg:'audio/ogg'
};
const asset = /^(?:index\.html|[\w-]+\.(?:js|css|webp|gif)|score\/[\w-]+\.ogg|freeway-assets\/[\w-]+\.(?:webp|jpg))$/;
http.createServer((req,res)=>{
  const url = req.url.split('?')[0];
  const file = url==='/' ? 'index.html' : url.slice(1);
  if(!['GET','HEAD'].includes(req.method)||!asset.test(file)){
    res.writeHead(404).end();
    return;
  }
  const stream = fs.createReadStream(path.join(root,file));
  stream.on('error',()=>{
    if(res.headersSent)res.destroy();
    else res.writeHead(404).end();
  });
  stream.on('open',()=>{
    res.writeHead(200,{'Content-Type':types[path.extname(file).slice(1)],'Cache-Control':'no-store'});
    if(req.method==='HEAD'){
      stream.destroy();
      res.end();
    }else stream.pipe(res);
  });
}).listen(8767,'127.0.0.1');
