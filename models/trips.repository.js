const fields = 'id, title, country, start_date::text AS "startDate", end_date::text AS "endDate", budget::float8 AS budget, status, created_at AS "createdAt", updated_at AS "updatedAt"'
const sortColumns = { startDate:'start_date', endDate:'end_date', budget:'budget', title:'title', country:'country' }
const row = r => r && ({ ...r, createdAt: new Date(r.createdAt).toISOString(), updatedAt: new Date(r.updatedAt).toISOString() })
module.exports = pool => ({
  async list(filters, paginate = true) {
    const { q, status, sort, order, page, limit } = filters
    const column = sortColumns[sort]
    if (!column || !['asc','desc'].includes(order)) throw new Error('Invalid sort')
    const params = [q.trim(), status]
    const where = "WHERE (strpos(lower(title),lower($1)) > 0 OR strpos(lower(country),lower($1)) > 0 OR $1 = '') AND ($2 = '' OR status = $2)"
    const count = await pool.query('SELECT COUNT(*)::int AS total FROM trips ' + where, params)
    const suffix = paginate ? ' LIMIT $3 OFFSET $4' : ''
    if (paginate) params.push(limit, (page - 1) * limit)
    const result = await pool.query('SELECT ' + fields + ' FROM trips ' + where + ' ORDER BY ' + column + ' ' + order.toUpperCase() + ', id' + suffix, params)
    return { rows: result.rows.map(row), total: count.rows[0].total }
  },
  async find(id) {
    const result = await pool.query(`SELECT t.id,t.title,t.country,t.start_date::text AS "startDate",t.end_date::text AS "endDate",t.budget::float8 AS budget,t.status,t.created_at AS "createdAt",t.updated_at AS "updatedAt",
      COALESCE(jsonb_agg(jsonb_build_object('id',td.id,'destinationId',d.id,'name',d.name,'country',d.country,'latitude',d.latitude,'longitude',d.longitude,'visitOrder',td.visit_order,'nights',td.nights) ORDER BY td.visit_order) FILTER (WHERE td.id IS NOT NULL),'[]'::jsonb) AS destinations
      FROM trips t LEFT JOIN trip_destinations td ON t.id=td.trip_id LEFT JOIN destinations d ON td.destination_id=d.id
      WHERE t.id=$1 GROUP BY t.id`, [id])
    return row(result.rows[0])
  },
  async insert(data) {
    const result = await pool.query('INSERT INTO trips(title,country,start_date,end_date,budget,status) VALUES($1,$2,$3,$4,$5,$6) RETURNING ' + fields,
      [data.title,data.country,data.startDate,data.endDate,data.budget,data.status])
    return row(result.rows[0])
  },
  async replace(id,data) {
    const result = await pool.query('UPDATE trips SET title=$2,country=$3,start_date=$4,end_date=$5,budget=$6,status=$7,updated_at=now() WHERE id=$1 RETURNING '+fields,
      [id,data.title,data.country,data.startDate,data.endDate,data.budget,data.status])
    return row(result.rows[0])
  },
  async remove(id) {
    const result = await pool.query('DELETE FROM trips WHERE id=$1 RETURNING id',[id])
    return result.rows[0]
  }
})
