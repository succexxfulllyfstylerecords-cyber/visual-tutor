const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000, DB=path.join(__dirname,'data.json');
let db={users:{},sessions:{},lessons:{}};
try{db=JSON.parse(fs.readFileSync(DB))}catch(e){}
const save=()=>{try{fs.writeFileSync(DB,JSON.stringify(db))}catch(e){}};
const id=()=>crypto.randomBytes(16).toString('hex');
const code=()=>String(Math.floor(100000+Math.random()*900000));
function send(res,c,t,b){res.writeHead(c,{'Content-Type':t});res.end(b)}
function json(res,c,o){send(res,c,'application/json',JSON.stringify(o))}
function body(req){return new Promise(r=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{r(JSON.parse(d||'{}'))}catch(e){r({})}})})}
function auth(req){const t=(req.headers.authorization||'').replace('Bearer ','');return db.sessions[t]?db.users[db.sessions[t]]:null}
// Visual: generated SVG illustration per scene/item (live, no external key)
function visualSVG(label,sub){
 const hues=[210,160,35,280,0,190];const h=hues[[...label].reduce((a,c)=>a+c.charCodeAt(0),0)%hues.length];
 const esc=s=>String(s).replace(/[<>&"]/g,'');
 const words=esc(label).split(' ');let lines=[],cur='';
 for(const w of words){if((cur+' '+w).length>22){lines.push(cur);cur=w}else cur=cur?cur+' '+w:w}lines.push(cur);
 const tspans=lines.slice(0,3).map((l,i)=>`<tspan x="400" dy="${i?44:0}">${l}</tspan>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450"><rect width="800" height="450" fill="hsl(${h},65%,88%)"/><circle cx="400" cy="150" r="80" fill="hsl(${h},70%,55%)"/><rect x="340" y="110" width="120" height="80" rx="12" fill="white" opacity=".9"/><circle cx="400" cy="150" r="26" fill="hsl(${h},70%,45%)"/><text x="400" y="300" font-family="Arial" font-size="36" font-weight="bold" text-anchor="middle" fill="#17202a">${tspans}</text><text x="400" y="410" font-family="Arial" font-size="20" text-anchor="middle" fill="#445">${esc(sub||'Visual Tutor')}</text></svg>`;
}
function makeLesson(prompt){
 const p=prompt.trim();
 const items=[['Your phone or laptop','You are using it now'],['Photo ID (sample)','Passport or ID card — sample shown, never share real numbers'],['Needed document','The document this task asks for'],['Notebook','Write each step down']];
 const scenes=[
  ['What you will do',`Goal: ${p}. Watch the whole lesson first, then follow step by step.`],
  ['Gather what you need','Pack every item in the box below before you start. Tick each one off.'],
  ['Step 1 — Start',`Begin: ${p}. Open the right app, site or place shown in the picture.`],
  ['Step 2 — Fill / do','Enter or do exactly what the screen or form asks. Check names and numbers twice.'],
  ['Step 3 — Verify','If face or identity verification is asked, hold your phone up, good light, look at camera.'],
  ['Step 4 — Submit / finish','Submit once. Save the confirmation, receipt or screenshot.'],
  ['If it goes wrong','Read the error, fix that one thing, retry. Never pay anyone who messages you privately.']];
 return {id:id(),prompt:p,createdAt:new Date().toISOString(),
  items:items.map(([name,where])=>({name,where,visual:'/visual?label='+encodeURIComponent(name)+'&sub='+encodeURIComponent(where)})),
  scenes:scenes.map(([title,text],i)=>({title,text,caption:text,visual:'/visual?label='+encodeURIComponent(title)+'&sub='+encodeURIComponent(p.slice(0,60))}))};
}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/health')return json(res,200,{ok:true,app:'Visual Tutor'});
 if(u.pathname==='/visual')return send(res,200,'image/svg+xml',visualSVG(u.searchParams.get('label')||'Visual',u.searchParams.get('sub')||''));
 if(u.pathname==='/sample.mp4'){const f=path.join(__dirname,'public','sample.b64.txt');if(fs.existsSync(f)){const buf=Buffer.from(fs.readFileSync(f,'utf8'),'base64');res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':buf.length,'Accept-Ranges':'bytes'});return res.end(buf)}return send(res,404,'text/plain','no sample')}
 if(req.method==='POST'&&u.pathname==='/api/continue'){const b=await body(req);const email=String(b.email||'').trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return json(res,400,{error:'Enter a valid email'});
  let user=db.users[email],newCode=null;
  if(!user){user={email,code:code(),createdAt:new Date().toISOString()};db.users[email]=user;newCode=user.code}
  else if(b.code!==user.code)return json(res,401,{error:'Existing account: enter your access code',needsCode:true});
  const token=id();db.sessions[token]=email;save();return json(res,200,{token,email,accessCode:newCode,lessons:Object.values(db.lessons).filter(l=>l.owner===email)})}
 const user=auth(req);
 if(u.pathname==='/api/me')return json(res,200,user?{email:user.email,lessons:Object.values(db.lessons).filter(l=>l.owner===user.email)}:{email:null,lessons:[]});
 if(req.method==='POST'&&u.pathname==='/api/lessons'){if(!user)return json(res,401,{error:'Sign in first'});const b=await body(req);
  if(!String(b.prompt||'').trim())return json(res,400,{error:'Type what you want to learn'});
  const lesson={...makeLesson(b.prompt),owner:user.email};db.lessons[lesson.id]=lesson;save();return json(res,200,lesson)}
 if(req.method==='DELETE'&&u.pathname.startsWith('/api/lessons/')){if(!user)return json(res,401,{});const l=db.lessons[u.pathname.split('/')[3]];
  if(l&&l.owner===user.email)delete db.lessons[l.id];save();return json(res,200,{ok:true})}
 if(u.pathname==='/'||u.pathname==='/index.html')return send(res,200,'text/html',fs.readFileSync(path.join(__dirname,'public','index.html')));
 send(res,404,'text/plain','Not found');
});
server.listen(PORT,()=>console.log('Visual Tutor on '+PORT));
