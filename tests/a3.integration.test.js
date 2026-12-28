const test=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs/promises')
const os=require('node:os')
const net=require('node:net')
const http=require('node:http')
const {spawn,execFileSync}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {Pool}=require('pg')
const root=path.resolve(__dirname,'..')
function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})})}
function run(file,args,env){
  const child=spawn(process.execPath,[file,...args],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']})
  let output=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',b=>output+=b)
  child.result=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve({code,output}))})
  return child
}
async function request(base,method,url,body){
  const r=await fetch(base+url,{method,headers:body?{'content-type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,redirect:'manual'})
  const text=await r.text();let data
  try{data=JSON.parse(text)}catch{data=text}
  return {status:r.status,data,location:r.headers.get('location')}
}
async function waitServer(base){
  for(let i=0;i<80;i++){try{if((await fetch(base+'/')).ok)return}catch{} await new Promise(r=>setTimeout(r,125))}
  throw new Error('Server did not start.')
}
test('A3 actual PostgreSQL and npm start integration', { timeout:180000 },async t=>{
 const {default:EmbeddedPostgres}=await import('embedded-postgres')
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'travel-planner-a3-db-'))
 const port=await freePort(),apiPort=await freePort(),password=randomUUID()
 const pg=new EmbeddedPostgres({databaseDir:path.join(dir,'postgres'),user:'travel_test',password,port,persistent:true,autoRehydrateSymlinks:true,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1','-c','unix_socket_directories='],onLog:message=>console.log("PG:",message),onError:error=>console.error("PG error:",error)})
 let server,serverNoKey,db,pgStarted=false; const dataDir=path.join(dir,'postgres'); const windows=process.platform==='win32'; const pgCtl=path.join(root,'node_modules','@embedded-postgres','windows-x64','native','bin','pg_ctl.exe'); const ctl=args=>execFileSync(pgCtl,args,{windowsHide:true,stdio:'ignore',timeout:60000})
 let countryCalls=0
 const stub=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost')
  if(url.pathname.startsWith('/countries/codes.alpha_2/')){
    countryCalls++
    const code=url.pathname.split('/').pop()
    if(code==='FR'){res.writeHead(500);return res.end()}
    if(code==='DE'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{bad json')}
    if(code==='JP'){res.writeHead(404);return res.end()}
    if(code==='TR'){const timer=setTimeout(()=>res.end('{}'),6500);res.on('close',()=>clearTimeout(timer));return}
    res.setHeader('content-type','application/json');return res.end(JSON.stringify({data:{objects:[{codes:{alpha_2:'KZ'},names:{common:'Kazakhstan'},capitals:['Astana'],currencies:{KZT:{}},languages:[{name:{english:'Kazakh'}}],population:20000000,area:{kilometers:2724900}}]}}))
  }
  if(url.pathname==='/weather')return res.end(JSON.stringify({current:{temperature_2m:3.6,wind_speed_10m:15.2,weather_code:1}}))
  if(url.pathname==='/exchange/USD')return res.end(JSON.stringify({result:'success',rates:{KZT:500.25}}))
  res.writeHead(404);res.end()
 })
 await new Promise(resolve=>stub.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{
  if(server){server.kill('SIGTERM');await server.result}
  if(serverNoKey){serverNoKey.kill('SIGTERM');await serverNoKey.result}
  await new Promise(resolve=>stub.close(resolve))
  if(db)await db.end()
  if(windows){try{await fs.access(path.join(dataDir,'postmaster.pid'));ctl(['-D',dataDir,'-m','fast','-w','stop'])}catch(e){if(e.code!=='ENOENT')throw e}}else if(pgStarted)await pg.stop()
  // The unique temporary directory is retained for inspection; no existing database is touched.
 })
 await pg.initialise()
 if(windows){
   ctl(['-D',dataDir,'-l',path.join(dir,'server.log'),'-o','-h 127.0.0.1 -p '+port,'-w','start'])
   pgStarted=true
   const admin=new Pool({host:'127.0.0.1',port,user:'travel_test',password,database:'postgres'})
   try{await admin.query('CREATE DATABASE travel_a3_test')}finally{await admin.end()}
 }else{
   await pg.start();pgStarted=true
   await pg.createDatabase('travel_a3_test')
 }
 const dbUrl='postgresql://travel_test:'+password+'@127.0.0.1:'+port+'/travel_a3_test'
 const stubBase='http://127.0.0.1:'+stub.address().port
 const env={...process.env,DATABASE_URL:dbUrl,PORT:String(apiPort),COUNTRIES_API_URL:stubBase+'/countries',COUNTRIES_API_KEY:'fixture-only',WEATHER_API_URL:stubBase+'/weather',EXCHANGE_API_URL:stubBase+'/exchange'}
 // Test the actual npm scripts, not a parallel fake application.
 const npm=process.env.npm_execpath
 assert.ok(npm,'Run via npm test.')
 console.log('PostgreSQL started on isolated loopback port.');const setup=await run(npm,['run','db:setup'],env).result
 assert.equal(setup.code,0,setup.output)
 console.log('db:setup passed.');const setup2=await run(npm,['run','db:setup'],env).result
 assert.equal(setup2.code,0,setup2.output)
 db=new Pool({connectionString:dbUrl})
 const counts=await db.query('SELECT (SELECT COUNT(*) FROM trips)::int AS trips,(SELECT COUNT(*) FROM destinations)::int AS destinations,(SELECT COUNT(*) FROM trip_destinations)::int AS links')
 assert.deepEqual(counts.rows[0],{trips:10,destinations:8,links:11});console.log('Seed counts 10/8/11 verified.');
 // npm start runs node server.js; direct entry ensures the child can be stopped on Windows without orphaning npm.
 server=run(path.join(root,'server.js'),[],env)
 const base='http://127.0.0.1:'+apiPort
 await waitServer(base)
 const call=(m,u,b)=>request(base,m,u,b)
 let res=await call('GET','/api/trips?limit=2&page=2&status=planned&sort=budget&order=desc')
 assert.equal(res.status,200);assert.equal(res.data.data.length,2);assert.equal(res.data.meta.page,2);assert.ok(res.data.meta.total>=5)
 assert.equal((await call('GET','/api/trips?q=Damir')).data.data[0].title,'Damir Astana weekend')
 assert.equal((await call('GET','/api/trips?limit=51')).status,400)
 assert.equal((await call('GET','/api/trips?sort=title%3BDROP%20TABLE%20trips')).status,400)
 assert.equal((await call('GET','/api/trips?q=%27%20OR%201%3D1%20--')).data.meta.total,0)
 const seed=(await call('GET','/api/trips?q=Tokyo')).data.data[0]
 res=await call('GET','/api/trips/'+seed.id);assert.equal(res.status,200);assert.deepEqual(res.data.destinations.map(x=>x.name),['Tokyo','Osaka'])
 assert.equal((await call('GET','/api/trips/not-uuid')).status,400)
 assert.equal((await call('GET','/api/trips/'+randomUUID())).status,404)
 assert.equal((await call('GET','/trips')).status,200)
 assert.match((await call('GET','/trips/'+seed.id)).data,/Itinerary/)
 const body={title:'Integration trip',country:'KZ',startDate:'2027-10-01',endDate:'2027-10-03',budget:12345.67,status:'planned'}
 assert.equal((await call('POST','/api/trips',{...body,budget:-1})).status,400)
 res=await call('POST','/api/trips',body);assert.equal(res.status,201);const id=res.data.id;assert.equal(res.location,'/api/trips/'+id)
 assert.equal((await call('POST','/api/trips',body)).status,409)
 res=await call('PUT','/api/trips/'+id,{...body,title:'Edited integration trip',budget:22222.25});assert.equal(res.status,200);assert.equal(res.data.budget,22222.25)
 res=await call('POST','/api/trips/'+id+'/destinations',{name:'Test location',country:'KZ',visitOrder:1,nights:1,latitude:51.1,longitude:71.4})
 assert.equal(res.status,201);assert.ok(res.data.destinationId)
 const before=(await db.query('SELECT count(*)::int AS n FROM destinations')).rows[0].n
 res=await call('POST','/api/trips/'+id+'/destinations',{name:'Should Roll Back',country:'KZ',visitOrder:1,nights:1})
 assert.equal(res.status,409)
 assert.equal((await db.query('SELECT count(*)::int AS n FROM destinations')).rows[0].n,before)
 assert.equal((await db.query("SELECT count(*)::int AS n FROM destinations WHERE name='Should Roll Back'")).rows[0].n,0)
 assert.equal((await call('POST','/api/trips/'+id+'/destinations',{destinationId:randomUUID(),visitOrder:2,nights:1})).status,400)
 const list=await call('GET','/api/trips/'+id+'/destinations');assert.equal(list.data.length,1)
 assert.equal((await call('DELETE','/api/trips/'+id)).status,409)
 res=await call('GET','/api/reports/destinations?from=2027-01-01&to=2027-12-31');assert.equal(res.status,200);assert.ok(res.data.some(x=>x.name==='Test location'&&x.visits===1&&x.nights===1))
 assert.equal((await call('GET','/api/reports/destinations?from=bad')).status,400)
 res=await call('POST','/api/trips',{...body,title:'Disposable'});assert.equal(res.status,201)
 assert.equal((await call('DELETE','/api/trips/'+res.data.id)).status,204)
 assert.equal((await call('GET','/api/trips/'+res.data.id)).status,404)
 const beforeCalls=countryCalls
 res=await call('GET','/api/external/country?q=KZ');assert.equal(res.status,200);assert.equal(res.data.name,'Kazakhstan');assert.equal(res.data.populationDensity,7.3)
 assert.equal((await call('GET','/api/external/country?q=KZ')).status,200)
 assert.equal(countryCalls,beforeCalls+1)
 res=await call('GET','/api/trips/'+id+'?include=external');assert.equal(res.status,200);assert.equal(res.data.external.country.code,'KZ');assert.equal(res.data.external.weather.temperatureC,4);assert.equal(countryCalls,beforeCalls+1)
 assert.equal((await call('GET','/api/external/country?q=ZZ')).status,400)
 assert.equal((await call('GET','/api/external/country?q=JP')).status,404)
 assert.equal((await call('GET','/api/external/country?q=FR')).status,502)
 assert.equal((await call('GET','/api/external/country?q=DE')).status,502)
 assert.equal((await call('GET','/api/external/country?q=TR')).status,504)
 assert.equal((await call('GET','/api/external/weather?latitude=51&longitude=71')).data.temperatureC,4)
 assert.equal((await call('GET','/api/external/exchange?q=USD&amount=2')).data.convertedKZT,1000.5)
 // The required enrichment also works without any country API key.
 const noKeyPort=await freePort()
 serverNoKey=run(path.join(root,'server.js'),[],{...env,PORT:String(noKeyPort),COUNTRIES_API_KEY:''})
 const noKeyBase='http://127.0.0.1:'+noKeyPort
 await waitServer(noKeyBase)
 const noKey=await request(noKeyBase,'GET','/api/trips/'+id+'?include=external')
 assert.equal(noKey.status,200);assert.equal(noKey.data.external.weather.temperatureC,4);assert.equal(noKey.data.external.country,undefined)
 assert.equal((await request(noKeyBase,'GET','/api/external/country?q=KZ')).status,502)
 console.log('No-key weather enrichment + safe optional country 502 verified.')
 // Actual DB constraint rejection independently of app validation.
 await assert.rejects(db.query("UPDATE trips SET budget=-1 WHERE id=$1",[id]),e=>e.code==='23514')
 console.log('Verified: setup x2, 10/8/11 seed counts, SQL injection safely parameterized, EJS, all R5 APIs, rollback, report, cache and external 400/404/502/504.')
})
