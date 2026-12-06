/**
 * Deterministic, local kitchen assistant.
 *
 * It only explains the selected recipe and its hand-written guide. There is no
 * network call and no model. To add a real AI service later, keep this exported
 * interface (`answerKitchenQuestion`) and swap the implementation behind it.
 */
import { getMeasurement, INGREDIENT_PREP, measurementForQuestion, measurementForQuantity, type GuideRef } from './kitchen-guides';
import type { RecipeGuide } from './recipe-guides';
import type { Recipe } from './wellness-engine';

export type AssistantReply = { text: string; chips: string[]; guide?: GuideRef };

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/½/g, ' half ')
    .replace(/¼/g, ' quarter ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9% ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasAny = (text: string, words: string[]) => words.some((word) => text.includes(word));

const EMERGENCY = [
  'chest pain',
  'chest pressure',
  'cannot breathe',
  "can't breathe",
  'cant breathe',
  'trouble breathing',
  'difficulty breathing',
  'shortness of breath',
  'blue lips',
  'seizure',
  'unconscious',
  'unresponsive',
  'fainted',
  'fainting',
  'collapsed',
  'severe bleeding',
  'bleeding',
  'emergency',
  'ambulance',
  'confusion',
  'confused',
  'dehydrated',
  'cannot keep fluids',
];

const MEDICAL = [
  'dose',
  'dosage',
  'medicine',
  'medication',
  'antibiotic',
  'paracetamol',
  'acetaminophen',
  'ibuprofen',
  'prescription',
  'cure',
  'cures',
  'curing',
  'treat',
  'treats',
  'treatment',
  'diagnose',
  'diagnosis',
  'infection',
];

const SYMPTOM_REDIRECT = [
  'fever',
  'vomit',
  'diarrhea',
  'diarrhoea',
  'blood',
  'severe',
  'getting worse',
  'worsening',
  'rash',
  'swelling',
  'dizzy',
  'dizziness',
];

const CHILD_WORDS = ['child', 'children', 'kid', 'kids', 'baby', 'babies', 'infant', 'toddler', '12 months', 'one year old', '1 year old'];

const STEP_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/** Whole-word greeting so words like "which" do not count as a hello. */
const GREETING = /\b(hi|hey|hello|help)\b/;

function emergencyReply(): AssistantReply {
  return {
    text: 'That sounds like something a kitchen preparation cannot help with. Please use the app’s medical safety guidance: if you have chest pain or pressure, trouble breathing, fainting, confusion, a seizure, blue lips, or symptoms that are getting worse quickly, seek urgent in-person help now. I will not suggest a preparation for this.',
    chips: [],
  };
}

function medicalReply(): AssistantReply {
  return {
    text: 'I can’t give medical advice, medicine names, doses, or claim that a preparation treats or cures anything. This drink is comfort care only. Please ask a clinician or pharmacist about medicines, doses, or whether a preparation suits you.',
    chips: [],
  };
}

function symptomReply(recipe: Recipe): AssistantReply {
  return {
    text: `I can’t assess symptoms like that, and ${recipe.title.toLowerCase()} is not a treatment. Please use the app’s medical safety guidance, and speak to a clinician if symptoms are severe, lasting, or getting worse. For a baby under 3 months, fever needs urgent medical evaluation.`,
    chips: [],
  };
}

const lowerFirst = (value: string) => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;

function amountFor(recipe: Recipe, ingredient: string) {
  return recipe.quantities.find((quantity) => quantity.toLowerCase().includes(ingredient));
}

function listQuantities(recipe: Recipe) {
  return recipe.quantities.map((quantity) => `• ${quantity}`).join('\n');
}

/** Show the matching measurement or ingredient diagram alongside an amount. */
function guideForAmount(ingredient: string, amount: string): GuideRef | undefined {
  const measurement = measurementForQuantity(amount);
  if (measurement) return { kind: 'measurement', id: measurement };
  return INGREDIENT_PREP[ingredient] ? { kind: 'ingredient', id: ingredient } : undefined;
}

export function answerKitchenQuestion(rawQuestion: string, recipe: Recipe, guide: RecipeGuide): AssistantReply {
  const text = normalize(rawQuestion);
  const chips = guide.suggestedQuestions;
  const reply = (body: string, extraChips: string[] = chips, guideRef?: GuideRef): AssistantReply => ({ text: body, chips: extraChips, ...(guideRef ? { guide: guideRef } : {}) });

  if (!text) {
    return reply('Type a question about the ingredients, measurements or steps, and I’ll do my best to help.');
  }

  if (hasAny(text, EMERGENCY)) return emergencyReply();
  if (hasAny(text, MEDICAL)) return medicalReply();
  if (hasAny(text, SYMPTOM_REDIRECT)) return symptomReply(recipe);

  if (hasAny(text, ['allerg', 'intoleran'])) {
    return reply(
      `Never use a preparation that contains something you are allergic to. This one uses ${recipe.ingredients.join(', ')}. If you are unsure about an allergy, check with a clinician or pharmacist first — the app’s allergy filter is only a starting point.`,
    );
  }

  if (hasAny(text, ['pregnan', 'breastfeed', 'breast feed', 'nursing'])) {
    return reply(
      'If you are pregnant or breastfeeding, ask a clinician or pharmacist before using herbal preparations. I can’t judge whether this one is suitable for you.',
    );
  }

  if (text.includes('honey')) {
    return reply(
      `This preparation does not include honey, so I wouldn’t add it to the recipe. Never give honey to a child under 12 months — it can cause infant botulism.`,
    );
  }

  if (hasAny(text, CHILD_WORDS) || hasAny(text, ['safe for my son', 'safe for my daughter'])) {
    return reply(
      'For a baby or young child, check with a clinician before giving any herbal drink. Serve it only comfortably warm, not hot, and never give honey to a child under 12 months. The app also sends fever in a baby under 3 months to urgent care.',
    );
  }

  const measurement = measurementForQuestion(text);
  if (measurement) {
    return reply(getMeasurement(measurement)?.explanation ?? '', chips, { kind: 'measurement', id: measurement });
  }

  if (hasAny(text, ['what do i need', 'what ingredients', 'which ingredients', 'shopping list', 'ingredients list'])) {
    return reply(`For ${recipe.title} you need:\n${listQuantities(recipe)}\nIt takes about ${recipe.time}.`, []);
  }

  if (hasAny(text, ['why was this shown', 'why did you show', 'why this recipe', 'what is this for', 'what does it help'])) {
    return reply(`${recipe.mayHelp} ${recipe.limitations} It was selected because: ${recipe.rule}`);
  }

  const stepMatch = text.match(/step\s*(one|two|three|four|five|six|\d+)/);
  if (stepMatch) {
    const token = stepMatch[1];
    const index = Number(token) || STEP_WORDS[token] || 0;
    const step = recipe.steps[index - 1];
    if (!step) return reply(`This preparation has ${recipe.steps.length} steps, so there is no step ${index}.`);
    const explanation = guide.stepExplanations[index - 1];
    return reply(`Step ${index}: ${step}${explanation ? `\n\nIn simple words: ${explanation}` : ''}`, [
      `Explain step ${Math.min(index + 1, recipe.steps.length)}`,
      'How long should I simmer it?',
      'What does simmer mean?',
    ]);
  }

  const ingredient = Object.keys(guide.prepTips).find((name) => text.includes(name));
  const wantsAmount = hasAny(text, ['how much', 'how many', 'quantity', 'amount', 'measure']);
  const mentionsWater = text.includes('water');

  if (wantsAmount && mentionsWater) {
    const waterAmount = amountFor(recipe, 'water');
    if (waterAmount) return reply(`You need ${lowerFirst(waterAmount)}. Use drinking water, the same water you would use for tea or cooking.`, chips, { kind: 'measurement', id: 'cup' });
    return reply(`This preparation does not use water. Here is what it needs:\n${listQuantities(recipe)}`, []);
  }

  if (wantsAmount && ingredient) {
    const amount = amountFor(recipe, ingredient);
    if (amount) return reply(`The recipe uses ${lowerFirst(amount)}. ${guide.prepTips[ingredient] ?? ''}`.trim(), chips, guideForAmount(ingredient, amount));
  }

  if (wantsAmount && !ingredient && !mentionsWater) {
    return reply(`Here are the amounts for ${recipe.title}:\n${listQuantities(recipe)}`, []);
  }

  if (ingredient && hasAny(text, ['peel', 'skin', 'cut', 'chop', 'slice', 'prepare', 'wash', 'clean', 'grind', 'crush', 'whole'])) {
    return reply(
      guide.prepTips[ingredient] ?? `I only have the recipe’s own note for ${ingredient}, so I won’t add anything beyond it.`,
      chips,
      INGREDIENT_PREP[ingredient] ? { kind: 'ingredient', id: ingredient } : undefined,
    );
  }

  for (const faq of guide.faqs) {
    if (faq.triggers.some((trigger) => text.includes(trigger))) {
      return reply(faq.answer);
    }
  }

  const asksDefinition = hasAny(text, ['mean', 'means', 'what is', 'whats', 'definition', 'explain', 'understand']);
  if (asksDefinition) {
    const term = Object.keys(guide.glossary)
      .filter((key) => text.includes(key))
      .sort((a, b) => b.length - a.length)[0];
    if (term) return reply(`${term[0].toUpperCase()}${term.slice(1)}: ${guide.glossary[term]}`);
  }

  if (hasAny(text, ['how long', 'minutes', 'boil', 'simmer', 'steep', 'overcook', 'undercook', 'done'])) {
    return reply(guide.timing);
  }

  if (hasAny(text, ['hot', 'warm', 'temperature', 'burn', 'too cool', 'comfortable'])) {
    return reply(
      'Serve it comfortably warm rather than hot. Test a small drop on your wrist or lip first, especially for a child. If it is still steaming heavily, wait a few minutes.',
    );
  }

  if (hasAny(text, ['fridge', 'store', 'leftover', 'reheat', 'keep it', 'shelf life'])) {
    return reply(
      'If you make extra, cool it quickly, keep it covered in the fridge, and use it within a day. Reheat it to comfortably warm and throw it away if it smells or looks odd.',
    );
  }

  if (hasAny(text, ['substitute', 'replace', 'instead of', "don't have", 'dont have', 'ran out', 'swap'])) {
    return reply(
      `The recipe is written for these ingredients: ${recipe.ingredients.join(', ')}. I don’t have tested substitutions, so I’d rather not guess — changing amounts or ingredients means it is no longer the preparation listed.`,
    );
  }

  if (hasAny(text, ['add', 'extra', 'more of'])) {
    return reply(
      `I can only guide the preparation as written, with ${recipe.ingredients.join(', ')}. Adding other ingredients changes the recipe, and I don’t have reliable guidance for that.`,
    );
  }

  if (hasAny(text, ['double', 'halve', 'batch', 'serves', 'serving'])) {
    return reply('I don’t have tested guidance for changing the batch size, so I’d keep to the amounts written in the recipe.');
  }

  if (GREETING.test(text) || text.includes('what can you do')) {
    return reply(
      `I can explain ${recipe.title} — its ingredients, measurements, steps and cooking words. Ask me things like “how do I cut ginger?”, “how much water do I need?” or “explain step 2”. I can’t give medical advice.`,
    );
  }

  if (hasAny(text, ['safe', 'suitable', 'okay for me', 'ok for me'])) {
    return reply(
      'I can only describe the recipe and the safety notes already shown. Whether it suits you depends on allergies, medicines, pregnancy and medical conditions — please check with a clinician or pharmacist if any of those apply.',
    );
  }

  return reply(
    `I don’t have a reliable answer for that, so I won’t guess. I can help with the ingredients, measurements, steps and cooking terms in ${recipe.title}, and anything medical should go to a clinician or pharmacist.`,
  );
}
