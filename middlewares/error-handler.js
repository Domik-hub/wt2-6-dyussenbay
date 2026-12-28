module.exports = (err,req,res,next)=>{
  if(res.headersSent)return next(err)
  const table={
    '23505':[409,'Duplicate record.'],
    '23503':[err.unknownReference?400:409,err.unknownReference?'Unknown reference.':'Related records prevent this operation.'],
    '23001':[409,'Related records prevent this operation.'],
    '23514':[400,'A database constraint was violated.'],
    '22P02':[400,'Invalid input format.'],
    '22003':[400,'Number outside the valid range.'],
    '22001':[400,'Input is too long.']
  }
  const db=table[err.code]
  if(db) console.error('Database error',err.code,err.message)
  const status=db?db[0]:err.kind==='invalid'?400:err.status||500
  res.status(status)
  const api=/^\/api(\/|$)/i.test(req.path)
  if(status>=500) {
    console.error(err.stack)
    const message=status===502?'External API unavailable.':status===504?'External API timed out.':'Internal server error'
    return api?res.json({error:message}):res.render('error',{status,message})
  }
  const message=db?db[1]:err.type?'Invalid request body.':err.message
  if(api) {
    const error={404:'NotFound',409:'Conflict',405:'MethodNotAllowed'}[status]||'ValidationError'
    return res.json({error,message,details:err.errors})
  }
  if(res.locals.form&&[400,409].includes(status))return res.render(res.locals.form,{message,errors:err.errors||{}})
  res.render('error',{status,message})
}
