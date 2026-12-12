/* Optional local server + authorised listing-provider adapter. Node >= 20. */
'use strict';
const http=require('node:http'), fs=require('node:fs/promises'), path=require('node:path');
const {listingUrl,extractStructured}=require('./public/tax.js');
const searchService=require('./search.js');
let searching=0,searchDay=new Date().toISOString().slice(0,10),searchCalls=0;
const searchCache=new Map();const dailyCap=Number(process.env.SEARCH_DAILY_CAP||100);if(!Number.isInteger(dailyCap)||dailyCap<1||dailyCap>100000)throw Error('SEARCH_DAILY_CAP invalid');
const PORT=Number(process.env.PORT||3000), HOST=process.env.HOST||'127.0.0.1';
const root=path.join(__dirname,'public');
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/tax.js':'tax.js','/search-ui.js':'search-ui.js','/search-filters.js':'search-filters.js'};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const limits=new Map();let concurrent=0;
let provider=null;if(process.env.LISTING_PROVIDER_URL){const u=new URL(process.env.LISTING_PROVIDER_URL);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('LISTING_PROVIDER_URL must be a trusted HTTPS endpoint.');provider=u.href;}
const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function json(res,status,body){if(res.destroyed||res.headersSent)return;res.writeHead(status,{...common,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
async function readLimited(stream,max){let n=0,parts=[];for await(const chunk of stream){const b=Buffer.from(chunk);n+=b.length;if(n>max)throw Error('Resposta ou pedido demasiado grande.');parts.push(b);}return Buffer.concat(parts).toString('utf8');}
function permitted(req){const ip=req.socket.remoteAddress||'unknown',now=Date.now();for(const [k,v] of limits)if(now-v.start>60000)limits.delete(k);const item=limits.get(ip)||{start:now,count:0};if(item.count>=12||limits.size>=10000&&!limits.has(ip))return false;item.count++;limits.set(ip,item);return true;}
const server=http.createServer(async(req,res)=>{
 try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/api/search/status'&&req.method==='GET')return json(res,200,{engines:searchService.engines(),listingProvider:!!provider});
 if(pathname==='/api/search'){
 if(req.method!=='POST')return json(res,405,{error:'Método não permitido.'});
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'Formato de pedido inválido.'});
 if(req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Origem não autorizada.'});
 if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)return json(res,403,{error:'Origem não autorizada.'});}catch{return json(res,403,{error:'Origem inválida.'});}}
 if(!permitted(req))return json(res,429,{error:'Limite de consultas atingido. Tente mais tarde.'});
 let c;try{c=searchService.criteria(JSON.parse(await readLimited(req,4096)));}catch(e){return json(res,400,{error:'Pesquisa ou filtros inválidos.'});}
 const available=searchService.engines();if(!available.length)return json(res,503,{error:'Pesquisa integrada não configurada. Ative Brave Search ou Serper no servidor, ou use os atalhos abaixo.'});
 const key=JSON.stringify(c),now=Date.now();for(const [k,v] of searchCache)if(now-v.time>120000)searchCache.delete(k);const cached=searchCache.get(key);if(cached)return json(res,200,{...cached.data,cached:true});
 if(searching>=2)return json(res,429,{error:'Pesquisa ocupada. Tente novamente.'});
 const today=new Date().toISOString().slice(0,10);if(today!==searchDay){searchDay=today;searchCalls=0;}
 const calls=available.length*c.sources.length;if(searchCalls+calls>dailyCap)return json(res,429,{error:'Limite diário de consultas ao fornecedor atingido.'});searchCalls+=calls;searching++;
 try{const data=await searchService.search(c);if(!data.status.some(x=>x.ok))return json(res,502,{error:searchService.explainFailure(data.status)||'Nenhum motor respondeu.',status:data.status});if(searchCache.size>=50)searchCache.delete(searchCache.keys().next().value);searchCache.set(key,{time:now,data});return json(res,200,data);}catch{return json(res,502,{error:'Pesquisa temporariamente indisponível.'});}finally{searching--;}
 }
 if(pathname==='/api/listing'){
 if(req.method!=='POST')return json(res,405,{error:'Método não permitido.'});
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'Formato de pedido inválido.'});
 // This endpoint does not accept cross-origin browser requests. Never fetch the user's URL directly.
 if(req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Origem não autorizada.'});
 if(req.headers.origin){let h;try{h=new URL(req.headers.origin).host;}catch{return json(res,403,{error:'Origem inválida.'});}if(h!==req.headers.host)return json(res,403,{error:'Origem não autorizada.'});}
 if(!permitted(req))return json(res,429,{error:'Limite de consultas atingido. Tente mais tarde.'});
 if(Number(req.headers['content-length']||0)>4096)return json(res,413,{error:'Pedido demasiado grande.'});
 let url;try{const data=JSON.parse(await readLimited(req,4096));if(typeof data.url!=='string'||data.url.length>2048)throw Error('Link inválido.');url=listingUrl(data.url);}catch(e){return json(res,400,{error:'Pedido inválido. Utilize um anúncio HTTPS de uma plataforma suportada.'});}
 if(!provider)return json(res,503,{error:'Integração de dados não configurada neste servidor.'});
 if(concurrent>=4)return json(res,429,{error:'Fornecedor ocupado. Tente mais tarde.'});
 concurrent++;
 try{
 const headers={'Content-Type':'application/json','Accept':'application/json, text/html'};if(process.env.LISTING_PROVIDER_TOKEN)headers.Authorization='Bearer '+process.env.LISTING_PROVIDER_TOKEN;
 // Provider URL is fixed by the trusted operator. No user-controlled hostname, redirects or credentials.
 const response=await fetch(provider,{method:'POST',headers,body:JSON.stringify({url}),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Fornecedor indisponível.');if(Number(response.headers.get('content-length')||0)>2e6)throw Error('Dados demasiado grandes.');
 const text=await readLimited(response.body,2e6);const fields=extractStructured(text);return json(res,200,{fields});
 }catch{return json(res,502,{error:'Não foi possível obter dados estruturados do fornecedor autorizado.'});}finally{concurrent--;}
 }
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Método não permitido.'});
 if(!Object.hasOwn(files,pathname))return json(res,404,{error:'Página não encontrada.'});
 const file=files[pathname],data=await fs.readFile(path.join(root,file));res.writeHead(200,{...common,'Content-Type':types[path.extname(file)],'Content-Length':data.length,'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);
 }catch{json(res,500,{error:'Erro interno. Tente novamente.'});}
});
server.requestTimeout=15000;server.headersTimeout=8000;server.maxHeadersCount=60;server.listen(PORT,HOST,()=>console.log('AutoRota: http://'+HOST+':'+server.address().port));
