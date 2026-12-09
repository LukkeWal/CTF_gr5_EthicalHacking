insert into routes (
  id,
  slug,
  title,
  description,
  is_published,
  updated_at
)
values (
  '11111111-1111-4111-8111-111111111113',
  'church-route',
  'Church Route',
  'Walking route past churches and religious sites in Groningen. (est 5.0 km)',
  true,
  now()
)
on conflict (id) do update
set
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  is_published = excluded.is_published,
  updated_at = now();

insert into checkpoints (
  id,
  title,
  lat,
  lng,
  arrival_radius_m,
  updated_at
)
values
  (
    '22222222-2222-4222-8222-222222222227',
    'Martinikerk',
    53.21933711517195,
    6.5680075341644315,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222228',
    'Sint-Jozefkathedraal',
    53.214683915292404,
    6.573080919635879,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222229',
    'Synagoge Groningen',
    53.2148052723575,
    6.5653004851796934,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222230',
    'Evangelisch-Lutherse Kerk',
    53.215673633000314,
    6.56594332083104,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222231',
    'Akerk (Der Aa-kerk)',
    53.21636873022809,
    6.561767407241018,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222232',
    'Doopsgezinde Kerk',
    53.219834923033666,
    6.5641369294327685,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222233',
    'Nieuwe Kerk',
    53.22299374605948,
    6.560751634023464,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222234',
    'Noorderkerk',
    53.22762165342209,
    6.557904709804023,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222235',
    'back to start',
    53.21933711517195,
    6.5680075341644315,
    25,
    now()
  )
on conflict (id) do update
set
  title = excluded.title,
  lat = excluded.lat,
  lng = excluded.lng,
  arrival_radius_m = excluded.arrival_radius_m,
  updated_at = now();

insert into route_checkpoints (
  id,
  route_id,
  checkpoint_id,
  sequence_no,
  updated_at
)
values
  (
    '33333333-3333-4333-8333-333333333337',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222227',
    1,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333338',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222228',
    2,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333339',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222229',
    3,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333340',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222230',
    4,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333341',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222231',
    5,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333342',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222232',
    6,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333343',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222233',
    7,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333344',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222234',
    8,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333345',
    '11111111-1111-4111-8111-111111111113',
    '22222222-2222-4222-8222-222222222235',
    9,
    now()
  )
on conflict (id) do update
set
  route_id = excluded.route_id,
  checkpoint_id = excluded.checkpoint_id,
  sequence_no = excluded.sequence_no,
  updated_at = now();

insert into checkpoint_content_blocks (
  id,
  checkpoint_id,
  sort_order,
  block_type,
  text_content,
  media_url,
  caption,
  updated_at
)
values
  (
    '44444444-4444-4444-8444-444444444461',
    '22222222-2222-4222-8222-222222222227',
    1,
    'text',
    'Originally built around 1230, this landmark is defined by its Brick Gothic architecture and its 15th-century tower. Historically Catholic, it became a Protestant church during the Reformation. Today, it serves both as an active place of worship on Sundays and as a premier venue for exhibitions, dinners, and concerts. The church is generally open to tourists from March through October, daily between 11:00 and 17:00 (Sundays from 12:00), for a EUR 3 entry fee. More information can be found on the [website](https://martinikerk.nl/bezoek/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444462',
    '22222222-2222-4222-8222-222222222228',
    1,
    'text',
    'Completed in 1886, this cathedral is an example of Neo-Gothic architecture designed by Pierre Cuypers. It is an active Roman Catholic cathedral used daily for holy mass, community gatherings, and spiritual services. The building is publicly accessible during scheduled daily mass times (usually midday and Sundays), while its dedicated daytime prayer chapel is open daily from 9:00 to 16:00. More information can be found on the [website](https://stmartinusparochie.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444463',
    '22222222-2222-4222-8222-222222222229',
    1,
    'text',
    'Built in 1906, this synagogue features a Moorish Revival style, highlighted by geometric brickwork and horseshoe arches. Historically built for the Jewish community, the building functions today primarily as a museum and cultural center dedicated to Jewish history, though it is still used by the local community for religious services on special occasions. It is open to the public from Tuesday through Friday, as well as Sundays, from 13:00 to 17:00. More information can be found on the [website](https://www.synagogegroningen.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444464',
    '22222222-2222-4222-8222-222222222230',
    1,
    'text',
    'Constructed in 1696, this building is a Neoclassical hidden church (schuilkerk) built behind city street facades because Lutherans were historically restricted from building visible houses of worship. Dedicated to the Lutheran (Protestant) faith, it is still used today for regular religious services while also opening its doors as a venue for classical music concerts. The church can be accessed during Sunday morning services or when hosting public classical music events throughout the year. More information can be found on the [website](https://www.elgg.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444465',
    '22222222-2222-4222-8222-222222222231',
    1,
    'text',
    'Dating back to the 13th century, this Brick Gothic church is known for its recognizable, yellow Baroque spire added in the early 18th century. Originally a Catholic church dedicated to fishermen and later a Protestant house of worship, it no longer holds regular congregations and functions as a cultural event space for festivals, markets, and art displays. It is frequently open during the summer months from Tuesday to Saturday (10:00-16:00) and Sundays (12:00-16:00) for a EUR 2 admission fee, though hours shift based on hosted events. More information can be found on the [website](https://akerk.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444466',
    '22222222-2222-4222-8222-222222222232',
    1,
    'text',
    'Built in 1815, this is a Neoclassical hidden church built completely out of public sight behind a row of residential houses. It serves the Mennonite (Doopsgezind) community, remaining an active, peaceful house of worship centered around themes of peace and community. The building is accessible to the public during Sunday morning services, open-monument days, or special church events. More information can be found on the [Doopsgezinde Gemeente Groningen website](https://doopsgezindengroningen.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444467',
    '22222222-2222-4222-8222-222222222233',
    1,
    'text',
    'Completed in 1664, this is an early Dutch Baroque church built with a distinctive symmetric, Greek-cross floor plan. As the city''s first purpose-designed Protestant church built after the Reformation, it remains fully active today for weekly worship, neighborhood gatherings, and classical organ recitals. Visitors can access the church during Sunday services or step into the historic, peaceful surrounding graveyard during the day. More information can be found on the [website](https://nieuwekerkgroningen.nl/).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444468',
    '22222222-2222-4222-8222-222222222234',
    1,
    'text',
    'Built in 1920, this church is an example of Amsterdam School Expressionism, built using geometric brick forms by architects Jan Kuiler and Lucas Drewes. Originally constructed for Reformed Protestant worship, the building has been completely repurposed and currently serves as an indoor sports and activity hall for the local neighborhood. The interior is generally accessed by participating in or viewing local sports clubs and community programs scheduled inside. Because it is no longer an active church, historical building information is maintained on the [Groninger Archieven monument website](https://www.groningerarchieven.nl/).',
    null,
    null,
    now()
  )
on conflict (id) do update
set
  checkpoint_id = excluded.checkpoint_id,
  sort_order = excluded.sort_order,
  block_type = excluded.block_type,
  text_content = excluded.text_content,
  media_url = excluded.media_url,
  caption = excluded.caption,
  updated_at = now();
