import {restaurantApplication} from '../server/application.mjs';
import {redisStore} from '../server/redis.mjs';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Method not allowed.'});
  if(req.method==='POST'&&!String(req.headers['content-type']??'').toLowerCase().startsWith('application/json'))return res.status(415).json({error:'Send JSON.'});
  const scope=req.query?.scope==='guest'?'guest':'staff';
  const body=req.method==='POST'?(typeof req.body==='string'?req.body:JSON.stringify(req.body)):undefined;
  if(body&&Buffer.byteLength(body)>24000)return res.status(413).json({error:'Request is too large.'});
  try {
    const reqUrl=new URL('https://restaurant.internal/api/restaurant');
    reqUrl.searchParams.set('scope',scope);
    if(scope==='guest')reqUrl.searchParams.set('table',String(req.query?.table??''));
    const request=new Request(reqUrl,{method:req.method,headers:req.headers,body});
    const client=String(req.headers['x-vercel-forwarded-for']??req.socket?.remoteAddress??'unknown').split(',')[0].trim();
    const response=await restaurantApplication(request,redisStore(),process.env,client);
    for (const [name,value] of response.headers) res.setHeader(name,value);
    return res.status(response.status).send(await response.text());
  } catch {
    return res.status(503).json({error:'Restaurant setup or storage is unavailable. Check the environment variables and Redis connection.'});
  }
}
