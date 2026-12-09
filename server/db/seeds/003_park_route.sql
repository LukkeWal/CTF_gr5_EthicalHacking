insert into routes (
  id,
  slug,
  title,
  description,
  is_published,
  updated_at
)
values (
  '11111111-1111-4111-8111-111111111114',
  'park-route',
  'Park Route',
  'Walking route through historic parks and urban green spaces in Groningen. (est 9.9 km)',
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
    '22222222-2222-4222-8222-222222222236',
    'Martini Cemetery',
    53.22048,
    6.56858,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222237',
    'Prinsentuin',
    53.221472,
    6.568222,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222238',
    'Oosterpark',
    53.22794,
    6.58091,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222239',
    'Pioenpark',
    53.22639,
    6.58676,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222240',
    'Zuiderplantsoen & Sterrebos',
    53.20673,
    6.57814,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222241',
    'Dinkelpark',
    53.20652,
    6.56977,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222242',
    'Stadspark',
    53.20517143703636,
    6.54779113033766,
    25,
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222243',
    'Noorderplantsoen',
    53.21942,
    6.55602,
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
    '33333333-3333-4333-8333-333333333346',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222236',
    1,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333347',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222237',
    2,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333348',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222238',
    3,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333349',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222239',
    4,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333350',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222240',
    5,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333351',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222241',
    6,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333352',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222242',
    7,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333353',
    '11111111-1111-4111-8111-111111111114',
    '22222222-2222-4222-8222-222222222243',
    8,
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
    '44444444-4444-4444-8444-444444444469',
    '22222222-2222-4222-8222-222222222236',
    1,
    'text',
    'Originally established in the 5th century as a pagan burial ground, this historic square became the religious heart of Groningen surrounding the iconic Martinitoren. The cemetery was heavily utilized until burials were banned in 1828, transforming the space into a peaceful public plaza that reflects centuries of shifting urban rule. Today, the open courtyard is characterised by a dense canopy of monumental, century-old lime, oak, and horse chestnut trees. These mature trees create a distinct microclimate that provides a rare sanctuary for city-dwelling songbirds, bats, and insects right in the middle of the city. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/1378117652/martini-cemetery).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444470',
    '22222222-2222-4222-8222-222222222237',
    1,
    'text',
    'Laid out in 1626 for the Nassau viceroys Willem Frederik and Willem Lodewijk, this Renaissance-style garden is a living monument to 17th-century landscape architecture. The site features a historic sundial, classic borders, and a tea house that once served Dutch royalty. Ecologically, the garden functions as a botanical sanctuary, featuring a dense collection of traditional English roses, a dedicated medicinal herb garden, and taxus hedges. The latter provide secure nesting sites for urban birds like wrens and blackbirds, making it a quiet, biodiverse refuge hidden within the city centre. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/city/prinsentuin).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444471',
    '22222222-2222-4222-8222-222222222238',
    1,
    'text',
    'Developed in the late 19th century, this park was designed to provide Groningen''s expanding working-class population with a green space for recreation. The area holds deep cultural significance as the historic home ground of the FC Groningen football stadium until its demolition in 2006, after which the park was revitalized and expanded. Built over marshy ground, the modern park is ecologically centered around a massive retention pond system engineered for urban stormwater management. The expansive water bodies and reed-lined banks have turned the park into a thriving habitat for aquatic insects, amphibians, and a diverse population of waterfowl, including gray herons, tufted ducks, and coots. More information can be found on the [website](https://www.visitgroningen.nl/nl/locaties/2006600982/oosterpark).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444472',
    '22222222-2222-4222-8222-222222222239',
    1,
    'text',
    'Constructed during the mid-1950s post-WWII housing boom, this small park was integrated into the Oosterparkwijk neighborhood and designed to bring open air and natural aesthetics directly into residential zones. The park''s layout is famous for its vibrant flower beds packed with dozens of peony varieties and a central rose arch that blooms in early summer. Two large, interconnected ponds dominate the center of the park, bordered by manicured lawns and stands of weeping willows that support local dragonfly populations and provide feeding grounds for bats at dusk. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/4133544464/peony-park).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444473',
    '22222222-2222-4222-8222-222222222240',
    1,
    'text',
    'This park is the product of modern green engineering, constructed by capping a heavily trafficked, sunken stretch of the southern ring road (N7) to stitch back together severed urban neighborhoods. The project seamlessly integrates the newly reclaimed green roof above the ring road with the historic, forested Sterrebos, which dates back to 1765. Ecologically, the Zuiderplantsoen functions as a vital green corridor connecting the Oosterpoort and Hereweg districts. The newly seeded areas are planted with native wildflower meadows, sustainable ground cover, and young climate-resilient trees specifically chosen to attract urban pollinators, butterflies, and small mammals. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/2752559303/southern-plantation).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444474',
    '22222222-2222-4222-8222-222222222241',
    1,
    'text',
    'Developed in the southern Rivierenbuurt during the mid-20th century, this small park was designed to inject structural greenery into a dense grid of residential blocks. It reflects post-war neighborhood design principles where communal nature was viewed as essential for healthy living. Ecologically, the park is shaped by a winding, elongated canal feature that integrates directly into Groningen''s internal drainage and water-level control network. The water margins are lined with damp-soil grasses, sedges, and mature weeping willows, creating a micro-wetland environment that provides crucial nesting cover for mallards and moorhens amid the residential urban landscape.',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444475',
    '22222222-2222-4222-8222-222222222242',
    1,
    'text',
    'Initiated in 1913 by the prominent industrialist Jan Evert Scholten and completed over several decades, this sprawling 140-hectare municipal monument was designed in the romantic English landscape style by Leonard Springer. It was envisioned as a country-style escape for urbanites, complete with a horse racing track and a central pavilion. The park is built entirely over a low-lying, wet peat bog ecosystem, resulting in exceptional habitat diversity. Runners pass through an extensive arboretum, a native botanical Heemtuin, and a unique standalone bamboo forest, all supported by nutrient-rich peat soils and high groundwater levels that host complex fungal networks and diverse bird species. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/city/stadspark).',
    null,
    null,
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444476',
    '22222222-2222-4222-8222-222222222243',
    1,
    'text',
    'Created between 1879 and 1881, this long park was built directly on the foundations of Groningen''s 17th-century defensive ramparts following the historic 1874 Vestingswet (Fortifications Act). The old earthworks were re-sculpted into scenic walking paths, while the defensive moats were transformed into a chain of deep, decorative ponds. Ecologically, this English landscape-style park is a protected national monument boasting over 50 distinct species of mature trees, including colossal beeches and planes. The steep, shaded slopes of the former ramparts support a rare and fragile population of "Stinzenflora" - historic, naturalised woodland bulbs like the yellow anemone and winter aconite that thrive in the rich, undisturbed forest soil. More information can be found on the [website](https://www.visitgroningen.nl/en/locations/city/noorderplantsoen).',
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
