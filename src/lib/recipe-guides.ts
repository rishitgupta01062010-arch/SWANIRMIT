/**
 * Local, hand-written preparation guides.
 *
 * These only explain the recipe data in `wellness-engine.ts`; they never change it,
 * add ingredients, or provide medical advice. Measurements shown in the app always
 * come from the recipe's own `quantities` array.
 */

import { CUP_TEXT, PINCH_TEXT, TEASPOON_TEXT, prepTip } from './kitchen-guides';
import { RECIPES } from './wellness-engine';

export type GuideFaq = {
  /** Normalized (lowercase, no punctuation) phrases that should match this answer. */
  triggers: string[];
  answer: string;
};

export type RecipeGuide = {
  summary: string;
  /** Friendly washing/peeling/cutting notes keyed by an ingredient name. */
  prepTips: Record<string, string>;
  /** Cooking-term definitions keyed by the term itself. */
  glossary: Record<string, string>;
  /** One plain-language sentence per recipe step, in the same order. */
  stepExplanations: string[];
  /** Glossary terms worth explaining for each step. */
  stepTerms: string[][];
  /** How to judge doneness when the recipe says "briefly". */
  timing: string;
  faqs: GuideFaq[];
  suggestedQuestions: string[];
};

const strain = 'Pour the drink through a small sieve (or a clean cloth) so the leaves, seeds or pieces stay behind.';

const GUIDES: Record<string, RecipeGuide> = {
  'ginger-lemon-sipper': {
    summary: 'A warm, plain drink made with fresh ginger and a little lemon. It is comfort care only.',
    prepTips: {
      ginger: prepTip('ginger'),
      lemon: prepTip('lemon'),
    },
    glossary: {
      'gentle boil': 'Small, steady bubbles rising in the water. It is calmer than a hard, rolling boil.',
      simmer: 'Keep the liquid just below boiling, with small bubbles at the edge and a little steam.',
      'thin slice': 'A slice about as thick as a coin, roughly 2 mm.',
      squeeze: 'A little juice pressed from a lemon wedge — a quick gentle squeeze, not a whole lemon.',
      steep: 'Let something sit in hot water after the heat is off, so the flavour comes out.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Heat the water until you see small, steady bubbles. Then add the ginger slices and let them sit in the hot water.',
      'Lower the heat so the water stays hot without bubbling hard. Then take it off the heat and wait until it feels warm, not hot, when you test a drop on your wrist or lip.',
      'Squeeze the lemon in at the end, just before drinking, so the fresh taste stays.',
    ],
    stepTerms: [['gentle boil', 'thin slice'], ['simmer'], ['squeeze']],
    timing: 'The recipe says to simmer briefly, so it does not give exact minutes. Keep it at a gentle simmer until the drink smells clearly of ginger and the water looks pale gold — usually a few minutes. Then take it off the heat.',
    faqs: [
      {
        triggers: ['sugar', 'sweetener', 'sweeten', 'jaggery', 'honey'],
        answer: 'The recipe does not include a sweetener. If you add sugar, keep it small. Never give honey to a child under 12 months.',
      },
      {
        triggers: ['ground ginger', 'ginger powder', 'dry ginger'],
        answer: 'This recipe is written for fresh ginger slices. Ground ginger measures very differently and I do not have a reliable conversion, so I will not guess one.',
      },
      {
        triggers: ['green tea', 'tea bag', 'teabag', 'black tea'],
        answer: 'This preparation is only water, ginger and lemon; it does not include tea. I can only guide the version listed here.',
      },
      {
        triggers: ['fridge', 'store', 'leftover', 'reheat', 'keep it'],
        answer: 'If you make extra, cool it quickly, keep it covered in the fridge, and use it within a day. Reheat it to comfortably warm and throw it away if it smells or looks odd.',
      },
      {
        triggers: ['bottled lemon', 'lemon juice bottle', 'no lemon'],
        answer: 'Fresh lemon is what the recipe lists. A small squeeze of bottled lemon juice is the closest everyday option, but the taste will be different.',
      },
    ],
    suggestedQuestions: [
      'How do I cut ginger?',
      'Should I peel the ginger?',
      'How much water do I need?',
      'How long should I simmer it?',
    ],
  },

  'tulsi-warm-infusion': {
    summary: 'A warm tulsi and ginger infusion. It is comfort care only, not a treatment for allergies or infections.',
    prepTips: {
      tulsi: prepTip('tulsi'),
      ginger: prepTip('ginger'),
    },
    glossary: {
      infusion: 'A drink made by letting leaves or herbs sit in hot water, rather than boiling them hard.',
      steep: 'Let the leaves sit in hot water with the heat off, so the flavour comes out gently.',
      covered: 'Put a lid, saucer or small plate over the cup to keep the steam and aroma in.',
      simmer: 'Keep the liquid just below boiling, with small bubbles at the edge.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Warm the water with the tulsi leaves and ginger until small bubbles appear at the edge. Do not let it bubble hard.',
      'Turn off the heat, cover the cup, and let the leaves sit for a few minutes so the flavour comes out.',
      'Pour the drink through a sieve into another cup, then wait until it is comfortably warm before drinking.',
    ],
    stepTerms: [['simmer'], ['steep', 'covered'], ['strain']],
    timing: 'The recipe says to steep for a few minutes after turning off the heat — roughly 3 to 5 minutes. Stop when the water smells of tulsi and looks light green-gold; leaving it much longer can taste bitter.',
    faqs: [
      {
        triggers: ['dried tulsi', 'dried leaves', 'dried holy basil', 'tulsi powder'],
        answer: 'The recipe is written for fresh tulsi leaves. Dried leaves and powder measure differently, so I do not have a reliable amount to substitute.',
      },
      {
        triggers: ['holy basil'],
        answer: 'Tulsi is also called holy basil. This recipe uses the fresh leaves.',
      },
      {
        triggers: ['sugar', 'sweetener', 'honey', 'jaggery'],
        answer: 'The recipe does not include a sweetener. Keep any added sugar small, and never give honey to a child under 12 months.',
      },
      {
        triggers: ['fridge', 'store', 'leftover', 'reheat', 'keep it'],
        answer: 'If you make extra, cool it quickly, keep it covered in the fridge, and use it within a day. Reheat to comfortably warm and discard it if it smells or looks odd.',
      },
      {
        triggers: ['add milk', 'with milk', 'green tea', 'tea bag', 'teabag'],
        answer: 'This is a water-based infusion; the recipe does not include milk or tea. I can only guide the version listed.',
      },
    ],
    suggestedQuestions: [
      'How many tulsi leaves should I use?',
      'Do I need to chop the tulsi?',
      'How long should I steep it?',
      'What does strain mean?',
    ],
  },

  'cumin-ajwain-water': {
    summary: 'A warm cumin and ajwain water for mild, occasional stomach discomfort. It is comfort care only.',
    prepTips: {
      cumin: prepTip('cumin'),
      ajwain: prepTip('ajwain'),
    },
    glossary: {
      teaspoon: TEASPOON_TEXT,
      simmer: 'Keep the liquid just below boiling, with small bubbles at the edge.',
      strain,
      'small sips': 'Little mouthfuls, taken slowly, rather than drinking the whole cup quickly.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Put the cumin and ajwain into the water, then heat it until it reaches a gentle simmer with small bubbles.',
      'Let it simmer briefly, then pour it through a sieve into a cup and wait until it is comfortably warm.',
      'Take small, slow sips, and stop if it does not feel comfortable.',
    ],
    stepTerms: [['teaspoon', 'simmer'], ['strain'], ['small sips']],
    timing: 'The recipe says to simmer briefly. Keep it at a gentle simmer for a few minutes, until it smells warm and nutty, then strain. If it starts to look very dark or smell burnt, take it off the heat.',
    faqs: [
      {
        triggers: ['cumin powder', 'ground cumin'],
        answer: 'The recipe just says cumin. Whole seeds are usual here because they are strained out. If you only have ground cumin, I do not have a reliable amount to swap in, so I will not guess.',
      },
      {
        triggers: ['replace ajwain', 'substitute ajwain', 'no ajwain', 'dont have ajwain', 'without ajwain'],
        answer: 'I do not have a reliable substitute for ajwain in this recipe. Without it, the drink is not the preparation listed.',
      },
      {
        triggers: ['stomach', 'abdominal', 'belly', 'cramp'],
        answer: 'This drink is only comfort care for mild, occasional stomach discomfort. Severe, persistent, one-sided or worsening pain, vomiting, or fever needs a clinician. Please use the app\'s medical safety guidance rather than a kitchen preparation.',
      },
      {
        triggers: ['how much should i drink', 'how many sips', 'drink it all'],
        answer: 'The recipe says to take small sips only if it feels agreeable. There is no set amount — stop if it does not feel comfortable.',
      },
      {
        triggers: ['salt', 'sugar', 'honey'],
        answer: 'The recipe does not include salt, sugar or honey. Keep to the ingredients listed, and never give honey to a child under 12 months.',
      },
    ],
    suggestedQuestions: [
      'What does half a teaspoon mean?',
      'Do I need to strain it?',
      'How long should I simmer it?',
      'Can I use cumin powder?',
    ],
  },

  'turmeric-milk': {
    summary: 'Warm milk with a small pinch of turmeric, for a quiet wind-down. It is comfort care only.',
    prepTips: {
      turmeric: prepTip('turmeric'),
      milk: prepTip('milk'),
    },
    glossary: {
      pinch: PINCH_TEXT,
      'dairy alternative': 'A plant-based milk such as oat, almond or soy — choose one you know suits you.',
      'gentle heat': 'A low setting that warms the milk slowly without a hard boil.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Warm the milk slowly on a low heat and stay nearby, because milk can rise and spill over quickly.',
      'Add the small pinch of turmeric and stir until there are no dry specks left.',
      'Take it off the heat and wait until it is comfortably warm before drinking.',
    ],
    stepTerms: [['gentle heat', 'pinch'], ['pinch'], []],
    timing: 'Warm it gently and watch closely — milk can rise and boil over quickly. Take it off the heat as soon as it is steaming with small bubbles at the edge; it does not need a hard boil, and the recipe does not give exact minutes.',
    faqs: [
      {
        triggers: ['plant milk', 'oat milk', 'almond milk', 'soy milk', 'non dairy', 'dairy free', 'lactose', 'milk allergy'],
        answer: 'The recipe allows milk or a suitable non-dairy alternative. Choose one you already know suits you, and check the label if you have an allergy or intolerance.',
      },
      {
        triggers: ['how much turmeric', 'more turmeric', 'extra turmeric'],
        answer: 'The recipe uses only a small pinch. More is not better here — it can taste bitter and stain. Keep to the small pinch listed.',
      },
      {
        triggers: ['sleep', 'sleeping', 'insomnia'],
        answer: 'This is a warm, calm drink; it is not a sleep treatment. Keep bedtime routines simple, and speak to a clinician if sleep problems continue.',
      },
      {
        triggers: ['muscle', 'cramp', 'back pain', 'pain'],
        answer: 'A warm drink may feel comforting, but it does not treat injury or persistent pain. If pain is severe, one-sided, or follows an injury, get medical advice.',
      },
      {
        triggers: ['boil', 'boil over', 'curdle'],
        answer: 'Warm it gently and do not let it boil hard. If it looks like it will rise, lift the pan off the heat for a moment. If it curdles, throw it away.',
      },
    ],
    suggestedQuestions: [
      'How much is a pinch?',
      'Can I use plant milk?',
      'Do I need to boil the milk?',
      'How long should I warm it?',
    ],
  },

  'honey-lemon-soother': {
    summary: 'Warm water with a level teaspoon of honey and a squeeze of lemon. A comfort drink only — never for a child under 12 months.',
    prepTips: {
      honey: prepTip('honey'),
      lemon: prepTip('lemon'),
    },
    glossary: {
      teaspoon: TEASPOON_TEXT,
      'pleasantly warm': 'Warm enough to drink comfortably — test a drop on your wrist. It should not steam heavily or burn.',
      squeeze: 'A little juice pressed from a lemon wedge — a quick gentle squeeze, not a whole lemon.',
      dissolve: 'Stir until you can no longer see or feel grains of honey at the bottom of the cup.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Heat the water and then let it stand for a moment. Boiling water is too hot for honey and for drinking straight away.',
      'Add one level teaspoon of honey and stir until it has fully dissolved into the water.',
      'Squeeze in the lemon at the end and take small sips while it is warm.',
    ],
    stepTerms: [['pleasantly warm'], ['teaspoon', 'dissolve'], ['squeeze']],
    timing: 'There is nothing to cook here, so the recipe gives no minutes. Warm the water until it is comfortable to drink, and stop before it boils.',
    faqs: [
      {
        triggers: ['baby', 'infant', '12 months', 'one year old', '1 year old', 'toddler', 'child', 'kid'],
        answer: 'Never give honey to a child under 12 months — it can cause infant botulism, even in a warm drink. For an older child, keep the amount small and serve it only warm, not hot.',
      },
      {
        triggers: ['sugar', 'jaggery', 'more honey', 'extra honey'],
        answer: 'The recipe already uses one teaspoon of honey, which is a sugar. Adding more is not better; keep to the teaspoon listed.',
      },
      {
        triggers: ['boiling water', 'boil the water', 'hot water'],
        answer: 'Use warm water, not boiling. Very hot water makes the drink unsafe to sip straight away and changes the taste of the honey.',
      },
      {
        triggers: ['vegan', 'no honey', 'without honey'],
        answer: 'Honey is the sweetener in this preparation, and I do not have a tested replacement for it. Without honey this is simply warm lemon water.',
      },
      {
        triggers: ['fridge', 'store', 'leftover', 'keep it'],
        answer: 'This is best drunk fresh. If you make extra, keep it covered in the fridge and use it within a day; discard it if it smells or looks odd.',
      },
    ],
    suggestedQuestions: [
      'Is honey safe for my child?',
      'How much honey should I use?',
      'Should the water be boiling?',
      'How do I squeeze the lemon?',
    ],
  },

  'tulsi-honey-sip': {
    summary: 'A light tulsi leaf infusion with a little honey stirred in once it has cooled. Comfort only — never for a child under 12 months.',
    prepTips: {
      tulsi: prepTip('tulsi'),
      honey: prepTip('honey'),
    },
    glossary: {
      steep: 'Let the leaves sit in hot water with the heat off, so the flavour comes out gently.',
      covered: 'Put a lid, saucer or small plate over the cup to keep the steam and aroma in.',
      strain,
      teaspoon: TEASPOON_TEXT,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Boil the water, pour it over the washed tulsi leaves, and let them sit in the hot water.',
      'Cover the cup so the aroma stays in, wait a few minutes, then pour it through a sieve into another cup.',
      'Wait until the drink is warm rather than hot before stirring in one level teaspoon of honey.',
    ],
    stepTerms: [['steep', 'covered'], ['strain'], ['teaspoon']],
    timing: 'Steep for roughly 3 to 5 minutes after pouring the hot water. Longer can taste bitter. The recipe gives no exact minutes, so taste and smell are the guide.',
    faqs: [
      {
        triggers: ['baby', 'infant', '12 months', 'one year old', '1 year old', 'toddler', 'child', 'kid'],
        answer: 'Honey must never be given to a child under 12 months because of infant botulism risk. For a baby, offer only breast milk or formula. For an older child, keep the honey to half a teaspoon or less.',
      },
      {
        triggers: ['holy basil', 'dried tulsi', 'tulsi powder'],
        answer: 'Tulsi is also called holy basil. This preparation uses fresh leaves; dried leaves and powder measure differently, so I do not have a reliable amount to swap in.',
      },
      {
        triggers: ['sugar', 'jaggery', 'more honey'],
        answer: 'The recipe uses half a teaspoon of honey and no other sweetener. Keep it small — honey is still sugar.',
      },
      {
        triggers: ['fridge', 'store', 'leftover', 'reheat'],
        answer: 'Drink it fresh. If you must keep it, cool it quickly, cover it in the fridge and use it within a day. Reheat only to warm, never to boiling.',
      },
      {
        triggers: ['green tea', 'tea bag', 'teabag', 'milk'],
        answer: 'This is a tulsi leaf infusion only; the recipe does not include tea or milk.',
      },
    ],
    suggestedQuestions: [
      'Can I give this to my child?',
      'How long should it steep?',
      'How much honey goes in?',
      'Do I need to strain it?',
    ],
  },

  'pepper-turmeric-milk': {
    summary: 'Warm milk with a culinary pinch of turmeric and the smallest pinch of black pepper. A comfort drink, not a treatment.',
    prepTips: {
      milk: prepTip('milk'),
      turmeric: prepTip('turmeric'),
      'black pepper': prepTip('black pepper'),
    },
    glossary: {
      pinch: PINCH_TEXT,
      'very small pinch': 'Less than a pinch — just a light dusting between your thumb and one finger.',
      'gentle heat': 'A low setting that warms the milk slowly without a hard boil.',
      'dairy alternative': 'A plant-based milk such as oat, almond or soy — choose one you know suits you.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Pour the milk into a pan on a low heat and stay nearby, because milk can rise and spill over quickly.',
      'Add the small pinch of turmeric and the very small pinch of pepper, then stir until there are no dry specks left.',
      'Take the pan off the heat and wait until the drink is comfortable to sip.',
    ],
    stepTerms: [['gentle heat'], ['pinch', 'very small pinch'], []],
    timing: 'Warm it gently until it steams with small bubbles at the edge. There is no need for a hard boil, and the recipe gives no exact minutes.',
    faqs: [
      {
        triggers: ['more pepper', 'how much pepper', 'extra pepper'],
        answer: 'Only a very small pinch of pepper. More can taste harsh and irritate the stomach; keep to the amount listed.',
      },
      {
        triggers: ['plant milk', 'oat milk', 'almond milk', 'soy milk', 'non dairy', 'lactose', 'milk allergy'],
        answer: 'The recipe allows milk or a suitable non-dairy alternative. Choose one you already know suits you, and read the label if you have an allergy or intolerance.',
      },
      {
        triggers: ['stomach', 'ulcer', 'reflux', 'heartburn'],
        answer: 'Pepper can irritate the stomach. If you have an ulcer, severe reflux or stomach pain, skip this drink and speak to a clinician.',
      },
      {
        triggers: ['boil', 'boil over', 'curdle'],
        answer: 'Warm it gently and do not let it boil hard. If it curdles, throw it away.',
      },
      {
        triggers: ['pregnan', 'breastfeed'],
        answer: 'Culinary pinches are generally treated as food, but ask your clinician before using turmeric or pepper regularly in pregnancy or while breastfeeding.',
      },
    ],
    suggestedQuestions: [
      'How much pepper should I add?',
      'Can I use plant milk?',
      'Do I need to boil it?',
      'Is pepper safe for children?',
    ],
  },

  'fennel-mint-sip': {
    summary: 'A light fennel and mint water taken after a meal. It is a comfort drink, not a digestive medicine.',
    prepTips: {
      fennel: prepTip('fennel'),
      mint: prepTip('mint'),
    },
    glossary: {
      'lightly crush': 'Press the seeds with the back of a spoon until they crack, without grinding them to powder.',
      steep: 'Let the leaves sit in hot water with the heat off, so the flavour comes out gently.',
      covered: 'Put a lid, saucer or small plate over the cup to keep the aroma in.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Press the fennel seeds with the back of a spoon until they crack. This releases the flavour without turning them into powder.',
      'Warm the water with the cracked fennel until it steams. Then turn off the heat and add the torn mint leaves — boiling mint makes it bitter.',
      'Cover the cup for a few minutes, then pour it through a sieve and wait until it is comfortably warm.',
    ],
    stepTerms: [['lightly crush'], ['steep'], ['covered', 'strain']],
    timing: 'Warm the fennel for a few minutes until the water smells sweet, then take it off the heat before adding mint. Let it stand covered for 3 to 5 minutes. The recipe gives no exact minutes, so smell and taste are the guide.',
    faqs: [
      {
        triggers: ['fennel powder', 'ground fennel', 'saunf powder'],
        answer: 'The recipe is written for whole fennel seeds, which are strained out. Ground fennel measures differently and clouds the drink, so I do not have a reliable amount to swap in.',
      },
      {
        triggers: ['dried mint', 'mint powder', 'pudina powder'],
        answer: 'This preparation uses fresh mint leaves. Dried mint and powder taste very different, so I will not guess an amount.',
      },
      {
        triggers: ['sugar', 'honey', 'jaggery', 'sweeten'],
        answer: 'The recipe has no sweetener. Keep any added sugar small, and never give honey to a child under 12 months.',
      },
      {
        triggers: ['stomach', 'bloating', 'gas', 'acidity', 'reflux'],
        answer: 'This is a comfort drink for mild, occasional fullness. It does not treat reflux, ulcers or persistent pain. Severe, one-sided or worsening stomach pain needs a clinician, not a drink.',
      },
      {
        triggers: ['pregnan', 'breastfeed'],
        answer: 'Culinary amounts of fennel and mint are common in pregnancy. Ask your clinician before drinking it regularly, particularly with any abdominal pain or bleeding.',
      },
    ],
    suggestedQuestions: [
      'How much fennel should I use?',
      'Should I crush the seeds?',
      'How long should it steep?',
      'Can I add honey?',
    ],
  },

  'coriander-cumin-water': {
    summary: 'A cool coriander and cumin water. A refreshing food drink, not a cooling treatment.',
    prepTips: {
      coriander: prepTip('coriander'),
      cumin: prepTip('cumin'),
    },
    glossary: {
      'roughly tear': 'Pull the leaves into smaller pieces with your fingers — no knife needed.',
      'lightly crush': 'Press the seeds with the back of a spoon until they crack.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Rinse the coriander in a bowl of water so grit sinks, then lift the leaves out and tear them roughly.',
      'Crack the cumin seeds with the back of a spoon so their flavour comes out.',
      'Stir both into drinking water and leave it for a few minutes. Strain it if you prefer a clear drink.',
    ],
    stepTerms: [['roughly tear', 'lightly crush'], ['lightly crush'], ['strain']],
    timing: 'There is nothing to cook. Leave the leaves and seeds in the water for about 5 minutes so the flavour comes out, then strain if you like. It is best drunk fresh.',
    faqs: [
      {
        triggers: ['hot day', 'heat', 'sun', 'heatstroke', 'heat stroke'],
        answer: 'This is only a refreshing drink. Heat stroke is an emergency: it causes high body temperature, confusion, and sometimes collapse. Cool the person and call emergency services — do not rely on a flavoured water.',
      },
      {
        triggers: ['cumin powder', 'ground cumin'],
        answer: 'Whole cumin seeds are what the recipe lists, and they can be strained out. Ground cumin will cloud the water, so I do not have a reliable swap.',
      },
      {
        triggers: ['salt', 'sugar', 'lemon'],
        answer: 'The recipe does not include salt, sugar or lemon. Keep to the ingredients listed.',
      },
      {
        triggers: ['pregnan', 'breastfeed'],
        answer: 'Culinary amounts are usual in pregnancy. Keep it as an ordinary food drink rather than a regular herbal preparation.',
      },
    ],
    suggestedQuestions: [
      'How do I wash coriander?',
      'Do I need to crush the cumin?',
      'Should I strain it?',
      'Is this safe in hot weather?',
    ],
  },

  'cardamom-cinnamon-milk': {
    summary: 'Warm milk with one cardamom pod and a very small pinch of cinnamon. A comfort drink, not a tonic.',
    prepTips: {
      milk: prepTip('milk'),
      cardamom: prepTip('cardamom'),
      cinnamon: prepTip('cinnamon'),
    },
    glossary: {
      'green cardamom pod': 'The small pale-green pod sold whole. One pod flavours a cup.',
      crush: 'Press the pod until it splits so the seeds inside are exposed.',
      'very small pinch': 'Less than a pinch — just a light dusting between your thumb and one finger.',
      'gentle heat': 'A low setting that warms the milk slowly without a hard boil.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Press one cardamom pod until it splits. That lets the seeds inside flavour the milk.',
      'Warm the milk with the cardamom and a very small pinch of cinnamon on a low heat. Stay nearby, because milk rises quickly.',
      'Pour it through a sieve if you prefer, then wait until it is comfortable to sip.',
    ],
    stepTerms: [['crush', 'green cardamom pod'], ['gentle heat', 'very small pinch'], ['strain']],
    timing: 'Warm it gently until it steams with small bubbles at the edge — a few minutes. It does not need to boil, and the recipe gives no exact time.',
    faqs: [
      {
        triggers: ['more cardamom', 'extra cardamom', 'how much cardamom'],
        answer: 'One pod is enough for a cup. More becomes bitter and overpowering; keep to the single pod listed.',
      },
      {
        triggers: ['plant milk', 'oat milk', 'almond milk', 'soy milk', 'lactose', 'milk allergy'],
        answer: 'The recipe allows milk or a suitable non-dairy alternative. Choose one you already know suits you, and read the label if you have an allergy.',
      },
      {
        triggers: ['tired', 'fatigue', 'energy', 'sleep'],
        answer: 'This is a warm drink, not a tonic for tiredness or sleep. Tiredness that lasts for weeks, or comes with weight loss or breathlessness, needs medical assessment.',
      },
      {
        triggers: ['cinnamon', 'coumarin'],
        answer: 'Keep cinnamon to a very small pinch. Cassia cinnamon contains coumarin, so large or daily amounts are best avoided, especially with liver conditions.',
      },
    ],
    suggestedQuestions: [
      'How do I crush cardamom?',
      'How much cinnamon should I add?',
      'Can I use plant milk?',
      'Do I need to strain it?',
    ],
  },

  'mint-lemon-cooler': {
    summary: 'Cool water with fresh mint and a squeeze of lemon. A refreshing drink, not a decongestant.',
    prepTips: {
      mint: prepTip('mint'),
      lemon: prepTip('lemon'),
    },
    glossary: {
      'tear lightly': 'Pull the leaves into pieces with your fingers so the aroma comes out.',
      squeeze: 'A little juice pressed from a lemon wedge — a quick gentle squeeze, not a whole lemon.',
      strain,
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Rinse the mint leaves, then tear them lightly. Tearing releases the aroma without making the drink bitter.',
      'Add the leaves to drinking water with a small squeeze of lemon.',
      'Leave it for a few minutes so the flavour comes out, then sip. Strain it if you prefer.',
    ],
    stepTerms: [['tear lightly'], ['squeeze'], ['strain']],
    timing: 'There is nothing to cook. Leave it for about 3 to 5 minutes and drink it fresh. Mint turns dark and bitter if it sits for hours.',
    faqs: [
      {
        triggers: ['blocked nose', 'stuffy nose', 'congestion', 'decongest'],
        answer: 'This drink does not clear a blocked nose. A cool drink and a comfortable room may help you feel fresher, but congestion from a cold or allergy is not treated by mint water.',
      },
      {
        triggers: ['steam', 'steam inhalation', 'bowl of hot water'],
        answer: 'Please do not use a bowl of boiling water for steam, and never around a child — scalding is a real risk. Warm drinks and rest are safer.',
      },
      {
        triggers: ['baby', 'infant', 'child', 'kid'],
        answer: 'This is a food drink for older children. Babies should have breast milk or formula plus usual foods, not mint water.',
      },
      {
        triggers: ['sugar', 'honey', 'sweeten'],
        answer: 'The recipe has no sweetener. Keep any added sugar small, and never give honey to a child under 12 months.',
      },
    ],
    suggestedQuestions: [
      'Should I chop the mint?',
      'How much lemon should I add?',
      'Will this clear my nose?',
      'Can I make it with cold water?',
    ],
  },

  'salt-water-gargle': {
    summary: 'A warm salt-water rinse for a scratchy throat. Gargle and spit — never swallow.',
    prepTips: {
      water: prepTip('water'),
      salt: prepTip('salt'),
    },
    glossary: {
      gargle: 'Take a mouthful, tilt your head back slightly and let the water bubble at the back of your throat for a few seconds, then spit it out.',
      dissolve: 'Stir until you can no longer see or feel grains of salt at the bottom of the glass.',
      'spit out': 'Empty your mouth into the sink. Do not swallow the salty water.',
      teaspoon: TEASPOON_TEXT,
    },
    stepExplanations: [
      'Stir a level quarter teaspoon of salt into about half a glass of warm water until no grains are left.',
      'Take a mouthful and gargle gently at the back of your throat for a few seconds. Do not swallow it.',
      'Spit it out into the sink. Make a fresh glass next time; do not keep leftovers.',
    ],
    stepTerms: [['dissolve'], ['gargle'], ['spit out']],
    timing: 'Gargle for a few seconds, not minutes — roughly 10 to 30 seconds is enough. A few times a day is plenty; more salt is not better.',
    faqs: [
      {
        triggers: ['swallow', 'drank it', 'swallowed'],
        answer: 'Do not swallow the salty water. A small accidental sip is unlikely to be harmful for most adults, but do not repeat it. If a child swallows it, or if you have been told to limit salt, contact a pharmacist or clinician for advice.',
      },
      {
        triggers: ['child', 'kid', 'baby', 'infant', 'toddler'],
        answer: 'Salt-water gargling is only for children aged 6 and over who can reliably gargle and spit, with adult supervision. Babies and toddlers should never do this — they may swallow the water or choke.',
      },
      {
        triggers: ['how much salt', 'more salt', 'stronger'],
        answer: 'A level quarter teaspoon in about half a glass of warm water. A stronger mix does not work better and stings more.',
      },
      {
        triggers: ['heart', 'kidney', 'blood pressure', 'salt restriction'],
        answer: 'If you have been advised to limit salt because of a heart or kidney condition, ask your clinician before gargling with salt water, and never swallow it.',
      },
    ],
    suggestedQuestions: [
      'How much salt do I use?',
      'Do I swallow it?',
      'Can my child gargle this?',
      'How long should I gargle?',
    ],
  },

    'hydration-comfort': {
    summary: 'Plain water, sipped slowly. The simplest comfort measure in any kitchen.',
    prepTips: {
      water: prepTip('water'),
    },
    glossary: {
      'small sips': 'Little mouthfuls taken slowly, rather than drinking the whole glass at once.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Pour a glass of clean drinking water — the same water you would use for tea or cooking.',
      'Take small sips rather than drinking it all at once, especially if you feel unwell.',
      'Keep the glass nearby and sip through the day if you can.',
    ],
    stepTerms: [['small sips'], ['small sips'], []],
    timing: 'There is nothing to prepare. Sip as you feel thirsty; there is no set amount, unless a clinician has given you a fluid limit.',
    faqs: [
      {
        triggers: ['how much water', 'how many glasses', 'target', 'litres', 'liters'],
        answer: 'This app does not set a water target. Drink to thirst, and take small sips regularly if you are unwell. If a clinician has given you a fluid limit for a heart or kidney condition, follow that instead.',
      },
      {
        triggers: ['cannot keep fluids', 'vomiting', 'vomit', 'throwing up'],
        answer: 'If you cannot keep fluids down, are vomiting repeatedly, or feel drowsy, that needs medical advice — especially for a baby or an older person. Do not force large drinks.',
      },
      {
        triggers: ['baby', 'infant', 'newborn'],
        answer: 'Babies under 6 months should have only breast milk or formula. Do not give extra water without medical advice.',
      },
      {
        triggers: ['cold water', 'warm water', 'room temperature'],
        answer: 'Any clean drinking water is fine — cool, room temperature or comfortably warm. Avoid very hot water.',
      },
    ],
    suggestedQuestions: [
      'How much water should I drink?',
      'Should it be warm or cold?',
      'Is this safe for a baby?',
      'What if I cannot keep fluids down?',
    ],
  },
  'plain-comfort-food': {
    summary: 'A small amount of plain, soft, unsalted food — for example plain rice, simple gruel, or plain toast or biscuits for mild nausea. Comfort and nourishment only.',
    prepTips: {
      rice: prepTip('rice'),
    },
    glossary: {
      'plain food': 'Food with no strong spice, rich sauce, fat or strong flavour added — just the basic ingredient and a little water or a suitable liquid.',
      'small portion': 'A few spoonfuls, or one small piece — enough to feel comfortable, not a full meal.',
      'soft': 'Easy to break apart with a fork or spoon and easy to swallow; not hard, crunchy or tough.',
      cup: CUP_TEXT,
    },
    stepExplanations: [
      'Choose a plain, soft food you already know suits you — plain rice, a simple gruel or congee-style comfort food, or plain toast or biscuits for mild nausea.',
      'Make it with water or a suitable thin liquid, and keep it plain: no strong spices, no rich or fatty additions.',
      'Eat a small amount slowly, and stop as soon as you feel full or uncomfortable.',
    ],
    stepTerms: [['plain food'], ['small portion'], ['soft']],
    timing: 'There is no exact cooking time here because the preparation is chosen by what you already have at home. Make it gently and serve it warm or at room temperature.',
    faqs: [
      {
        triggers: ['rice', 'roti', 'bread', 'toast', 'biscuit', 'eat'],
        answer: 'Plain rice, simple gruel, plain toast or plain biscuits are all reasonable options if they suit you. Choose one you know you can eat comfortably, and keep it plain.',
      },
      {
        triggers: ['spice', 'masala', 'oil', 'ghee', 'salt', 'seasoning'],
        answer: 'Keep this preparation plain. Strong spices, oil, ghee and heavy salt can irritate a sensitive stomach, so leave them out while you feel unwell.',
      },
      {
        triggers: ['how much', 'portion', 'full meal', 'eat it all'],
        answer: 'Keep it to a small amount. A few spoonfuls or one small piece is enough to test whether it feels agreeable — stop when you feel full or uncomfortable.',
      },
      {
        triggers: ['stomach pain', 'abdominal', 'belly', 'cramp', 'appendicitis'],
        answer: 'A bland meal is only comfort for mild, occasional stomach discomfort. Severe, one-sided, persistent or worsening pain, repeated vomiting, blood, or fever needs a clinician — do not use food to delay that.',
      },
      {
        triggers: ['milk', 'dairy', 'lactose', 'allergy'],
        answer: 'This preparation itself has no milk, but check the labels of any rice, bread, toast or biscuits you use for wheat, gluten or other allergens if you have a known allergy.',
      },
    ],
    suggestedQuestions: [
      'What can I eat when my stomach feels upset?',
      'Should I keep it plain?',
      'How much should I eat?',
      'Is this safe for my child?',
    ],
  },
};
export function getRecipeGuide(id?: string): RecipeGuide | undefined {
  if (!id) return undefined;
  if (GUIDES[id]) return GUIDES[id];
  const recipe = RECIPES.find((item) => item.id === id);
  if (!recipe) return undefined;
  // Newer preparations use the recipe data itself as the guide. The safety
  // fields are the same ones shown on the recipe page, so nothing is invented.
  return {
    summary: recipe.mayHelp,
    prepTips: {},
    glossary: {},
    stepExplanations: recipe.steps,
    stepTerms: recipe.steps.map(() => []),
    timing: `About ${recipe.time}. Follow the steps in order and keep the amounts as listed.`,
    faqs: [
      { triggers: ['safe', 'child', 'kid', 'baby', 'age'], answer: recipe.ageNote },
      { triggers: ['allergy', 'allergic'], answer: recipe.allergyNote },
      { triggers: ['medicine', 'medication', 'tablet', 'pharmacist'], answer: recipe.interactions },
      { triggers: ['pregnan', 'breastfeed'], answer: recipe.pregnancyNote },
    ],
    suggestedQuestions: ['Is this safe for my child?', 'What if I am allergic?', 'Can I take it with my medicine?'],
  };
}


