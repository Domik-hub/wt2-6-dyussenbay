// Optional student-friendly local PostgreSQL. No system service installed.
const fs=require('node:fs/promises')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const {Pool}=require('pg')
const root=path.resolve(__dirname,'..')
const state=path.join(root,'.local-db'),cluster=path.join(state,'postgres'),config=path.join(state,'connection.json')
const envFile=path.join(root,'.env')
const port=55432,appPort=3002
const win=process.platform==='win32'
const ctl=path.join(root,'node_modules','@embedded-postgres','windows-x64','native','bin','pg_ctl.exe')
const exists=async f=>{try{await fs.access(f);return true}catch{return false}}
const control=args=>execFileSync(ctl,args,{windowsHide:true,stdio:'ignore',timeout:60000})
async function main(){
 const action=process.argv[2]||'start'
 if(!win)throw new Error('Optional portable helper is for Windows. On Linux/macOS use your local PostgreSQL and .env.')
 if(action==='stop'){
   if(await exists(path.join(cluster,'postmaster.pid')))control(['-D',cluster,'-m','fast','-w','stop'])
   console.log('Local A3 PostgreSQL stopped.');return
 }
 if(action!=='start')throw new Error('Use start or stop.')
 const {default:EmbeddedPostgres}=await import('embedded-postgres')
 await fs.mkdir(state,{recursive:true})
 let settings
 if(await exists(config))settings=JSON.parse(await fs.readFile(config,'utf8'))
 else{
   if(await exists(envFile))throw new Error('Existing .env will not be overwritten. Use the configured database or move your own .env first.')
   if(await exists(path.join(cluster,'PG_VERSION')))throw new Error('Existing cluster without connection config; no changes made.')
   settings={password:randomUUID(),port,user:'travel_local',database:'travel_planner_a3'}
   await fs.writeFile(config,JSON.stringify(settings),{flag:'wx'})
 }
 const url='postgresql://'+settings.user+':'+settings.password+'@127.0.0.1:'+settings.port+'/'+settings.database
 if(await exists(envFile)){
   const current=require('dotenv').parse(await fs.readFile(envFile))
   if(current.DATABASE_URL!==url)throw new Error('Existing .env belongs to another database. No changes made.')
 }
 const pg=new EmbeddedPostgres({databaseDir:cluster,user:settings.user,password:settings.password,port:settings.port,persistent:true,autoRehydrateSymlinks:true,initdbFlags:['--encoding=UTF8','--locale=C'],onLog:()=>{},onError:()=>{}})
 if(!(await exists(path.join(cluster,'PG_VERSION'))))await pg.initialise()
 if(!(await exists(path.join(cluster,'postmaster.pid'))))control(['-D',cluster,'-l',path.join(state,'postgres.log'),'-o','-h 127.0.0.1 -p '+settings.port,'-w','start'])
 const admin=new Pool({host:'127.0.0.1',port:settings.port,user:settings.user,password:settings.password,database:'postgres'})
 try{
   const result=await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[settings.database])
   if(!result.rowCount)await admin.query('CREATE DATABASE travel_planner_a3')
 }finally{await admin.end()}
 if(!(await exists(envFile)))await fs.writeFile(envFile,'PORT='+appPort+'\nDATABASE_URL='+url+'\n',{flag:'wx'})
 console.log('Local A3 PostgreSQL ready. Run npm run db:setup, then npm start. Open http://localhost:'+appPort+'/trips.')
}
main().catch(error=>{console.error('Local database setup failed:',error.code||error.message);process.exitCode=1})
