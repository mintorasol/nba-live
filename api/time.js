// Vercel clock endpoint: all timestamps are absolute UTC milliseconds.
module.exports=function(req,res){
 res.setHeader('Cache-Control','no-store, no-cache, must-revalidate, max-age=0');res.setHeader('CDN-Cache-Control','no-store');res.setHeader('Vercel-CDN-Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='GET'){res.statusCode=405;res.setHeader('Allow','GET');return res.end(JSON.stringify({error:'Method not allowed'}))}
 res.statusCode=200;res.end(JSON.stringify({epochMs:Date.now(),source:'flagged-out-server-clock-v1'}))
}
