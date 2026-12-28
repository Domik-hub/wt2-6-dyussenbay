const { trips } = require('../lib/schema')
const sorts = ['startDate','endDate','budget','title','country']
const invalid = (message, errors) => { throw Object.assign(new Error(message), { kind:'invalid', errors }) }
function checkDates(t) { if(t.endDate < t.startDate) invalid('Check the travel dates.',{endDate:'Return cannot precede departure.'}) }
function integer(value,max) {
  if(typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value)>max) invalid('Invalid page or limit.')
  return Number(value)
}
function readFilters(query) {
  for(const v of Object.values(query)) if(typeof v!=='string') invalid('Use each filter once.')
  const { q='',status='',sort='startDate',order='asc' }=query
  if(!sorts.includes(sort)) invalid('Unknown sort field.')
  if(!['asc','desc'].includes(order)) invalid('Order must be asc or desc.')
  if(status && !trips.status.options.includes(status)) invalid('Unknown trip status.')
  if(q.length>200) invalid('Search is too long.')
  return {q,status,sort,order,page:integer(query.page??'1',1000000),limit:integer(query.limit??'4',50)}
}
module.exports = repository => ({
  async list(query,paginate=true) { const filters=readFilters(query); return {...await repository.list(filters,paginate),filters} },
  find: repository.find,
  create(data) { checkDates(data); return repository.insert(data) },
  update(id,data) { checkDates(data); return repository.replace(id,data) },
  remove:repository.remove, sorts
})
