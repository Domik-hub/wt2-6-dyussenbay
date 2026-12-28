INSERT INTO trips(title,country,start_date,end_date,budget,status) VALUES
('Damir Astana weekend','KZ','2027-01-10','2027-01-12',45000,'planned'),
('Almaty mountains','KZ','2027-02-10','2027-02-15',90000,'planned'),
('Atyrau family visit','KZ','2027-03-01','2027-03-06',65000,'ongoing'),
('Tokyo spring','JP','2027-04-01','2027-04-10',450000,'planned'),
('Paris museums','FR','2027-05-05','2027-05-09',350000,'planned'),
('Istanbul city break','TR','2027-06-10','2027-06-15',240000,'planned'),
('Osaka food tour','JP','2027-07-01','2027-07-06',250000,'planned'),
('Astana summer','KZ','2027-08-01','2027-08-04',50000,'planned'),
('Berlin city tour','DE','2026-10-01','2026-10-06',280000,'done'),
('Almaty day trip','KZ','2026-11-10','2026-11-10',12000,'done')
ON CONFLICT(title,country,start_date) DO NOTHING;
INSERT INTO destinations(name,country,latitude,longitude) VALUES
('Astana','KZ',51.1694,71.4491),('Almaty','KZ',43.2389,76.8897),
('Atyrau','KZ',47.0945,51.9238),('Tokyo','JP',35.6762,139.6503),
('Paris','FR',48.8566,2.3522),('Istanbul','TR',41.0082,28.9784),
('Osaka','JP',34.6937,135.5023),('Berlin','DE',52.52,13.405)
ON CONFLICT(name,country) DO NOTHING;
INSERT INTO trip_destinations(trip_id,destination_id,visit_order,nights)
SELECT t.id,d.id,v.visit_order,v.nights FROM (VALUES
('Damir Astana weekend','KZ','2027-01-10','Astana',1,2),
('Almaty mountains','KZ','2027-02-10','Almaty',1,5),
('Atyrau family visit','KZ','2027-03-01','Atyrau',1,4),
('Tokyo spring','JP','2027-04-01','Tokyo',1,5),('Tokyo spring','JP','2027-04-01','Osaka',2,4),
('Paris museums','FR','2027-05-05','Paris',1,4),('Istanbul city break','TR','2027-06-10','Istanbul',1,5),
('Osaka food tour','JP','2027-07-01','Osaka',1,5),('Astana summer','KZ','2027-08-01','Astana',1,3),
('Berlin city tour','DE','2026-10-01','Berlin',1,5),('Almaty day trip','KZ','2026-11-10','Almaty',1,0)
) AS v(title,country,start_date,name,visit_order,nights)
JOIN trips t ON t.title=v.title AND t.country=v.country AND t.start_date=v.start_date::date
JOIN destinations d ON d.name=v.name AND d.country=t.country
ON CONFLICT DO NOTHING;
