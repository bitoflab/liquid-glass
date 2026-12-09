/** Emoji picker: a compact emoji data set, the labels, search, skin tones and scroll helpers. */
import { reduced } from './cover'
import { deleteBackward } from './softKeyboard'

/** One emoji: the character (`value`) and its English name (`label`). */
export interface EmojiItem {
  value: string
  label: string
  /** The emoji has skin tones. */
  tones?: boolean
}

/** The categories of the emoji keyboard, in iOS order. */
export type EmojiCategoryId = 'frequent' | 'people' | 'nature' | 'food' | 'activity' | 'travel' | 'objects' | 'symbols' | 'flags'

export interface EmojiCategory {
  id: EmojiCategoryId
  items: EmojiItem[]
}

/** The texts of the emoji picker. Replace them to translate the picker. */
export interface EmojiLabels {
  /** The accessible name of the picker. */
  picker: string
  /** The placeholder and the accessible name of the search field. */
  search: string
  clear: string
  /** The title of the search results. */
  results: string
  noResults: string
  /** The accessible name of the category bar. */
  categoryBar: string
  categories: Record<EmojiCategoryId, string>
  /** The text of the key that goes back to the letters. */
  abc: string
  delete: string
  /** The accessible name of the skin tone pop-up. */
  skinTones: string
  /** The names of the 6 skin tones: the default yellow tone first, then light to dark. */
  tones: string[]
}

export const EMOJI_LABELS: EmojiLabels = {
  picker: 'Emoji',
  search: 'Search Emoji',
  clear: 'Clear',
  results: 'Search Results',
  noResults: 'No Emoji Found',
  categoryBar: 'Emoji categories',
  categories: {
    frequent: 'Frequently Used',
    people: 'Smileys & People',
    nature: 'Animals & Nature',
    food: 'Food & Drink',
    activity: 'Activity',
    travel: 'Travel & Places',
    objects: 'Objects',
    symbols: 'Symbols',
    flags: 'Flags',
  },
  abc: 'ABC',
  delete: 'Delete',
  skinTones: 'Skin tones',
  tones: ['Default skin tone', 'Light skin tone', 'Medium-light skin tone', 'Medium skin tone', 'Medium-dark skin tone', 'Dark skin tone'],
}

/** Labels to change: `categories` can hold some of the category names only. */
export type EmojiLabelsPatch = Partial<Omit<EmojiLabels, 'categories'>> & { categories?: Partial<Record<EmojiCategoryId, string>> }

/** The labels with a patch on top. */
export function emojiLabels(patch?: EmojiLabelsPatch | null): EmojiLabels {
  return { ...EMOJI_LABELS, ...patch, categories: { ...EMOJI_LABELS.categories, ...patch?.categories } }
}

// Entries are "emoji name", split by "|". A leading "*" marks an emoji with skin tones.
const DATA: [EmojiCategoryId, string][] = [
  [
    'people',
    '😀 grinning face|😃 grinning face with big eyes|😄 grinning face with smiling eyes|😁 beaming face with smiling eyes|😆 grinning squinting face|😅 grinning face with sweat|🤣 rolling on the floor laughing|😂 face with tears of joy|🙂 slightly smiling face|🙃 upside-down face|🫠 melting face|😉 winking face|😊 smiling face with smiling eyes|😇 smiling face with halo|🥰 smiling face with hearts|😍 smiling face with heart-eyes|🤩 star-struck|😘 face blowing a kiss|😗 kissing face|😚 kissing face with closed eyes|🥲 smiling face with tear|😋 face savoring food|😛 face with tongue|😜 winking face with tongue|🤪 zany face|😝 squinting face with tongue|🤑 money-mouth face|🤗 smiling face with open hands|🤭 face with hand over mouth|🫢 face with open eyes and hand over mouth|🫣 face with peeking eye|🤫 shushing face|🤔 thinking face|🫡 saluting face|🤐 zipper-mouth face|🤨 face with raised eyebrow|😐 neutral face|😑 expressionless face|😶 face without mouth|🫥 dotted line face|😏 smirking face|😒 unamused face|🙄 face with rolling eyes|😬 grimacing face|🤥 lying face|😌 relieved face|😔 pensive face|😪 sleepy face|🤤 drooling face|😴 sleeping face|😷 face with medical mask|🤒 face with thermometer|🤕 face with head-bandage|🤢 nauseated face|🤮 face vomiting|🤧 sneezing face|🥵 hot face|🥶 cold face|🥴 woozy face|😵 face with crossed-out eyes|🤯 exploding head|🤠 cowboy hat face|🥳 partying face|🥸 disguised face|😎 smiling face with sunglasses|🤓 nerd face|🧐 face with monocle|😕 confused face|😟 worried face|🙁 slightly frowning face|😮 face with open mouth|😯 hushed face|😲 astonished face|😳 flushed face|🥺 pleading face|🥹 face holding back tears|😦 frowning face with open mouth|😧 anguished face|😨 fearful face|😰 anxious face with sweat|😥 sad but relieved face|😢 crying face|😭 loudly crying face|😱 face screaming in fear|😖 confounded face|😣 persevering face|😞 disappointed face|😓 downcast face with sweat|😩 weary face|😫 tired face|🥱 yawning face|😤 face with steam from nose|😡 enraged face|😠 angry face|🤬 face with symbols on mouth|😈 smiling face with horns|👿 angry face with horns|💀 skull|💩 pile of poo|🤡 clown face|👻 ghost|👽 alien|🤖 robot|😺 grinning cat|😹 cat with tears of joy|😻 smiling cat with heart-eyes|🙈 see-no-evil monkey|🙉 hear-no-evil monkey|🙊 speak-no-evil monkey|' +
      '*👋 waving hand|*🤚 raised back of hand|*🖐️ hand with fingers splayed|*✋ raised hand|*🖖 vulcan salute|*👌 ok hand|*🤌 pinched fingers|*🤏 pinching hand|*✌️ victory hand|*🤞 crossed fingers|*🫰 hand with index finger and thumb crossed|*🤟 love-you gesture|*🤘 sign of the horns|*🤙 call me hand|*👈 backhand index pointing left|*👉 backhand index pointing right|*👆 backhand index pointing up|*👇 backhand index pointing down|*☝️ index pointing up|*🫵 index pointing at the viewer|*👍 thumbs up|*👎 thumbs down|*✊ raised fist|*👊 oncoming fist|*👏 clapping hands|*🙌 raising hands|*🫶 heart hands|*👐 open hands|*🤲 palms up together|🤝 handshake|*🙏 folded hands|*✍️ writing hand|*💅 nail polish|*🤳 selfie|*💪 flexed biceps|*👂 ear|*👃 nose|🧠 brain|👀 eyes|👅 tongue|👄 mouth|' +
      '*👶 baby|*🧒 child|*👦 boy|*👧 girl|*🧑 person|*👱 person with blond hair|*👨 man|*🧔 person with beard|*👩 woman|*🧓 older person|*👴 old man|*👵 old woman|*🙍 person frowning|*🙅 person gesturing no|*🙆 person gesturing ok|*💁 person tipping hand|*🙋 person raising hand|*🙇 person bowing|*🤦 person facepalming|*🤷 person shrugging|*🧑‍💻 technologist|*🧑‍🍳 cook|*🧑‍🎨 artist|*🧑‍🚀 astronaut|*👮 police officer|*👷 construction worker|*🤴 prince|*👸 princess|*🤵 person in tuxedo|*👰 person with veil|*👼 baby angel|*🎅 santa claus|*🦸 superhero|*🧙 mage|*🧚 fairy|*💆 person getting massage|*🚶 person walking|*🏃 person running|*💃 woman dancing|*🕺 man dancing|👯 people with bunny ears|🧟 zombie|👫 woman and man holding hands|💏 kiss|💑 couple with heart|👪 family|🗣️ speaking head|👤 bust in silhouette',
  ],
  [
    'nature',
    '🐶 dog face|🐱 cat face|🐭 mouse face|🐹 hamster|🐰 rabbit face|🦊 fox|🐻 bear|🐼 panda|🐨 koala|🐯 tiger face|🦁 lion|🐮 cow face|🐷 pig face|🐸 frog|🐵 monkey face|🐔 chicken|🐧 penguin|🐦 bird|🐤 baby chick|🦆 duck|🦅 eagle|🦉 owl|🦇 bat|🐺 wolf|🐴 horse face|🦄 unicorn|🐝 honeybee|🐛 bug|🦋 butterfly|🐌 snail|🐞 lady beetle|🐢 turtle|🐍 snake|🦎 lizard|🐙 octopus|🦑 squid|🦀 crab|🐠 tropical fish|🐟 fish|🐬 dolphin|🐳 spouting whale|🦈 shark|🐊 crocodile|🦓 zebra|🦒 giraffe|🐘 elephant|🦘 kangaroo|🐪 camel|🐕 dog|🐈 cat|🦔 hedgehog|🐾 paw prints|🌵 cactus|🎄 christmas tree|🌲 evergreen tree|🌳 deciduous tree|🌴 palm tree|🌱 seedling|🌿 herb|☘️ shamrock|🍀 four leaf clover|🍁 maple leaf|🍂 fallen leaf|🍄 mushroom|🌷 tulip|🌹 rose|🌺 hibiscus|🌸 cherry blossom|🌼 blossom|🌻 sunflower|🌞 sun with face|🌝 full moon face|🌙 crescent moon|🌎 globe showing americas|🪐 ringed planet|⭐ star|🌟 glowing star|✨ sparkles|⚡ high voltage|🔥 fire|🌈 rainbow|☀️ sun|⛅ sun behind cloud|☁️ cloud|🌧️ cloud with rain|⛈️ cloud with lightning and rain|❄️ snowflake|☃️ snowman|🌊 water wave|💧 droplet',
  ],
  [
    'food',
    '🍏 green apple|🍎 red apple|🍐 pear|🍊 tangerine|🍋 lemon|🍌 banana|🍉 watermelon|🍇 grapes|🍓 strawberry|🫐 blueberries|🍒 cherries|🍑 peach|🥭 mango|🍍 pineapple|🥥 coconut|🥝 kiwi fruit|🍅 tomato|🍆 eggplant|🥑 avocado|🥦 broccoli|🥒 cucumber|🌶️ hot pepper|🌽 ear of corn|🥕 carrot|🧄 garlic|🧅 onion|🥔 potato|🥐 croissant|🥯 bagel|🍞 bread|🥖 baguette bread|🧀 cheese wedge|🥚 egg|🍳 cooking|🥞 pancakes|🧇 waffle|🥓 bacon|🍗 poultry leg|🍖 meat on bone|🌭 hot dog|🍔 hamburger|🍟 french fries|🍕 pizza|🥪 sandwich|🌮 taco|🌯 burrito|🥗 green salad|🍝 spaghetti|🍜 steaming bowl|🍲 pot of food|🍣 sushi|🍱 bento box|🥟 dumpling|🍤 fried shrimp|🍙 rice ball|🍚 cooked rice|🍦 soft ice cream|🍩 doughnut|🍪 cookie|🎂 birthday cake|🍰 shortcake|🧁 cupcake|🍫 chocolate bar|🍬 candy|🍭 lollipop|🍯 honey pot|🍿 popcorn|☕ hot beverage|🍵 teacup without handle|🧋 bubble tea|🥤 cup with straw|🍺 beer mug|🍻 clinking beer mugs|🥂 clinking glasses|🍷 wine glass|🍸 cocktail glass|🍹 tropical drink|🍾 bottle with popping cork|🍽️ fork and knife with plate|🥢 chopsticks',
  ],
  [
    'activity',
    '⚽ soccer ball|🏀 basketball|🏈 american football|⚾ baseball|🎾 tennis|🏐 volleyball|🏉 rugby football|🎱 pool 8 ball|🏓 ping pong|🏸 badminton|🏒 ice hockey|⛳ flag in hole|🏹 bow and arrow|🎣 fishing pole|🥊 boxing glove|🛹 skateboard|⛸️ ice skate|🎿 skis|*🏂 snowboarder|*🏋️ person lifting weights|*🤸 person cartwheeling|*⛹️ person bouncing ball|*🏊 person swimming|*🏄 person surfing|*🚴 person biking|*🧘 person in lotus position|*🧗 person climbing|🏆 trophy|🥇 1st place medal|🥈 2nd place medal|🥉 3rd place medal|🏅 sports medal|🎫 ticket|🎪 circus tent|🎭 performing arts|🎨 artist palette|🎬 clapper board|🎤 microphone|🎧 headphone|🎼 musical score|🎹 musical keyboard|🥁 drum|🎷 saxophone|🎺 trumpet|🎸 guitar|🎻 violin|🎲 game die|♟️ chess pawn|🎯 bullseye|🎳 bowling|🎮 video game|🧩 puzzle piece|🎉 party popper|🎊 confetti ball|🎈 balloon|🎁 wrapped gift',
  ],
  [
    'travel',
    '🚗 automobile|🚕 taxi|🚙 sport utility vehicle|🚌 bus|🏎️ racing car|🚓 police car|🚑 ambulance|🚒 fire engine|🚐 minibus|🛻 pickup truck|🚚 delivery truck|🚜 tractor|🛵 motor scooter|🏍️ motorcycle|🚲 bicycle|🛴 kick scooter|🚨 police car light|🚃 railway car|🚄 high-speed train|🚇 metro|🚊 tram|✈️ airplane|🛫 airplane departure|🛬 airplane arrival|🚁 helicopter|🚀 rocket|🛸 flying saucer|⛵ sailboat|🚤 speedboat|🛳️ passenger ship|⚓ anchor|⛽ fuel pump|🚦 vertical traffic light|🗺️ world map|🗽 statue of liberty|🗼 tokyo tower|🏰 castle|🎡 ferris wheel|🎢 roller coaster|⛲ fountain|🏖️ beach with umbrella|🏝️ desert island|⛰️ mountain|🏔️ snow-capped mountain|🗻 mount fuji|🏕️ camping|🏠 house|🏡 house with garden|🏢 office building|🏥 hospital|🏦 bank|🏨 hotel|🏫 school|⛪ church|🌃 night with stars|🌆 cityscape at dusk|🌅 sunrise|🌉 bridge at night',
  ],
  [
    'objects',
    '⌚ watch|📱 mobile phone|💻 laptop|⌨️ keyboard|🖥️ desktop computer|🖨️ printer|🖱️ computer mouse|💾 floppy disk|💿 optical disk|📷 camera|📸 camera with flash|📹 video camera|🎥 movie camera|📞 telephone receiver|☎️ telephone|📺 television|📻 radio|🎙️ studio microphone|⏰ alarm clock|⌛ hourglass done|🔋 battery|🔌 electric plug|💡 light bulb|🔦 flashlight|🕯️ candle|💸 money with wings|💵 dollar banknote|💳 credit card|💎 gem stone|🔧 wrench|🔨 hammer|🛠️ hammer and wrench|🔩 nut and bolt|⚙️ gear|🧲 magnet|🔬 microscope|🔭 telescope|💊 pill|💉 syringe|🩹 adhesive bandage|🧹 broom|🧺 basket|🧼 soap|🛒 shopping cart|🔑 key|🗝️ old key|🚪 door|🛏️ bed|🛋️ couch and lamp|🧸 teddy bear|🖼️ framed picture|🛍️ shopping bags|🎀 ribbon|✉️ envelope|📦 package|📫 closed mailbox with raised flag|📝 memo|📁 file folder|📅 calendar|📌 pushpin|📎 paperclip|✂️ scissors|🖊️ pen|✏️ pencil|📚 books|📖 open book|🔒 locked|🔓 unlocked|🔍 magnifying glass tilted left',
  ],
  [
    'symbols',
    '❤️ red heart|🧡 orange heart|💛 yellow heart|💚 green heart|💙 blue heart|🩵 light blue heart|💜 purple heart|🖤 black heart|🩶 grey heart|🤍 white heart|🤎 brown heart|💔 broken heart|❤️‍🔥 heart on fire|💕 two hearts|💞 revolving hearts|💓 beating heart|💗 growing heart|💖 sparkling heart|💘 heart with arrow|💝 heart with ribbon|☮️ peace symbol|☯️ yin yang|♈ aries|♉ taurus|♊ gemini|♋ cancer|♌ leo|♍ virgo|♎ libra|♏ scorpio|♐ sagittarius|♑ capricorn|♒ aquarius|♓ pisces|⛔ no entry|🚫 prohibited|💯 hundred points|❗ red exclamation mark|❓ red question mark|‼️ double exclamation mark|⁉️ exclamation question mark|⚠️ warning|♻️ recycling symbol|✅ check mark button|✔️ check mark|❌ cross mark|➕ plus|➖ minus|➗ divide|✖️ multiply|💲 heavy dollar sign|〰️ wavy dash|➰ curly loop|©️ copyright|®️ registered|™️ trade mark|🔴 red circle|🟠 orange circle|🟡 yellow circle|🟢 green circle|🔵 blue circle|🟣 purple circle|⚫ black circle|⚪ white circle|🟥 red square|🟦 blue square|🔶 large orange diamond|🔷 large blue diamond|💬 speech balloon|💭 thought balloon|💤 zzz|🎵 musical note|🎶 musical notes|🔔 bell|🔕 bell with slash',
  ],
  [
    'flags',
    '🏁 chequered flag|🚩 triangular flag|🎌 crossed flags|🏴 black flag|🏳️ white flag|🏳️‍🌈 rainbow flag|🏳️‍⚧️ transgender flag|🏴‍☠️ pirate flag|🇺🇳 flag united nations|🇪🇺 flag european union|🇺🇸 flag united states|🇨🇦 flag canada|🇲🇽 flag mexico|🇧🇷 flag brazil|🇦🇷 flag argentina|🇬🇧 flag united kingdom|🇮🇪 flag ireland|🇫🇷 flag france|🇩🇪 flag germany|🇮🇹 flag italy|🇪🇸 flag spain|🇵🇹 flag portugal|🇳🇱 flag netherlands|🇧🇪 flag belgium|🇨🇭 flag switzerland|🇦🇹 flag austria|🇸🇪 flag sweden|🇳🇴 flag norway|🇩🇰 flag denmark|🇫🇮 flag finland|🇮🇸 flag iceland|🇵🇱 flag poland|🇺🇦 flag ukraine|🇬🇷 flag greece|🇹🇷 flag turkey|🇮🇱 flag israel|🇪🇬 flag egypt|🇿🇦 flag south africa|🇳🇬 flag nigeria|🇰🇪 flag kenya|🇮🇳 flag india|🇨🇳 flag china|🇯🇵 flag japan|🇰🇷 flag south korea|🇸🇬 flag singapore|🇹🇭 flag thailand|🇻🇳 flag vietnam|🇮🇩 flag indonesia|🇵🇭 flag philippines|🇦🇺 flag australia|🇳🇿 flag new zealand',
  ],
]

function parse(list: string): EmojiItem[] {
  return list.split('|').map((entry) => {
    const tones = entry.startsWith('*')
    const s = tones ? entry.slice(1) : entry
    const space = s.indexOf(' ')
    const item: EmojiItem = { value: s.slice(0, space), label: s.slice(space + 1) }
    if (tones) item.tones = true
    return item
  })
}

/** The emoji data set: about 680 common emoji in the categories of the iOS emoji keyboard, without Frequently Used. */
export const EMOJI_CATEGORIES: EmojiCategory[] = DATA.map(([id, list]) => ({ id, items: parse(list) }))

/** The Frequently Used emoji before the first choice. */
export const EMOJI_FREQUENT: string[] = ['❤️', '😂', '👍', '😭', '🙏', '😊', '🥰', '😍', '🔥', '✨', '😘', '🥹', '😅', '🎉', '👏', '😎', '🤔', '🙌', '💯', '😁', '😉', '🤣', '💕', '😢', '👀', '🙂', '🫶', '😆', '🥳', '💪']

/** The 5 skin tone modifiers, light to dark. */
export const SKIN_TONES = ['\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}']
const MODIFIER = /[\u{1F3FB}-\u{1F3FF}]/gu

/** The emoji without its skin tone. */
export function baseEmoji(value: string): string {
  return value.replace(MODIFIER, '')
}

/**
 * The emoji in a skin tone: 0 is the default tone, 1–5 are light to dark.
 * The modifier goes after the first character, in place of a variation selector.
 */
export function withTone(value: string, tone: number): string {
  const base = baseEmoji(value)
  const mod = SKIN_TONES[tone - 1]
  if (!mod) return base
  const first = String.fromCodePoint(base.codePointAt(0)!)
  const rest = base.slice(first.length).replace(/^️/, '')
  return first + mod + rest
}

let index: Map<string, EmojiItem> | null = null
/** The item of an emoji in the data set, in any skin tone. An emoji outside the data set gets its own character as label. */
export function emojiItem(value: string): EmojiItem {
  index ??= new Map(EMOJI_CATEGORIES.flatMap((c) => c.items.map((i) => [i.value, i] as const)))
  const base = baseEmoji(value)
  const found = index.get(base) ?? index.get(base.replace(/️/g, ''))
  return found ? { ...found, value } : { value, label: value }
}

/**
 * The emoji whose names match the query: each word of the query starts a word
 * of the name. Case does not count. An empty query gives no emoji.
 */
export function searchEmoji(query: string, categories: readonly EmojiCategory[] = EMOJI_CATEGORIES): EmojiItem[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const out: EmojiItem[] = []
  for (const c of categories)
    for (const item of c.items) {
      const parts = item.label.toLowerCase().split(/[\s-]+/)
      if (words.every((w) => parts.some((p) => p.startsWith(w)))) out.push(item)
    }
  return out
}

/** The recent list after a choice: the emoji goes first, once, and the list keeps `limit` emoji. */
export function addRecent(recent: readonly string[], value: string, limit = 30): string[] {
  return [value, ...recent.filter((v) => v !== value)].slice(0, limit)
}

/** Deletes the selection, or the whole emoji or character before the caret. Fires an `input` event. */
export function deleteEmoji(field: HTMLElement): void {
  if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    let start: number | null = null
    try {
      start = field.selectionStart
    } catch {
      /* no selection API */
    }
    if (start !== null && start === field.selectionEnd && start > 0) {
      const parts = [...new Intl.Segmenter().segment(field.value.slice(0, start))]
      const last = parts[parts.length - 1]
      // Select the last emoji: the delete then removes all of it.
      if (last && last.segment.length > 1) field.setSelectionRange(start - last.segment.length, start)
    }
  }
  deleteBackward(field)
}

const isVertical = (o: string) => o === 'vertical'

/**
 * The index of the section at the start edge of the scroller. Sections are
 * the children with the class `lg-emoji__section`. At the end of the scroll,
 * it is the last section.
 */
export function emojiSectionAt(scroller: HTMLElement, orientation: 'horizontal' | 'vertical'): number {
  const sections = [...scroller.querySelectorAll<HTMLElement>('.lg-emoji__section')]
  if (!sections.length) return -1
  const v = isVertical(orientation)
  const end = v ? scroller.scrollHeight - scroller.clientHeight : scroller.scrollWidth - scroller.clientWidth
  if (Math.abs(v ? scroller.scrollTop : scroller.scrollLeft) >= end - 2) return sections.length - 1
  const box = scroller.getBoundingClientRect()
  const rtl = !v && getComputedStyle(scroller).direction === 'rtl'
  let at = 0
  sections.forEach((s, i) => {
    const r = s.getBoundingClientRect()
    const from = v ? r.top - box.top : rtl ? box.right - r.right : r.left - box.left
    // A section counts once it covers a third of the view.
    if (from <= (v ? box.height : box.width) / 3) at = i
  })
  return at
}

/** Scrolls the section to the start edge of the scroller. It is smooth unless the user asks for less motion. */
export function scrollToEmojiSection(scroller: HTMLElement, section: HTMLElement, orientation: 'horizontal' | 'vertical'): void {
  const box = scroller.getBoundingClientRect()
  const r = section.getBoundingClientRect()
  const behavior: ScrollBehavior = reduced() ? 'auto' : 'smooth'
  if (isVertical(orientation)) scroller.scrollBy({ top: r.top - box.top, behavior })
  else {
    const rtl = getComputedStyle(scroller).direction === 'rtl'
    scroller.scrollBy({ left: rtl ? r.right - box.right : r.left - box.left, behavior })
  }
}

/**
 * The emoji button that an arrow key, Home or End moves to in the grid, by
 * position on screen. Returns null for other keys and at the edge.
 */
export function emojiGridKey(scroller: HTMLElement, from: HTMLElement, key: string): HTMLElement | null {
  const all = [...scroller.querySelectorAll<HTMLElement>('.lg-emoji__item')]
  if (key === 'Home') return all[0] ?? null
  if (key === 'End') return all[all.length - 1] ?? null
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key]
  if (!dir) return null
  const a = from.getBoundingClientRect()
  const ax = a.left + a.width / 2
  const ay = a.top + a.height / 2
  let best: HTMLElement | null = null
  let bestScore = Infinity
  for (const el of all) {
    if (el === from) continue
    const r = el.getBoundingClientRect()
    const dx = r.left + r.width / 2 - ax
    const dy = r.top + r.height / 2 - ay
    const along = dx * dir[0] + dy * dir[1]
    const across = Math.abs(dir[0] ? dy : dx)
    if (along < 2 || across > (dir[0] ? a.height : a.width) / 2) continue
    if (along < bestScore) {
      bestScore = along
      best = el
    }
  }
  return best
}
