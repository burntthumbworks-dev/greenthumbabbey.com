// Pre-cached static starter shelves for "Abbey Reading Lists"
// Zero Open Library API calls required on initial home screen load.
// Every title includes a verified open-access textSource for instant native in-app reading.

export const ABBEY_READING_LISTS = [
  {
    id: 'folklore',
    title: 'Folklore & Myth',
    subtitle: 'Ancient epics, hearthside fables, and timeless mythological cycles.',
    books: [
      {
        key: '/works/OL61982W',
        title: 'The Odyssey',
        authors: ['Homer'],
        year: -800,
        isbn: '9780140268867',
        coverId: 8235116,
        iaId: 'theodyssey01727gut',
        textSource: { iaId: 'theodyssey01727gut', file: 'dyssy08a.txt' },
        access: 'public',
        editionCount: 800,
        subjects: ['Folklore & Myth', 'Classics']
      },
      {
        key: '/works/OL1532944W',
        title: "Bulfinch's Mythology",
        authors: ['Thomas Bulfinch'],
        year: 1855,
        isbn: '9780375757976',
        coverId: 8235081,
        iaId: 'bulfinchsmytholo03327gut',
        textSource: { iaId: 'bulfinchsmytholo03327gut', file: 'bmaof10.txt' },
        access: 'public',
        editionCount: 340,
        subjects: ['Folklore & Myth', 'History']
      },
      {
        key: '/works/OL14873129W',
        title: "Grimm's Fairy Tales",
        authors: ['Jacob Grimm', 'Wilhelm Grimm'],
        year: 1812,
        isbn: '9780141331201',
        coverId: 8231994,
        iaId: 'grimmsfairytales02591gut',
        textSource: { iaId: 'grimmsfairytales02591gut', file: 'grimm10.txt' },
        access: 'public',
        editionCount: 520,
        subjects: ['Folklore & Myth', 'Fairy Tales']
      },
      {
        key: '/works/OL1094671W',
        title: 'Celtic Fairy Tales',
        authors: ['Joseph Jacobs'],
        year: 1892,
        isbn: '9780486218267',
        coverId: 8232104,
        iaId: 'celticfairytales07885gut',
        textSource: { iaId: 'celticfairytales07885gut', file: '8celt10.txt' },
        access: 'public',
        editionCount: 165,
        subjects: ['Folklore & Myth', 'Celtic']
      },
      {
        key: '/works/OL138052W',
        title: "Alice's Adventures in Wonderland",
        authors: ['Lewis Carroll'],
        year: 1865,
        isbn: '9780141439761',
        coverId: 10527843,
        iaId: 'alicesadventures00011gut',
        textSource: { iaId: 'alicesadventures00011gut', file: 'alice30.txt' },
        access: 'public',
        editionCount: 720,
        subjects: ['Folklore & Myth', 'Fantasy']
      },
      {
        key: '/works/OL1617840W',
        title: 'The Prose Edda',
        authors: ['Snorri Sturluson'],
        year: 1220,
        isbn: '9780140447552',
        coverId: 8235232,
        iaId: 'theyoungeredda18947gut',
        textSource: { iaId: 'theyoungeredda18947gut', file: '18947-0.txt' },
        access: 'public',
        editionCount: 140,
        subjects: ['Folklore & Myth', 'Norse']
      }
    ]
  },
  {
    id: 'mysteries',
    title: 'Cozy Mysteries',
    subtitle: 'Country-house puzzles, sharp-witted sleuths, and golden-age whodunits.',
    books: [
      {
        key: '/works/OL471574W',
        title: 'The Mysterious Affair at Styles',
        authors: ['Agatha Christie'],
        year: 1920,
        isbn: '9780062073488',
        coverId: 8235111,
        iaId: 'themysteriousaff00863gut',
        textSource: { iaId: 'themysteriousaff00863gut', file: 'masac10.txt' },
        access: 'public',
        editionCount: 410,
        subjects: ['Cozy Mysteries', 'Detective']
      },
      {
        key: '/works/OL262421W',
        title: 'The Adventures of Sherlock Holmes',
        authors: ['Arthur Conan Doyle'],
        year: 1892,
        isbn: '9780140437713',
        coverId: 8228691,
        iaId: 'theadventuresofs01661gut',
        textSource: { iaId: 'theadventuresofs01661gut', file: 'pg1661.txt' },
        access: 'public',
        editionCount: 610,
        subjects: ['Cozy Mysteries', 'Mystery']
      },
      {
        key: '/works/OL76837W',
        title: 'The Innocence of Father Brown',
        authors: ['G. K. Chesterton'],
        year: 1911,
        isbn: '9780140439700',
        coverId: 8231926,
        iaId: 'theinnocenceoffa00204gut',
        textSource: { iaId: 'theinnocenceoffa00204gut', file: 'infrb10.txt' },
        access: 'public',
        editionCount: 280,
        subjects: ['Cozy Mysteries', 'Short Stories']
      },
      {
        key: '/works/OL119406W',
        title: 'The Red House Mystery',
        authors: ['A. A. Milne'],
        year: 1922,
        isbn: '9780486401294',
        coverId: 10528546,
        iaId: 'theredhousemyste01872gut',
        textSource: { iaId: 'theredhousemyste01872gut', file: 'rdhsm10.txt' },
        access: 'public',
        editionCount: 215,
        subjects: ['Cozy Mysteries', 'Golden Age']
      },
      {
        key: '/works/OL471717W',
        title: 'The Secret Adversary',
        authors: ['Agatha Christie'],
        year: 1922,
        isbn: '9780062073525',
        coverId: 8235149,
        iaId: 'secretadversary01155gut',
        textSource: { iaId: 'secretadversary01155gut', file: 'secad10.txt' },
        access: 'public',
        editionCount: 310,
        subjects: ['Cozy Mysteries', 'Thriller']
      },
      {
        key: '/works/OL181054W',
        title: 'The Moonstone',
        authors: ['Wilkie Collins'],
        year: 1868,
        isbn: '9780140434088',
        coverId: 8231978,
        iaId: 'themoonstone00155gut',
        textSource: { iaId: 'themoonstone00155gut', file: '155.txt' },
        access: 'public',
        editionCount: 450,
        subjects: ['Cozy Mysteries', 'Classics']
      }
    ]
  },
  {
    id: 'botanical',
    title: 'Botanical & Garden Lore',
    subtitle: 'Walled gardens, herbal notebooks, woodland essays, and quiet natural history.',
    books: [
      {
        key: '/works/OL892389W',
        title: 'The Secret Garden',
        authors: ['Frances Hodgson Burnett'],
        year: 1911,
        isbn: '9780141321066',
        coverId: 8231854,
        iaId: 'thesecretgarden00113gut',
        textSource: { iaId: 'thesecretgarden00113gut', file: 'pg113.txt' },
        access: 'public',
        editionCount: 680,
        subjects: ['Botanical & Garden Lore', 'Classics']
      },
      {
        key: '/works/OL471261W',
        title: 'Walden',
        authors: ['Henry David Thoreau'],
        year: 1854,
        isbn: '9780140390445',
        coverId: 8231974,
        iaId: 'walden00205gut',
        textSource: { iaId: 'walden00205gut', file: 'waldn10.txt' },
        access: 'public',
        editionCount: 590,
        subjects: ['Botanical & Garden Lore', 'Nature']
      },
      {
        key: '/works/OL1539321W',
        title: 'Elizabeth and Her German Garden',
        authors: ['Elizabeth von Arnim'],
        year: 1898,
        isbn: '9780143133995',
        coverId: 8235089,
        iaId: 'elizabethandherg01327gut',
        textSource: { iaId: 'elizabethandherg01327gut', file: 'lzgdn09.txt' },
        access: 'public',
        editionCount: 185,
        subjects: ['Botanical & Garden Lore', 'Memoir']
      },
      {
        key: '/works/OL1998622W',
        title: 'Wood and Garden',
        authors: ['Gertrude Jekyll'],
        year: 1899,
        isbn: '9781851492251',
        coverId: 8235199,
        iaId: 'woodandgardennot36279gut',
        textSource: { iaId: 'woodandgardennot36279gut', file: '36279-8.txt' },
        access: 'public',
        editionCount: 110,
        subjects: ['Botanical & Garden Lore', 'Gardening']
      },
      {
        key: '/works/OL484417W',
        title: 'The Power of Movement in Plants',
        authors: ['Charles Darwin'],
        year: 1880,
        isbn: '9780306704222',
        coverId: 8235224,
        iaId: 'thepowerofmoveme05605gut',
        textSource: { iaId: 'thepowerofmoveme05605gut', file: 'pwmvp11.txt' },
        access: 'public',
        editionCount: 135,
        subjects: ['Botanical & Garden Lore', 'Botany']
      },
      {
        key: '/works/OL1632802W',
        title: 'The Complete Herbal',
        authors: ['Nicholas Culpeper'],
        year: 1653,
        isbn: '9781840222692',
        coverId: 8235240,
        iaId: 'thecompleteherba49513gut',
        textSource: { iaId: 'thecompleteherba49513gut', file: '49513-0.txt' },
        access: 'public',
        editionCount: 150,
        subjects: ['Botanical & Garden Lore', 'Herbalism']
      }
    ]
  },
  {
    id: 'scifi',
    title: 'Classic Sci-Fi',
    subtitle: 'Foundational voyages through time, deep oceans, and imagined worlds.',
    books: [
      {
        key: '/works/OL450063W',
        title: 'Frankenstein',
        authors: ['Mary Shelley'],
        year: 1818,
        isbn: '9780141439471',
        coverId: 12752093,
        iaId: 'frankensteinorth41445gut',
        textSource: { iaId: 'frankensteinorth41445gut', file: '41445-0.txt' },
        access: 'public',
        editionCount: 750,
        subjects: ['Classic Sci-Fi', 'Classics']
      },
      {
        key: '/works/OL52267W',
        title: 'The Time Machine',
        authors: ['H. G. Wells'],
        year: 1895,
        isbn: '9780141439976',
        coverId: 12648655,
        iaId: 'thetimemachine00035gut',
        textSource: { iaId: 'thetimemachine00035gut', file: '35.txt' },
        access: 'public',
        editionCount: 410,
        subjects: ['Classic Sci-Fi', 'Time Travel']
      },
      {
        key: '/works/OL1100007W',
        title: 'Twenty Thousand Leagues Under the Sea',
        authors: ['Jules Verne'],
        year: 1870,
        isbn: '9780140449518',
        coverId: 8231856,
        iaId: 'twentythousandle00164gut',
        textSource: { iaId: 'twentythousandle00164gut', file: '2000010.txt' },
        access: 'public',
        editionCount: 450,
        subjects: ['Classic Sci-Fi', 'Adventure']
      },
      {
        key: '/works/OL52266W',
        title: 'The War of the Worlds',
        authors: ['H. G. Wells'],
        year: 1898,
        isbn: '9780141441030',
        coverId: 8231995,
        iaId: 'thewaroftheworld00036gut',
        textSource: { iaId: 'thewaroftheworld00036gut', file: '36.txt' },
        access: 'public',
        editionCount: 520,
        subjects: ['Classic Sci-Fi', 'Aliens']
      },
      {
        key: '/works/OL1100023W',
        title: 'Journey to the Center of the Earth',
        authors: ['Jules Verne'],
        year: 1864,
        isbn: '9780141441979',
        coverId: 8231894,
        iaId: 'ajourneytothecen18857gut',
        textSource: { iaId: 'ajourneytothecen18857gut', file: '18857-8.txt' },
        access: 'public',
        editionCount: 390,
        subjects: ['Classic Sci-Fi', 'Exploration']
      },
      {
        key: '/works/OL1519352W',
        title: 'Flatland: A Romance of Many Dimensions',
        authors: ['Edwin A. Abbott'],
        year: 1884,
        isbn: '9780486272634',
        coverId: 8232018,
        iaId: 'flatlandaromance00097gut',
        textSource: { iaId: 'flatlandaromance00097gut', file: 'flat10a.txt' },
        access: 'public',
        editionCount: 310,
        subjects: ['Classic Sci-Fi', 'Mathematics']
      }
    ]
  }
];

export const ALL_ABBEY_BOOKS = ABBEY_READING_LISTS.flatMap((list) => list.books);

const ABBEY_SHELF_ALIASES = new Map([
  ['folklore', 'folklore'],
  ['mysteries', 'mysteries'],
  ['cozy-mysteries', 'mysteries'],
  ['botanical', 'botanical'],
  ['scifi', 'scifi'],
  ['classic-scifi', 'scifi']
]);

export function resolveAbbeyShelfId(rawSlug) {
  if (typeof rawSlug !== 'string') return null;
  const clean = rawSlug.trim().toLowerCase();
  return ABBEY_SHELF_ALIASES.get(clean) || null;
}
