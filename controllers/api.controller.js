const schema=require('../lib/schema')
const fail=(status,message)=>Object.assign(new Error(message),{status})
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const validId=id=>{if(!uuid.test(id))throw fail(400,'Invalid UUID.');return id}
exports.list=async(req,res)=>{
  const {rows,total,filters}=await req.app.locals.trips.list(req.query,true)
  res.json({data:rows,meta:{page:filters.page,limit:filters.limit,total}})
}
exports.detail=async(req,res)=>{
  const trip=await req.app.locals.trips.find(validId(req.params.id))
  if(!trip)throw fail(404,'Trip not found.')
  if(req.query.include!==undefined && req.query.include!=='external')throw fail(400,'Unknown include option.')
  if(req.query.include==='external'){
    const external=req.app.locals.external
    const destination=trip.destinations.find(d=>Number.isFinite(d.latitude)&&Number.isFinite(d.longitude))
    trip.external={weather:destination?{destination:destination.name,...await external.weather(String(destination.latitude),String(destination.longitude))}:null}
    if(external.countryConfigured())trip.external.country=await external.country(trip.country)
  }
  res.json(trip)
}
exports.create=async(req,res)=>{
  const trip=await req.app.locals.trips.create(req.values)
  res.location('/api/trips/'+trip.id).status(201).json(trip)
}
exports.update=async(req,res)=>{
  const trip=await req.app.locals.trips.update(validId(req.params.id),req.values)
  if(!trip)throw fail(404,'Trip not found.')
  res.json(trip)
}
exports.remove=async(req,res)=>{
  const trip=await req.app.locals.trips.remove(validId(req.params.id))
  if(!trip)throw fail(404,'Trip not found.')
  res.sendStatus(204)
}
exports.children=async(req,res)=>{
  const id=validId(req.params.id)
  const trip=await req.app.locals.trips.find(id)
  if(!trip)throw fail(404,'Trip not found.')
  res.json(trip.destinations)
}
exports.addChild=async(req,res)=>{
  const id=validId(req.params.id)
  const data={...req.values}
  if(data.destinationId) {
    validId(data.destinationId)
    if(data.name || data.country || data.latitude!=='' || data.longitude!=='')throw fail(400,'Use either destinationId or new destination fields.')
  } else {
    if(!data.name||!data.country)throw fail(400,'Name and country are required for a new destination.')
    data.latitude=data.latitude===''?null:data.latitude
    data.longitude=data.longitude===''?null:data.longitude
    if((data.latitude===null)!==(data.longitude===null))throw fail(400,'Provide both coordinates or neither.')
  }
  try {
    const created=await req.app.locals.destinations.add(id,data)
    res.status(201).json(created)
  } catch(error) { if(error.code==='23503')error.unknownReference=true; throw error }
}
function date(value){
  if(value===undefined)return null
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))throw fail(400,'Invalid date range.')
  const d=new Date(value)
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw fail(400,'Invalid date range.')
  return value
}
exports.report=async(req,res)=>{
  const from=date(req.query.from),to=date(req.query.to)
  if(from&&to&&to<from)throw fail(400,'End date cannot be before start date.')
  res.json(await req.app.locals.destinations.report(from,to))
}
exports.country=async(req,res)=>res.json(await req.app.locals.external.country(req.query.q))
exports.weather=async(req,res)=>res.json(await req.app.locals.external.weather(req.query.latitude,req.query.longitude))
exports.exchange=async(req,res)=>res.json(await req.app.locals.external.exchange(req.query.q,req.query.amount))
