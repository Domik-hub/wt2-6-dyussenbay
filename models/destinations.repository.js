const fail = (status,message) => Object.assign(new Error(message), { status })
module.exports = pool => ({
  async list(tripId) {
    const result = await pool.query(`SELECT td.id, d.id AS "destinationId",d.name,d.country,d.latitude,d.longitude,td.visit_order AS "visitOrder",td.nights
      FROM trip_destinations td JOIN destinations d ON d.id=td.destination_id WHERE td.trip_id=$1 ORDER BY td.visit_order`,[tripId])
    return result.rows
  },
  async add(tripId,data) {
    const db = await pool.connect()
    try {
      await db.query('BEGIN')
      const parent = await db.query('SELECT country FROM trips WHERE id=$1 FOR UPDATE',[tripId])
      if (!parent.rowCount) throw fail(404,'Trip not found.')
      let dest
      if (data.destinationId) {
        const result = await db.query('SELECT id,name,country,latitude,longitude FROM destinations WHERE id=$1',[data.destinationId])
        dest = result.rows[0]
        if (!dest) throw fail(400,'Unknown destination.')
      } else {
        const result = await db.query('INSERT INTO destinations(name,country,latitude,longitude) VALUES($1,$2,$3,$4) RETURNING id,name,country,latitude,longitude',
          [data.name,data.country,data.latitude,data.longitude])
        dest = result.rows[0]
      }
      if (dest.country !== parent.rows[0].country) throw fail(400,'Destination must be in the trip country.')
      const linked = await db.query('INSERT INTO trip_destinations(trip_id,destination_id,visit_order,nights) VALUES($1,$2,$3,$4) RETURNING id,visit_order AS "visitOrder",nights',[tripId,dest.id,data.visitOrder,data.nights])
      await db.query('COMMIT')
      return { ...linked.rows[0], destinationId:dest.id, name:dest.name, country:dest.country, latitude:dest.latitude, longitude:dest.longitude }
    } catch (error) {
      await db.query('ROLLBACK')
      throw error
    } finally { db.release() }
  },
  async report(from,to) {
    const r = await pool.query(`SELECT d.id,d.name,d.country,COUNT(td.id)::int AS visits,COALESCE(SUM(td.nights),0)::int AS nights
      FROM destinations d JOIN trip_destinations td ON d.id=td.destination_id JOIN trips t ON t.id=td.trip_id
      WHERE ($1::date IS NULL OR t.start_date >= $1::date) AND ($2::date IS NULL OR t.start_date <= $2::date)
      GROUP BY d.id,d.name,d.country ORDER BY visits DESC,d.name`,[from,to])
    return r.rows
  }
})
