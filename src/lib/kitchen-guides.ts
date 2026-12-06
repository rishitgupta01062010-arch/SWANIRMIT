/**
 * Shared, hand-written beginner guides for measurements and ingredient preparation.
 *
 * These only describe ordinary kitchen technique. They never add ingredients,
 * change amounts, or give medical advice. Amounts shown in the app always come
 * from the recipe's own `quantities` array.
 */
import type { Recipe } from './wellness-engine';

/** A visual the assistant can show next to an answer. */
export type GuideRef = { kind: 'measurement'; id: MeasurementId } | { kind: 'ingredient'; id: string };

export type MeasurementId = 'quarter-teaspoon' | 'half-teaspoon' | 'teaspoon' | 'tablespoon' | 'pinch' | 'cup';

export type Measurement = {
  id: MeasurementId;
  /** Short label shown on the guide card. */
  label: string;
  /** Metric equivalent, or the closest honest description. */
  amount: string;
  /** One-line comparison with a neighbouring measure. */
  tip: string;
  /** Full plain-language answer used by the kitchen assistant. */
  explanation: string;
};

export const CUP_TEXT = 'A standard cooking cup is about 240 ml (8 fl oz) — a measuring cup, not a drinking mug.';
export const PINCH_TEXT = 'A pinch is a small amount you can pick up between your thumb and two fingers — less than a quarter teaspoon.';
export const TEASPOON_TEXT = 'A standard 5 ml measuring teaspoon. A level spoon is filled flat across the top, not heaped.';

export const MEASUREMENTS: Measurement[] = [
  {
    id: 'quarter-teaspoon',
    label: '¼ teaspoon',
    amount: '1.25 ml',
    tip: 'Half of a half teaspoon.',
    explanation:
      'A quarter teaspoon is 1.25 ml — a level quarter-teaspoon measure. It is half of a half teaspoon, and four of them make one teaspoon.',
  },
  {
    id: 'half-teaspoon',
    label: '½ teaspoon',
    amount: '2.5 ml',
    tip: 'Half of one teaspoon.',
    explanation:
      'Half a teaspoon is 2.5 ml — half of a standard 5 ml measuring teaspoon. Two quarter teaspoons make it, and two of these make a full teaspoon. Fill the spoon level, not heaped; an ordinary eating spoon is hard to measure exactly.',
  },
  {
    id: 'teaspoon',
    label: '1 teaspoon',
    amount: '5 ml',
    tip: 'Three of these make a tablespoon.',
    explanation:
      'One teaspoon is 5 ml — a level measuring teaspoon, not a heaped one. Four quarter teaspoons make one teaspoon, and three teaspoons make one tablespoon.',
  },
  {
    id: 'tablespoon',
    label: '1 tablespoon',
    amount: '15 ml',
    tip: 'Three teaspoons.',
    explanation:
      'One tablespoon is 15 ml — three level teaspoons. It is a serving-size measure, much larger than the small spice amounts in these recipes.',
  },
  {
    id: 'pinch',
    label: 'A pinch',
    amount: 'under ¼ teaspoon',
    tip: 'What fits between thumb and two fingers.',
    explanation:
      'A pinch is the small amount you can pick up between your thumb and two fingers. It is less than a quarter teaspoon — there is no exact millilitre value, so keep it small.',
  },
  {
    id: 'cup',
    label: '1 cup of water',
    amount: '240 ml',
    tip: 'A measuring cup, not a mug.',
    explanation:
      'One cup is about 240 ml (8 fl oz) — a standard cooking cup, not a drinking mug or a tea cup. A measuring jug is the easiest way to be sure.',
  },
];

export function getMeasurement(id?: string): Measurement | undefined {
  return MEASUREMENTS.find((measurement) => measurement.id === id);
}

/** Match a normalized question against a measurement, most specific first. */
export function measurementForQuestion(text: string): MeasurementId | undefined {
  if (!text) return undefined;
  const hasAnyWord = (haystack: string, words: string[]) => words.some((word) => new RegExp(`\\b${word}\\b`).test(haystack));
  if (hasAnyWord(text, ['tablespoon', 'tablespoons', 'tbsp'])) return 'tablespoon';
  if (text.includes('teaspoon') || text.includes(' tsp')) {
    if (text.includes('quarter') || text.includes('1 4')) return 'quarter-teaspoon';
    if (text.includes('half') || text.includes('1 2') || text.includes('0 5')) return 'half-teaspoon';
    return 'teaspoon';
  }
  if (text.includes('pinch')) return 'pinch';
  if (text.includes('cup')) return 'cup';
  return undefined;
}

/** Find the measure named inside a quantity line such as "½ teaspoon cumin". */
export function measurementForQuantity(quantity: string): MeasurementId | undefined {
  if (/¼|1\/4/.test(quantity)) return 'quarter-teaspoon';
  if (/½|1\/2/.test(quantity)) return 'half-teaspoon';
  if (/pinch/i.test(quantity)) return 'pinch';
  if (/tablespoon|tbsp/i.test(quantity)) return 'tablespoon';
  if (/teaspoon|tsp/i.test(quantity)) return 'teaspoon';
  if (/cup/i.test(quantity)) return 'cup';
  return undefined;
}

export type PrepShape = 'root-whole' | 'root-sliced' | 'root-crushed' | 'citrus-wedge' | 'leaves' | 'pinch' | 'seeds' | 'cup' | 'spoon' | 'ground';

export type IngredientPrep = {
  /** Matches the ingredient name used by the wellness engine. */
  ingredient: string;
  title: string;
  /** Small labelled shape comparisons shown as a diagram. */
  forms: { shape: PrepShape; label: string; detail: string }[];
  steps: string[];
};

export const INGREDIENT_PREP: Record<string, IngredientPrep> = {
  ginger: {
    ingredient: 'ginger',
    title: 'Ginger: whole, sliced or crushed',
    forms: [
      { shape: 'root-whole', label: 'Whole root', detail: 'The fresh piece you buy.' },
      { shape: 'root-sliced', label: 'Thin slices', detail: 'Coins ~2 mm thick, about a coin’s thickness.' },
      { shape: 'root-crushed', label: 'Crushed', detail: 'Flattened with a spoon. These recipes use slices.' },
    ],
    steps: [
      'Rinse the ginger under running water and rub off any loose soil.',
      'If the skin is clean and thin you can leave it on; if it looks dry or dirty, peel it with the edge of a spoon.',
      'Cut across the root into thin coins — across the fibres, about the thickness of a coin.',
      'Use slices for these recipes; crushing is only for a recipe that asks for it.',
    ],
  },
  lemon: {
    ingredient: 'lemon',
    title: 'Lemon: wash, wedge and squeeze',
    forms: [
      { shape: 'citrus-wedge', label: 'A wedge', detail: 'About a quarter of the lemon, squeezed over the cup.' },
    ],
    steps: [
      'Wash the lemon under running water and dry it.',
      'Cut a wedge — roughly a quarter of the lemon.',
      'Squeeze it gently over the cup, catching any pips with your fingers.',
      'Add it at the end, just before drinking, so the fresh taste stays.',
    ],
  },
  tulsi: {
    ingredient: 'tulsi',
    title: 'Tulsi: pick, wash and tear',
    forms: [
      { shape: 'leaves', label: 'Fresh leaves', detail: 'Picked off the stems, rinsed and torn.' },
    ],
    steps: [
      'Pick the leaves off the stems and discard the woody stems.',
      'Rinse the leaves well under running water.',
      'Tear any large leaves in half so they fit in the cup — chopping is not needed.',
    ],
  },
  cumin: {
    ingredient: 'cumin',
    title: 'Cumin: measure level, not heaped',
    forms: [
      { shape: 'seeds', label: 'Whole seeds', detail: 'Small dry seeds, levelled flat in the spoon.' },
    ],
    steps: [
      'Use whole cumin seeds, as the recipe lists.',
      'Fill the measuring spoon and level it flat across the top with the back of a knife.',
      'The seeds are strained out at the end, so they are not eaten.',
    ],
  },
  ajwain: {
    ingredient: 'ajwain',
    title: 'Ajwain (carom seed): a little is enough',
    forms: [
      { shape: 'seeds', label: 'Small seeds', detail: 'Slightly bigger than cumin; strong in flavour.' },
    ],
    steps: [
      'Ajwain is also called carom seed.',
      'Measure it level in a measuring spoon; the seeds are small and strong.',
      'Keep to the amount in the recipe — more is not better.',
    ],
  },
  turmeric: {
    ingredient: 'turmeric',
    title: 'Turmeric: a small pinch from a dry spoon',
    forms: [
      { shape: 'pinch', label: 'A pinch', detail: 'Less than a quarter teaspoon.' },
      { shape: 'cup', label: 'One cup of milk', detail: 'About 240 ml.' },
    ],
    steps: [
      'Use a clean, dry spoon — moisture makes turmeric clump.',
      'Take a small pinch, less than a quarter teaspoon.',
      'Stir it in until there are no dry specks left. Turmeric stains, so keep it away from light fabrics.',
    ],
  },
  milk: {
    ingredient: 'milk',
    title: 'Milk: measure one cup and warm gently',
    forms: [{ shape: 'cup', label: 'One cup', detail: 'About 240 ml — a standard measuring cup.' }],
    steps: [
      'Measure one cup, or use a non-dairy alternative you already know suits you.',
      'Check the label if you have an allergy or intolerance.',
      'Warm it gently and stay nearby, because milk can rise and spill over quickly.',
    ],
  },
  honey: {
    ingredient: 'honey',
    title: 'Honey: one level teaspoon, never for infants',
    forms: [
      { shape: 'spoon', label: 'One teaspoon', detail: 'A level 5 ml spoon, not a heaped one.' },
      { shape: 'cup', label: 'One cup of water', detail: 'About 240 ml, warmed not boiled.' },
    ],
    steps: [
      'Use a clean, dry spoon so the honey does not stick and drip.',
      'Take one level teaspoon — 5 ml. Honey is a sugar, so keep the amount small.',
      'Stir it into a drink that is warm, not boiling, and never give honey to a child under 12 months.',
    ],
  },
  'black pepper': {
    ingredient: 'black pepper',
    title: 'Black pepper: the smallest pinch',
    forms: [
      { shape: 'ground', label: 'Ground pepper', detail: 'A fine dust, less than a pinch.' },
      { shape: 'spoon', label: 'A pinch', detail: 'What fits between thumb and two fingers.' },
    ],
    steps: [
      'Use already-ground black pepper, or grind a little fresh.',
      'Take only a very small pinch — less than a quarter teaspoon. Pepper is strong and can irritate the stomach.',
      'Stir it into the warm drink, then taste before adding any more.',
    ],
  },
  coriander: {
    ingredient: 'coriander',
    title: 'Coriander: wash, shake dry and tear',
    forms: [
      { shape: 'leaves', label: 'Fresh leaves', detail: 'A small handful, washed and roughly torn.' },
    ],
    steps: [
      'Swirl the leaves in a bowl of water so soil and grit sink to the bottom.',
      'Lift them out, change the water, and rinse once more.',
      'Shake dry and tear the leaves roughly. Chop finely only for food, not for a drink.',
    ],
  },
  fennel: {
    ingredient: 'fennel',
    title: 'Fennel: measure and crush lightly',
    forms: [
      { shape: 'seeds', label: 'Fennel seeds', detail: 'Small green-brown seeds, levelled flat in the spoon.' },
    ],
    steps: [
      'Measure the seeds level in a measuring spoon — they are light and roll easily.',
      'Crush them lightly with the back of a spoon so the flavour comes out.',
      'They are strained out of the drink at the end.',
    ],
  },
  cardamom: {
    ingredient: 'cardamom',
    title: 'Cardamom: crush one pod',
    forms: [
      { shape: 'seeds', label: 'One pod', detail: 'A single green pod, lightly crushed.' },
    ],
    steps: [
      'Take one green pod — one is enough for a cup.',
      'Press it with the flat side of a knife or the back of a spoon until the pod splits.',
      'Add it whole to the warming milk, then strain it out before drinking.',
    ],
  },
  cinnamon: {
    ingredient: 'cinnamon',
    title: 'Cinnamon: a very small piece or pinch',
    forms: [
      { shape: 'pinch', label: 'A small pinch', detail: 'Ground cinnamon, less than a quarter teaspoon.' },
      { shape: 'ground', label: 'A small piece', detail: 'A short piece of bark for infusing.' },
    ],
    steps: [
      'Use a small piece of bark, or a very small pinch of ground cinnamon.',
      'Add it while the milk warms so the flavour infuses.',
      'Strain it out before drinking, and keep the amount small — cassia cinnamon contains coumarin.',
    ],
  },
  mint: {
    ingredient: 'mint',
    title: 'Mint: rinse and tear, never boil',
    forms: [
      { shape: 'leaves', label: 'Fresh leaves', detail: '5–6 leaves, rinsed and lightly torn.' },
    ],
    steps: [
      'Rinse the leaves well under running water.',
      'Tear them lightly rather than chopping finely — torn leaves release aroma without turning bitter.',
      'Add them off the heat, or straight to cool water, and strain if you prefer.',
    ],
  },
  water: {
    ingredient: 'water',
    title: 'Water: clean, drinking water only',
    forms: [{ shape: 'cup', label: 'One cup', detail: 'About 240 ml — a standard measuring cup.' }],
    steps: [
      'Use clean drinking water — the same water you would use for tea or cooking.',
      'Measure about one cup (240 ml) if the preparation gives a measure.',
      'Sip slowly rather than drinking a large amount at once.',
    ],
  },
  salt: {
    ingredient: 'salt',
    title: 'Salt: a level quarter teaspoon for a rinse',
    forms: [
      { shape: 'spoon', label: '¼ teaspoon', detail: 'A level quarter teaspoon — 1.25 ml.' },
    ],
    steps: [
      'Measure a level quarter teaspoon of ordinary table salt.',
      'Stir it into about half a glass of warm water until it dissolves.',
      'Use it as a gargle and spit it out — never swallow it.',
    ],
  },
};

/** The recipe’s own quantity lines for one ingredient, so amounts are never retyped. */
export function quantitiesForIngredient(recipe: Recipe, ingredient: string) {
  const words = ingredient === 'tulsi' ? ['tulsi', 'holy basil'] : [ingredient];
  return recipe.quantities.filter((quantity) => words.some((word) => quantity.toLowerCase().includes(word)));
}

/** Plain-language prep text used by the assistant and the recipe guide cards. */
export function prepTip(ingredient: string) {
  return INGREDIENT_PREP[ingredient]?.steps.join(' ');
}
