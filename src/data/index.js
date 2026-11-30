// Jediné místo, kde se JSON data skládají dohromady (aplikace). Validátor si je skládá sám ze souborů.
import { buildNodes } from '../engine/storyEngine.js'
import config from './config.json'
import wardrobe from './wardrobe.json'
import achievements from './achievements.json'
import reveals from './reveals.json'

import m1 from './story/ch1.maja.json'
import m2 from './story/ch2.maja.json'
import m3 from './story/ch3.maja.json'
import m4 from './story/ch4.maja.json'
import me from './story/epilogue.maja.json'
import p1 from './story/ch1.peta.json'
import p2 from './story/ch2.peta.json'
import p3 from './story/ch3.peta.json'
import p4 from './story/ch4.peta.json'
import pe from './story/epilogue.peta.json'

const { nodes, entry } = buildNodes({
  maja: [m1, m2, m3, m4, me],
  peta: [p1, p2, p3, p4, pe],
})

export const ITEMS = {}
for (const [char, c] of Object.entries(wardrobe.characters)) for (const it of c.items) ITEMS[it.id] = { ...it, char }

export const DATA = { nodes, entry, config, wardrobe, achievements, reveals }
export { config, wardrobe, achievements, reveals }
