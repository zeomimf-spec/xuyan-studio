'use strict'
;(()=>{
if(window!==top)return
const root=document.getElementById('root'),notice=document.getElementById('notice'),clock=document.getElementById('clock'),exit=document.getElementById('exit')
const url='https://zeomimf-spec.github.io/xuyan-studio/owner.html'
const hex=buffer=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('')
const check=n=>String(parseInt(n.slice(0,8),16)%1000000).padStart(6,'0')
let epoch=0,token='',tick,serial=0
function add(p,t,s=''){const e=document.createElement(t);e.textContent=s;p.append(e);return e}
function btn(p,s,f){const b=add(p,'button',s);b.onclick=async()=>{b.disabled=true;notice.textContent='';try{await f(b)}catch(e){notice.textContent=e.message}finally{b.disabled=false}};return b}
function clear(){
 epoch++;serial++;clearInterval(tick);clock.textContent=notice.textContent='';exit.hidden=true;root.replaceChildren()
 if(token){call('end').catch(()=>{});token=''}
}
function finish(){clear();const a=add(root,'article');add(a,'h2','管理会话已结束');btn(a,'重新扫码',start)}
exit.onclick=finish
window.addEventListener('pagehide',clear)
window.addEventListener('pageshow',e=>{if(e.persisted)finish()})
async function call(op,data={}){
 const r=await fetch('https://detailed-anglerfish-d4bhe6156a06-1307051195.ap-shanghai.app.tcloudbase.com/api/identity',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',keepalive:op==='end',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'owner.'+op,token,...data})})
 if(!r.ok)throw Error('服务暂时不可用，请重试')
 const v=await r.json()
 if(v.error){if(v.expired&&token&&op!=='end')finish();throw Error(v.error==='账号或密码不正确'?'管理服务尚未启用':v.error)}
 return v
}
function code(p,link){
 const qr=new QRCode(-1,0);qr.addData(link);qr.make()
 const c=add(p,'canvas'),n=qr.getModuleCount(),ctx=c.getContext('2d')
 c.width=c.height=(n+8)*8;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#112146'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8)
}
async function start(){
 clear();const id=epoch,a=add(root,'article')
 add(a,'h2','管理员登录')
 const status=add(a,'p','正在获取登录码…')
 try{
  const {nonce,proof}=await call('start')
  if(epoch!==id)return
  if(!nonce||!proof)throw Error('管理服务尚未启用')
  status.textContent='用已绑定手机的系统相机扫码，在原浏览器确认。'
  code(a,url+'#'+nonce);add(a,'strong',check(nonce))
  const due=Date.now()+90000
  while(epoch===id){
   if(Date.now()>=due)throw Error('登录码已失效')
   clock.textContent=Math.ceil((due-Date.now())/1000)+' 秒内有效'
   await new Promise(r=>setTimeout(r,2000))
   if(epoch!==id)return
   const v=await call('poll',{nonce,proof})
   if(epoch!==id)return
   if(v.token){
    token=v.token;root.replaceChildren();exit.hidden=false
    const end=Date.now()+300000
    const timer=()=>{const n=Math.ceil((end-Date.now())/1000);if(n<=0)return finish();clock.textContent='只读 · '+n+' 秒后退出'}
    timer();tick=setInterval(timer,1000);await dashboard(id);return
   }
  }
 }catch(e){
  if(epoch!==id)return
  if(token)return finish()
  a.replaceChildren();clock.textContent='';add(a,'h2',e.message);btn(a,'重试',start)
  btn(a,'首次绑定',()=>{a.replaceChildren();add(a,'h2','绑定管理员手机');code(a,url+'#bind');add(a,'p','用自己的手机相机扫码，在手机上生成密钥。只有腾讯云控制台配置的公钥生效。');btn(a,'已配置，重新扫码',start)})
 }
}
function dbKey(create){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('zhiling-owner-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('device')
  req.onerror=()=>reject(Error('无法使用本机存储'))
  req.onsuccess=async()=>{
   const db=req.result
   const read=db.transaction('device').objectStore('device').get('signer')
   read.onerror=()=>reject(Error('无法读取本机密钥'))
   read.onsuccess=async()=>{
    try{
     if(read.result||!create)return resolve(read.result)
     const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
     const tx=db.transaction('device','readwrite')
     tx.objectStore('device').add(pair,'signer')
     tx.oncomplete=()=>resolve(pair);tx.onabort=()=>reject(Error('保存失败，请刷新重试'))
    }catch(e){reject(e)}
   }
  }
 })
}
function phone(n){
 const a=add(root,'article')
 if(n==='bind'){
  add(a,'h2','绑定这台手机');add(a,'p','请使用常用浏览器，避免无痕模式。清除网站数据或换机后需要重新绑定。')
  btn(a,'生成或查看本机公钥',async b=>{
   const pair=await dbKey(true),v=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki',pair.publicKey))))
   b.remove();add(a,'p','将公钥填入账号云函数环境变量 ZL_OWNER_KEY，仅在腾讯云控制台完成绑定。')
   const field=add(a,'textarea');field.value=v;field.readOnly=true
   btn(a,'复制公钥',async b=>{await navigator.clipboard.writeText(v);b.textContent='已复制'})
  });return
 }
 add(a,'h2','确认电脑登录');add(a,'strong',check(n));add(a,'p','仅当你本人在智灵伴析发起登录，且电脑核对码一致时确认。电脑将可查看所有账号的项目、访谈原文、档案与会话，5 分钟后退出。')
 btn(a,'取消',()=>{a.textContent='已取消，请关闭此页。'})
 btn(a,'确认登录',async()=>{
  const id=epoch,pair=await dbKey(false)
  if(!pair)throw Error('当前浏览器没有绑定，请用原手机浏览器扫码。')
  const signature=hex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode('zhiling:owner:v1:'+n)))
  if(id!==epoch||!a.querySelector('button'))return
  const result=await call('confirm',{nonce:n,signature})
  a.textContent=result.ok?'已确认，请回到电脑查看。':'未授权'
 }).className='active'
}
async function dashboard(id){
 const panel=add(root,'div');panel.id='panel'
 const list=add(panel,'aside'),content=add(panel,'section')
 add(list,'h3','云端账号');add(content,'h3','选择账号查看详情');add(content,'p','部分旧账号在下次登录后显示登录名。访客数据仅保存在本机。')
 async function load(after=''){
  const r=await call('list',{after})
  if(id!==epoch)return
  if(!r.accounts.length)add(list,'p','暂无账号')
  for(const user of r.accounts){
   const title=user.name||'账号 · '+user.id.slice(-8)
   btn(list,title,async button=>{
    const request=++serial
    list.querySelectorAll('button').forEach(b=>b.className='')
    button.className='active';content.textContent='正在读取…'
    const d=await call('detail',{id:user.id})
    if(id!==epoch||request!==serial)return
    content.replaceChildren();add(content,'h3',title);add(content,'small',[d.who,d.job].filter(Boolean).join(' · ')||'暂无个人信息')
    const nav=add(content,'nav'),body=add(content,'div')
    function item(title,value){const e=add(body,'details');add(e,'summary',title);add(e,'p',value||'未填写')}
    const tabs=[
     ['项目',()=>d.projects.forEach(x=>item((x.archived?'已归档 · ':'')+(x.name||'未命名项目'),[x.phase,x.goal].filter(Boolean).join('\n')))],
     ['访谈原文',()=>d.interviews.forEach(x=>item([x.project,x.title||'访谈'].filter(Boolean).join(' · '),x.raw))],
     ['个人档案',()=>d.fields.forEach((v,i)=>{if(v)add(body,'p',['称呼','基本信息','兴趣爱好','工作习惯','日常安排','其他备忘'][i]+'　'+v)})],
     ['会话',()=>d.turns.forEach(x=>add(body,'p',(x.at?new Date(x.at).toLocaleString()+'\n':'')+'用户　'+x.q+'\n灵析　'+x.a))]
    ]
    for(const [label,render] of tabs)btn(nav,label,b=>{nav.querySelectorAll('button').forEach(e=>e.className='');b.className='active';body.replaceChildren();render();if(!body.childElementCount)add(body,'p','暂无记录')})
    nav.firstChild.click()
   })
  }
  if(r.next)btn(list,'加载更多',async b=>{await load(r.next);b.remove()})
 }
 await load()
}
const fragment=location.hash.slice(1)
if(fragment==='bind'||/^[a-f0-9]{64}$/.test(fragment))phone(fragment);else start()
})()
