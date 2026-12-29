import type { Category, Txn } from './types.ts'

/** The entry icons, named in components/ui.tsx. */
export type ActivityIcon =
  | 'a-cart'
  | 'a-car'
  | 'a-fuel'
  | 'a-bus'
  | 'a-home'
  | 'a-bolt'
  | 'a-water'
  | 'a-phone'
  | 'a-wifi'
  | 'a-health'
  | 'a-shield'
  | 'a-card'
  | 'a-book'
  | 'a-food'
  | 'a-coffee'
  | 'a-play'
  | 'a-bag'
  | 'a-scissors'
  | 'a-gift'
  | 'a-heart'
  | 'a-gym'
  | 'a-plane'
  | 'a-pay'
  | 'a-piggy'
  | 'a-pet'
  | 'a-tag'

/**
 * Words in a note or a category name, and the icon they mean. Checked in order, so the
 * specific comes before the general: "Uber Eats" is food before "Uber" is a ride, "car
 * insurance" is cover before it's a car, and "Woolworths café" is coffee before groceries.
 */
const WORDS: [ActivityIcon, string[]][] = [
  ['a-coffee', ['coffee', 'café', 'cafe', 'vida e caffe', 'vida', 'starbucks', 'seattle', 'bootlegger', 'mugg', 'latte', 'cappuccino']],
  [
    'a-food',
    [
      'uber eats',
      'mr d',
      'mr delivery',
      'kfc',
      'mcdonalds',
      "mcdonald's",
      'nandos',
      "nando's",
      'steers',
      'wimpy',
      'spur',
      'debonairs',
      'romans',
      'pizza',
      'burger',
      'takeaway',
      'takeaways',
      'restaurant',
      'lunch',
      'dinner',
      'breakfast',
      'ocean basket',
      'fishaways',
      'chicken licken',
      'galitos',
      'eating out',
      'braai',
      'kota',
      'bunny chow',
      'sushi',
    ],
  ],
  ['a-shield', ['insurance', 'insure', 'outsurance', 'santam', 'old mutual', 'sanlam', 'liberty', 'funeral', 'funeral cover', 'life cover', 'assupol', 'hollard']],
  [
    'a-health',
    ['pharmacy', 'clicks', 'dis-chem', 'dischem', 'doctor', 'gp', 'dentist', 'medical', 'medical aid', 'hospital', 'medicine', 'meds', 'optometrist', 'discovery', 'bonitas', 'momentum', 'health'],
  ],
  ['a-fuel', ['petrol', 'fuel', 'diesel', 'engen', 'shell', 'sasol', 'caltex', 'bp', 'astron', 'garage']],
  ['a-bus', ['taxi', 'bus', 'gautrain', 'myciti', 'rea vaya', 'metrorail', 'train', 'putco']],
  ['a-car', ['uber', 'bolt', 'didi', 'indrive', 'parking', 'toll', 'tolls', 'car wash', 'e-toll', 'transport', 'car']],
  ['a-plane', ['flight', 'flights', 'flysafair', 'safair', 'airlink', 'airport', 'hotel', 'airbnb', 'holiday', 'travel', 'trip']],
  [
    'a-play',
    [
      'netflix',
      'showmax',
      'dstv',
      'spotify',
      'apple music',
      'youtube',
      'disney',
      'cinema',
      'ster-kinekor',
      'nu metro',
      'movie',
      'movies',
      'playstation',
      'xbox',
      'steam',
      'concert',
      'tickets',
      'streaming',
      'entertainment',
    ],
  ],
  ['a-wifi', ['fibre', 'fiber', 'wifi', 'wi-fi', 'internet', 'vumatel', 'openserve', 'rain', 'afrihost', 'webafrica', 'mweb']],
  ['a-phone', ['airtime', 'data', 'vodacom', 'mtn', 'cell c', 'telkom', 'phone', 'contract', 'sim']],
  ['a-bolt', ['electricity', 'prepaid', 'eskom', 'city power', 'municipal', 'municipality', 'rates', 'utilities', 'paraffin', 'gas']],
  ['a-water', ['water']],
  ['a-gym', ['gym', 'virgin active', 'planet fitness', 'fitness', 'parkrun']],
  ['a-book', ['school', 'school fees', 'fees', 'uniform', 'stationery', 'creche', 'crèche', 'daycare', 'tuition', 'varsity', 'university', 'textbooks', 'books', 'kids', 'aftercare']],
  ['a-scissors', ['haircut', 'barber', 'salon', 'nails', 'hair', 'braids', 'spa', 'personal care']],
  ['a-pet', ['vet', 'pet', 'pets', 'dog', 'cat food', 'dog food', 'petshop']],
  ['a-heart', ['church', 'tithe', 'tithes', 'donation', 'charity', 'offering']],
  ['a-gift', ['gift', 'gifts', 'birthday', 'present', 'christmas', 'family', 'mom', 'mum', 'dad', 'lobola', 'stokvel', 'giving']],
  ['a-home', ['rent', 'bond', 'levy', 'levies', 'landlord', 'home loan', 'home']],
  ['a-card', ['credit card', 'loan', 'repayment', 'instalment', 'installment', 'debt', 'store card']],
  [
    'a-cart',
    [
      'spar',
      'pick n pay',
      'pnp',
      'checkers',
      'woolworths',
      'woolies',
      'shoprite',
      'food lover',
      "food lover's",
      'makro',
      'boxer',
      'usave',
      'ok foods',
      'groceries',
      'grocery',
      'bread',
      'milk',
      'butcher',
    ],
  ],
  [
    'a-bag',
    [
      'takealot',
      'mr price',
      'pep',
      'ackermans',
      'edgars',
      'truworths',
      'foschini',
      'h&m',
      'zara',
      'shein',
      'temu',
      'clothes',
      'shoes',
      'amazon',
      'superbalist',
      'game',
      'shopping',
      'sportscene',
      'totalsports',
    ],
  ],
]

/** The built-in categories, for an entry whose words say nothing. */
const BY_CATEGORY: Record<string, ActivityIcon> = {
  home: 'a-home',
  groceries: 'a-cart',
  transport: 'a-car',
  utilities: 'a-bolt',
  phone: 'a-phone',
  health: 'a-health',
  debt: 'a-card',
  kids: 'a-book',
  eating: 'a-food',
  fun: 'a-play',
  shopping: 'a-bag',
  care: 'a-scissors',
  family: 'a-gift',
  savings: 'a-piggy',
  other: 'a-tag',
}

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** One pattern per icon; a word matches whole, so "rain" isn't found in "training". */
const PATTERNS: [ActivityIcon, RegExp][] = WORDS.map(([icon, words]) => [icon, new RegExp(`(^|[^\\p{L}\\p{N}])(${words.map(escape).join('|')})(?=$|[^\\p{L}\\p{N}])`, 'iu')])

function fromWords(text: string | undefined): ActivityIcon | undefined {
  if (!text) return undefined
  for (const [icon, re] of PATTERNS) if (re.test(text)) return icon
  return undefined
}

/**
 * The icon for an entry. Pay in and savings have their own. Spending reads the note first,
 * since it names the shop, then the built-in category, then the words of a category the
 * person named themselves, like "Petrol".
 */
export function activityIcon(t: Txn, categories: Category[]): ActivityIcon {
  if (t.kind === 'income') return 'a-pay'
  if (t.kind === 'save') return 'a-piggy'
  const cat = categories.find((c) => c.id === t.categoryId)
  return fromWords(t.note) ?? (cat && BY_CATEGORY[cat.id]) ?? fromWords(cat?.name) ?? 'a-tag'
}
