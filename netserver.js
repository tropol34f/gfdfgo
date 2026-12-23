// Khrushchevki-85: LAN room server (no dependencies). WebSocket (RFC 6455) + UDP discovery.
const http=require('http'),crypto=require('crypto'),dgram=require('dgram'),os=require('os');
const GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11',DPORT=41985,WPORT=41986;
function ifaces(){const out=[];const n=os.networkInterfaces();for(const k in n)for(const a of n[k]||[])if(a.family==='IPv4'&&!a.internal){const ip=a.address.split('.').map(Number),m=a.netmask.split('.').map(Number);out.push({name:k,ip:a.address,bc:ip.map((v,i)=>(v&m[i])|(~m[i]&255)).join('.')})}return out}
function enc(str,op){const b=Buffer.from(str),n=b.length;let h;if(n<126)h=Buffer.from([0x80|(op||1),n]);else if(n<65536){h=Buffer.alloc(4);h[0]=0x80|(op||1);h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x80|(op||1);h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}return Buffer.concat([h,b])}
function startServer(opt){return new Promise((resolve,reject)=>{
 const room={name:String(opt.name||'Комната').slice(0,24),pass:String(opt.pass||''),max:Math.max(2,Math.min(8,opt.max|0||4)),clients:new Map(),nid:1,hostId:0,cfg:{season:0,pvp:0}};
 const srv=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});r.end('Khrushchevki-85 room: '+room.name)});
 const send=(c,o)=>{try{if(!c.sock.destroyed)c.sock.write(enc(JSON.stringify(o)))}catch(e){}},bcast=(o,except)=>{for(const c of room.clients.values())if(c!==except&&c.joined)send(c,o)};
 const names=()=>[...room.clients.values()].filter(c=>c.joined).map(c=>({id:c.id,name:c.name,o:c.o}));
 const drop=c=>{if(!room.clients.has(c.id))return;room.clients.delete(c.id);try{c.sock.destroy()}catch(e){}if(c.joined)bcast({t:'leave',id:c.id,name:c.name})};
 const onMsg=(c,txt)=>{let m;try{m=JSON.parse(txt)}catch(e){return}
  if(!c.joined){if(m.t!=='join')return;const nm=String(m.name||'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,16)||'Игрок';
   if(room.pass&&String(m.pass||'')!==room.pass){send(c,{t:'err',m:'Неверный пароль'});setTimeout(()=>drop(c),100);return}
   if([...room.clients.values()].filter(x=>x.joined).length>=room.max){send(c,{t:'err',m:'Комната заполнена'});setTimeout(()=>drop(c),100);return}
   let n2=nm,k=2;while([...room.clients.values()].some(x=>x.joined&&x.name===n2))n2=nm.slice(0,13)+' '+(k++);
   c.name=n2;c.joined=true;c.o=m.o||null;if(!room.hostId)room.hostId=c.id;send(c,{t:'welcome',id:c.id,name:n2,room:room.name,max:room.max,host:room.hostId,cfg:room.cfg,players:names().filter(x=>x.id!==c.id)});bcast({t:'join',id:c.id,name:n2,o:c.o},c);return}
  if(m.t==='s'||m.t==='e'||m.t==='hit'||m.t==='cfg'){if(m.t==='cfg'){if(c.id!==room.hostId)return;room.cfg=Object.assign(room.cfg,m.v||{})}m.id=c.id;if(m.o)c.o=m.o;if(m.to){const x=room.clients.get(m.to);if(x&&x.joined)send(x,m)}else bcast(m,c)}else if(m.t==='chat'){bcast({t:'chat',id:c.id,name:c.name,m:String(m.m||'').slice(0,120)})}};
 srv.on('upgrade',(req,sock)=>{const key=req.headers['sec-websocket-key'];if(!key||String(req.headers.upgrade).toLowerCase()!=='websocket'){sock.destroy();return}
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(key+GUID).digest('base64')+'\r\n\r\n');
  sock.setNoDelay(true);const c={sock,id:room.nid++,joined:false,name:'',buf:Buffer.alloc(0),frag:null,alive:Date.now()};room.clients.set(c.id,c);
  sock.on('data',d=>{c.buf=Buffer.concat([c.buf,d]);if(c.buf.length>200000){drop(c);return}
   for(;;){const b=c.buf;if(b.length<2)break;const op=b[0]&15,fin=b[0]&128,mk=b[1]&128;let len=b[1]&127,off=2;
    if(len===126){if(b.length<4)break;len=b.readUInt16BE(2);off=4}else if(len===127){if(b.length<10)break;len=Number(b.readBigUInt64BE(2));off=10}
    if(len>65536){drop(c);return}const need=off+(mk?4:0)+len;if(b.length<need)break;let pl=b.slice(off+(mk?4:0),need);
    if(mk){const m=b.slice(off,off+4);pl=Buffer.from(pl);for(let i=0;i<pl.length;i++)pl[i]^=m[i&3]}c.buf=b.slice(need);c.alive=Date.now();
    if(op===8){drop(c);return}if(op===9){try{sock.write(enc(pl.toString(),10))}catch(e){}continue}if(op===10)continue;
    if(op===1||op===0){c.frag=op===1?[pl]:(c.frag||[]).concat([pl]);if(fin){const t=Buffer.concat(c.frag).toString('utf8');c.frag=null;onMsg(c,t)}}}});
  sock.on('close',()=>drop(c));sock.on('error',()=>drop(c))});
 const timer=setInterval(()=>{const now=Date.now();for(const c of [...room.clients.values()]){if(now-c.alive>60000){drop(c);continue}try{c.sock.write(enc('',9))}catch(e){}}},15000);
 let udp=null;const stopUdp=()=>{try{udp&&udp.close()}catch(e){}};
 const listen=port=>{srv.once('error',e=>{if(e.code==='EADDRINUSE'&&port<WPORT+20)listen(port+1);else reject(e)});srv.listen(port,'0.0.0.0',()=>{
  try{udp=dgram.createSocket({type:'udp4',reuseAddr:true});udp.on('error',()=>{});udp.on('message',(msg,ri)=>{let q;try{q=JSON.parse(msg.toString())}catch(e){return}if(q&&q.q==='k85'&&(!q.name||String(q.name).toLowerCase()===room.name.toLowerCase()||q.name==='*')){const r=Buffer.from(JSON.stringify({a:'k85',name:room.name,port,players:[...room.clients.values()].filter(c=>c.joined).length,max:room.max,pass:room.pass?1:0}));udp.send(r,ri.port,ri.address)}});udp.bind(DPORT,'0.0.0.0')}catch(e){}
  resolve({port,ips:ifaces().map(x=>x.ip),room,count:()=>[...room.clients.values()].filter(c=>c.joined).length,close:()=>{clearInterval(timer);stopUdp();for(const c of room.clients.values())try{c.sock.destroy()}catch(e){}room.clients.clear();srv.close()}})})};
 listen(opt.port||WPORT)})}
function discover(name,ms,extra){return new Promise(res=>{const found=new Map(),s=dgram.createSocket({type:'udp4',reuseAddr:true});s.on('error',()=>{});
 s.on('message',(m,ri)=>{try{const a=JSON.parse(m.toString());if(a&&a.a==='k85')found.set(ri.address+':'+a.port,{ip:ri.address,port:a.port,name:a.name,players:a.players,max:a.max,pass:a.pass})}catch(e){}});
 s.bind(0,()=>{try{s.setBroadcast(true)}catch(e){}const q=Buffer.from(JSON.stringify({q:'k85',name:name||'*'}));const tg=['255.255.255.255','127.0.0.1',...ifaces().map(x=>x.bc),...(extra||[])];
  const shot=()=>{for(const t of tg)try{s.send(q,DPORT,t)}catch(e){}};shot();setTimeout(shot,500);setTimeout(shot,1100)});
 setTimeout(()=>{try{s.close()}catch(e){}res([...found.values()])},ms||2000)})}
module.exports={startServer,discover,ifaces,DPORT,WPORT};
