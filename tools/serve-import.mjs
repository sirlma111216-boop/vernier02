import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files=new Map([['/tools/import.html',['./tools/import.html','text/html; charset=utf-8']],['/tools/import.js',['./tools/import.js','text/javascript; charset=utf-8']],['/public/firebase-config.js',['./public/firebase-config.js','text/javascript; charset=utf-8']]]);
createServer(async(req,res)=>{const item=files.get(new URL(req.url,'http://localhost').pathname);if(!item){res.writeHead(404);res.end();return}try{const body=await readFile(item[0]);res.writeHead(200,{'Content-Type':item[1],'Cache-Control':'no-store'});res.end(body)}catch{res.writeHead(500);res.end()}}).listen(8124,'127.0.0.1',()=>console.log('http://localhost:8124/tools/import.html'));
