/**
 * SWANIRMIT ingredient knowledge library.
 *
 * Everything here is general educational information: ordinary household uses,
 * how an ingredient is used in food, storage, and the cautions that matter.
 * Traditional use is labelled as traditional use. Nothing here is a cure claim,
 * a dose, a diagnosis or a replacement for professional care.
 */

export type IngredientCategory =
  | 'Herbs & leaves'
  | 'Spices'
  | 'Fruits'
  | 'Dairy & alternatives'
  | 'Sweeteners'
  | 'Other household';

export const INGREDIENT_CATEGORIES: IngredientCategory[] = [
  'Herbs & leaves',
  'Spices',
  'Fruits',
  'Dairy & alternatives',
  'Sweeteners',
  'Other household',
];

/** How a statement in the library should be read. */
export type KnowledgeKind = 'traditional' | 'food' | 'general';

export type KitchenIngredient = {
  /** Matches the ingredient name used by the wellness engine. */
  id: string;
  label: string;
  icon: string;
  category: IngredientCategory;
  /** One plain sentence for cards and search results. */
  summary: string;
  householdUses: string[];
  traditionalContext: string;
  foodPreparation: string;
  storage: string[];
  cautions: string[];
  allergy: string;
  age: string;
  pregnancy: string;
  medication: string;
  /** Plain-language reminder of what kind of knowledge this is. */
  knowledgeNote: string;
  /** Colours for the illustrated tile. */
  tone: { background: string; accent: string };
};

export const INGREDIENTS: KitchenIngredient[] = [
  {
    id: 'tulsi',
    label: 'Tulsi',
    icon: '🌿',
    category: 'Herbs & leaves',
    summary: 'Holy basil, a familiar garden herb used in everyday Indian kitchens and courtyards.',
    householdUses: [
      'Fresh leaves are used to make a light, aromatic infusion.',
      'Leaves are added to some home kadha-style drinks and to everyday cooking.',
      'A pot of tulsi is often kept near a window or doorway in Indian homes.',
    ],
    traditionalContext:
      'Tulsi (holy basil) has a long cultural and household presence in India. It is commonly described in traditional practice as a warming everyday herb, and it is often offered as a simple infusion during cold weather. Those descriptions are traditional use, not proof that it treats an illness.',
    foodPreparation:
      'Leaves are rinsed and used fresh. They are usually steeped in hot water rather than boiled hard, because a long, hard boil makes the drink bitter. Some households add the leaves to tea or to a light soup.',
    storage: [
      'Keep fresh leaves dry and loosely wrapped in the refrigerator for a few days.',
      'Stand the stems in a little water if you plan to use them within a day or two.',
      'Dried leaves stay best in a closed jar away from sunlight and damp.',
    ],
    cautions: [
      'Skip it if tulsi has caused a reaction before.',
      'Herbal infusions are best kept occasional rather than treated as a daily medicine.',
      'Do not use a herbal drink to delay care for a symptom that is severe or worsening.',
    ],
    allergy:
      'Tulsi is a basil-family herb. Avoid it if you have reacted to basil or similar herbs. If you have a pollen allergy, mention tulsi to a pharmacist or clinician before using it regularly.',
    age:
      'A small, weak, warm infusion may suit older children. Herbal drinks are not for babies. Never add honey for a child under 12 months.',
    pregnancy:
      'Ask your clinician before drinking tulsi regularly in pregnancy or while breastfeeding, particularly if you have had bleeding or a threatened miscarriage.',
    medication:
      'Tulsi may interact with blood thinners, diabetes medicines and blood-pressure medicines. Ask a pharmacist before using it regularly if you take any of these.',
    knowledgeNote:
      'Traditional household use. There is no claim here that tulsi cures or prevents any disease.',
    tone: { background: '#E7F0D8', accent: '#5C8B3C' },
  },
  {
    id: 'ginger',
    label: 'Ginger',
    icon: '🫚',
    category: 'Spices',
    summary: 'A warm rhizome used across Indian cooking, from everyday dal to a simple evening drink.',
    householdUses: [
      'Sliced or crushed into tea, warm water and cooking.',
      'Grated into marinades, curries and stir-fries.',
      'Used in some households for a warm drink on a cool day.',
    ],
    traditionalContext:
      'Ginger is one of the most widely used kitchen ingredients in India. In traditional household practice it is described as warming, and it appears in simple drinks taken when the throat feels dry or the weather is cold. That is traditional use, described as such.',
    foodPreparation:
      'Wash the rhizome, rub off loose soil, and cut across the fibres into thin coins or juliennes. Fresh ginger is usually added early in cooking and sliced ginger is strained out of drinks.',
    storage: [
      'Keep fresh ginger in a cool, dry, airy place and use it within a week or two.',
      'Refrigerate cut pieces in a covered container.',
      'Freeze slices on a tray if you want them to last longer; use them straight from frozen.',
    ],
    cautions: [
      'Avoid it if ginger has caused a reaction before.',
      'A strong or concentrated ginger drink can irritate the mouth or stomach in some people.',
      'Ask a pharmacist first if you take blood-thinning medicines.',
    ],
    allergy:
      'Contains ginger. Avoid with a known ginger allergy. A citrus or spice sensitivity is separate, but mention both when you check.',
    age:
      'Small amounts in food are usual for older children. Do not give strong ginger drinks to babies or young toddlers. Never add honey under 12 months.',
    pregnancy:
      'Small culinary amounts are common in pregnancy. Check with your clinician before using ginger as a regular herbal drink, and avoid it if you have had unusual bleeding.',
    medication:
      'Ginger may interact with blood thinners and some diabetes or blood-pressure medicines. Ask a pharmacist if you take regular medication.',
    knowledgeNote:
      'Everyday food and comfort use. Traditional descriptions are not medical evidence.',
    tone: { background: '#F3E7D6', accent: '#B07A4A' },
  },
  {
    id: 'turmeric',
    label: 'Turmeric',
    icon: '🟡',
    category: 'Spices',
    summary: 'The golden kitchen spice used in almost every Indian savoury dish.',
    householdUses: [
      'A pinch in dal, vegetables, marinades and rice.',
      'A small pinch stirred into warm milk in some households.',
      'Used as a familiar kitchen colour and flavour base.',
    ],
    traditionalContext:
      'Turmeric has a central place in Indian cooking and in many traditional household practices. It is often described as warming and is used in small culinary pinches. Traditional descriptions should not be read as proof of a medical effect.',
    foodPreparation:
      'Use a clean, dry spoon. A small pinch is usual in a drink; a larger spoon is normal in a pot of dal. Turmeric stains, so keep it away from light fabrics and wipe spills quickly.',
    storage: [
      'Keep it in a closed jar away from sunlight, heat and steam.',
      'Use a dry spoon every time so it does not clump.',
      'Replace it when the colour fades or it smells flat.',
    ],
    cautions: [
      'Keep amounts to a culinary pinch in drinks.',
      'Ask a clinician before regular turmeric use if you have gallstones or bile-duct problems.',
      'Avoid it if it has upset your stomach before.',
    ],
    allergy:
      'Turmeric is a ginger-family spice. Avoid it if you have reacted to it or to related spices.',
    age:
      'A culinary pinch in food is usual for older children. Keep drinks to a small cup and skip strong spice for toddlers.',
    pregnancy:
      'A culinary pinch in food is generally treated as food. Keep it small, and ask your clinician before taking turmeric regularly or as a supplement in pregnancy.',
    medication:
      'Turmeric may interact with blood thinners and some diabetes or stomach medicines. Ask a pharmacist if you take regular medication.',
    knowledgeNote:
      'Everyday food use. No claim is made that turmeric cures or prevents illness.',
    tone: { background: '#FBEED4', accent: '#C6861F' },
  },
  {
    id: 'cumin',
    label: 'Cumin',
    icon: '🌾',
    category: 'Spices',
    summary: 'Small, warm seeds used for tempering and for a light after-meal water.',
    householdUses: [
      'Tempered in hot oil at the start of many dishes.',
      'Simmered in water and strained for a light after-meal drink.',
      'Ground into spice mixes and marinades.',
    ],
    traditionalContext:
      'Cumin is a basic Indian kitchen seed. A warm cumin water is a familiar household preparation after a heavy meal, traditionally taken in small sips for ordinary fullness. It is a comfort practice, not a treatment for a digestive disease.',
    foodPreparation:
      'Whole seeds are usually dry-roasted or tempered in oil. For a drink they are simmered briefly and strained out, so the seeds are not swallowed.',
    storage: [
      'Keep whole seeds in a closed jar away from light and heat.',
      'Ground cumin loses aroma faster; use it within a few months.',
      'Keep a dry spoon in the jar and avoid steam.',
    ],
    cautions: [
      'Avoid it if cumin has caused a reaction before.',
      'Do not use a spiced water to delay care for severe or persistent stomach pain.',
      'Strong spices can worsen reflux or gastritis for some people.',
    ],
    allergy:
      'Cumin is a seed spice. Avoid it if you have reacted to cumin or related seeds.',
    age:
      'Small culinary amounts are usual in family food. Spiced waters are for older children only, in small sips.',
    pregnancy:
      'Culinary amounts are common in pregnancy. Ask your clinician before a concentrated seed water, especially with abdominal pain or bleeding.',
    medication:
      'Cumin may affect blood clotting and blood sugar in large amounts. Ask a pharmacist if you take blood thinners or diabetes medicines.',
    knowledgeNote:
      'Traditional comfort practice and everyday food use, not a medical treatment.',
    tone: { background: '#F3E7D6', accent: '#9A7444' },
  },
  {
    id: 'ajwain',
    label: 'Ajwain',
    icon: '🌱',
    category: 'Spices',
    summary: 'Carom seed — small, strong and used sparingly in Indian home cooking.',
    householdUses: [
      'A pinch in parathas, pakoras and some dals.',
      'Simmered with cumin in water for a light after-meal drink.',
      'Used in some traditional household mixes for ordinary fullness.',
    ],
    traditionalContext:
      'Ajwain (carom seed) is a strongly aromatic household seed. It is traditionally used in small amounts in cooking and in simple warm waters after meals. Its strong taste is why recipes use only a quarter teaspoon or less.',
    foodPreparation:
      'Measure it level — the seeds are small and the flavour is strong. In drinks the seeds are simmered and then strained out; they are not eaten whole.',
    storage: [
      'Keep it in a small closed jar away from heat and sunlight.',
      'Its aroma fades over months; replace it when it smells weak.',
      'Use a dry spoon so the seeds do not clump.',
    ],
    cautions: [
      'Keep to the small amount in a recipe; more is not better.',
      'Avoid it if ajwain has caused a reaction before.',
      'Skip strong seed waters with reflux, gastritis or stomach ulcers.',
    ],
    allergy:
      'Ajwain is a seed spice. Avoid it if you have reacted to it or to related seeds.',
    age:
      'Only small culinary amounts for older children. Do not give spiced waters to babies or young toddlers.',
    pregnancy:
      'Culinary amounts are usual in food. Ask your clinician before a concentrated ajwain water, especially with any abdominal pain.',
    medication:
      'Ajwain may affect blood clotting and blood sugar in concentrated amounts. Ask a pharmacist if you take related medicines.',
    knowledgeNote:
      'Traditional household use in small culinary amounts, not a treatment.',
    tone: { background: '#EDEFD9', accent: '#8A8F45' },
  },
  {
    id: 'black pepper',
    label: 'Black pepper',
    icon: '⚫',
    category: 'Spices',
    summary: 'The everyday hot spice, used in pinches rather than spoonfuls in drinks.',
    householdUses: [
      'Freshly ground over eggs, soups, salads and dal.',
      'A very small pinch in some warm milk preparations.',
      'Used with turmeric in everyday cooking.',
    ],
    traditionalContext:
      'Black pepper is a long-standing Indian spice traded for centuries. In traditional household practice a very small pinch is sometimes added to warm milk, mainly because its warmth makes the drink taste fuller. That is culinary use, not a medicine.',
    foodPreparation:
      'Grind fresh when you can, or use ready-ground pepper. Add a very small pinch to a warm drink and taste before adding more. Pepper is strong and can irritate a sensitive stomach.',
    storage: [
      'Keep whole peppercorns in a closed jar away from light.',
      'Ground pepper loses aroma quickly; keep a small jar and refill it.',
      'Store away from steam and the stove.',
    ],
    cautions: [
      'Keep to a very small pinch in drinks.',
      'Skip it with an active stomach ulcer or severe reflux.',
      'Avoid it if pepper has caused a reaction before.',
    ],
    allergy:
      'Black pepper is a spice. Avoid it if you have reacted to pepper before.',
    age:
      'A little in family food is usual for older children. Skip strong pepper for young children and never add honey under 12 months.',
    pregnancy:
      'Culinary pinches are generally treated as food. Keep amounts small and ask your clinician before regular use in pregnancy.',
    medication:
      'Pepper may affect how some medicines are absorbed. Ask a pharmacist if you take regular medication.',
    knowledgeNote:
      'Everyday culinary use. No medicinal claim is made here.',
    tone: { background: '#EDEAE3', accent: '#5B534A' },
  },
  {
    id: 'lemon',
    label: 'Lemon',
    icon: '🍋',
    category: 'Fruits',
    summary: 'The everyday citrus used for a fresh squeeze in drinks and food.',
    householdUses: [
      'A squeeze over dal, rice, salads and cooked vegetables.',
      'A small squeeze in warm water or tea.',
      'Used to keep cut fruit from browning.',
    ],
    traditionalContext:
      'Lemon is used across Indian households for freshness and flavour. A small squeeze in a warm drink is a familiar comfort practice when the throat feels dry. It is an ordinary food ingredient, not a treatment.',
    foodPreparation:
      'Wash and dry the fruit, cut a wedge and squeeze gently, catching the pips. Add lemon at the end of a drink so the fresh taste stays. Roll it on the counter first if you want more juice.',
    storage: [
      'Keep whole lemons in a cool, airy place for about a week.',
      'Refrigerate cut lemons in a covered container and use within a few days.',
      'Freeze wedges or juice in an ice tray for longer storage.',
    ],
    cautions: [
      'Citrus can irritate mouth ulcers or reflux for some people.',
      'Avoid it if lemon has caused a reaction before.',
      'Rinse your mouth with water after a citrus drink if you have sensitive teeth.',
    ],
    allergy:
      'Contains citrus. Avoid it with a known lemon or citrus allergy.',
    age:
      'A small amount in food is usual for older children. Do not give citrus drinks to babies; offer breast milk or formula plus usual foods.',
    pregnancy:
      'Lemon in ordinary food and drink is generally fine in pregnancy. Ask your clinician if you have severe reflux or a citrus sensitivity.',
    medication:
      'Large amounts of citrus can affect some medicines. Ask a pharmacist if you take regular medication and drink citrus daily.',
    knowledgeNote:
      'Everyday food use. No claim is made that lemon treats illness.',
    tone: { background: '#FFF6D6', accent: '#C9A21E' },
  },
  {
    id: 'milk',
    label: 'Milk',
    icon: '🥛',
    category: 'Dairy & alternatives',
    summary: 'A staple drink and cooking base, with plant alternatives for many households.',
    householdUses: [
      'Warm milk as an evening drink in many homes.',
      'Used for tea, curd, porridge and cooking.',
      'Plant milks are used in the same everyday ways by many families.',
    ],
    traditionalContext:
      'Warm milk is a familiar part of Indian household routines, often taken in the evening as a wind-down drink. A pinch of turmeric or pepper is added in some homes. These are food traditions, not treatments.',
    foodPreparation:
      'Measure about one cup (240 ml) and warm it gently on a low heat, staying nearby because milk rises quickly. Do not let it boil hard. Plant milks warm in the same way.',
    storage: [
      'Keep milk refrigerated and follow the date on the pack.',
      'Do not leave it out at room temperature for long.',
      'Cool leftovers quickly, refrigerate, and use within a day.',
    ],
    cautions: [
      'Avoid dairy milk with a milk allergy.',
      'If lactose causes discomfort, use a lactose-free or plant alternative you know suits you.',
      'Warm drinks should be comfortably warm, never hot, especially for children.',
    ],
    allergy:
      'Contains milk protein (dairy). Use a plant alternative only if you already know it suits you, and check its label for allergens.',
    age:
      'Cow milk is not a suitable main drink for babies under 12 months; they should have breast milk or formula. A small cup of warm milk suits older children.',
    pregnancy:
      'Milk is a usual part of a balanced diet in pregnancy. Choose pasteurised milk and ask your clinician about any intolerance.',
    medication:
      'Milk can reduce absorption of some antibiotics. Separate them by a couple of hours and ask a pharmacist.',
    knowledgeNote:
      'Everyday food use. Warm milk is a comfort routine, not a sleep or pain treatment.',
    tone: { background: '#F5F3EA', accent: '#8C8674' },
  },
  {
    id: 'honey',
    label: 'Honey',
    icon: '🍯',
    category: 'Sweeteners',
    summary: 'A household sweetener — never given to a child under 12 months.',
    householdUses: [
      'Stirred into warm water or tea.',
      'Drizzled over porridge, toast or fruit.',
      'Used in some traditional household drinks.',
    ],
    traditionalContext:
      'Honey is a long-used household sweetener in India. A spoon of honey is a familiar comfort practice for a scratchy throat. It is a sugar and a food, not a medicine, and it must never be given to an infant under 12 months.',
    foodPreparation:
      'Use a clean, dry spoon and a level teaspoon (5 ml). Stir it into a drink that is warm, not boiling. Honey is a sugar, so keep the amount small.',
    storage: [
      'Keep it in a closed jar at room temperature, away from direct sunlight.',
      'Do not refrigerate honey; it thickens and crystallises faster.',
      'Use a dry spoon so water does not get into the jar.',
    ],
    cautions: [
      'Never give honey to a child under 12 months — infant botulism risk.',
      'Honey is a sugar and affects blood glucose.',
      'Avoid it if you have a honey or pollen allergy.',
    ],
    allergy:
      'Honey can carry bee pollen traces. Avoid it with a honey or pollen allergy.',
    age:
      'Only for children over 12 months. For babies, offer only breast milk or formula.',
    pregnancy:
      'Honey in ordinary amounts is generally fine in pregnancy. Avoid unpasteurised honey if you have been advised to, and ask your clinician if you have gestational diabetes.',
    medication:
      'Honey affects blood sugar. If you take diabetes medicines or insulin, keep the amount small and ask your clinician or dietitian.',
    knowledgeNote:
      'Food and comfort practice. Honey is not a treatment and is unsafe for infants under 12 months.',
    tone: { background: '#FBEED4', accent: '#B57A1C' },
  },
  {
    id: 'garlic',
    label: 'Garlic',
    icon: '🧄',
    category: 'Other household',
    summary: 'A base cooking ingredient in almost every Indian savoury kitchen.',
    householdUses: [
      'Crushed or chopped into the base of curries and dals.',
      'Used in chutneys, marinades and stir-fries.',
      'Roasted whole in some household recipes.',
    ],
    traditionalContext:
      'Garlic is a fundamental cooking ingredient across India. Some traditional households also describe it in warming food preparations. Those are food traditions; garlic is not presented here as a treatment for any condition.',
    foodPreparation:
      'Separate the cloves, peel them, and crush or chop. Crushing releases more flavour than slicing. Cook it gently at the start of a dish rather than burning it, which makes it bitter.',
    storage: [
      'Keep whole bulbs in a cool, dry, airy place, not in a sealed bag.',
      'Once peeled, refrigerate the cloves in a covered container for a few days.',
      'Discard bulbs that are soft, mouldy or sprouting badly.',
    ],
    cautions: [
      'Avoid it if garlic has caused a reaction before.',
      'Garlic can cause heartburn or mouth irritation in some people.',
      'Ask a pharmacist before large amounts if you take blood-thinning medicines.',
    ],
    allergy:
      'Garlic is in the allium family. Avoid it with a garlic allergy and mention any onion or leek sensitivity.',
    age:
      'Small amounts in family food are usual for older children. Very strong or raw garlic can irritate a child’s mouth and stomach.',
    pregnancy:
      'Culinary amounts are usual in pregnancy. Ask your clinician before taking garlic supplements.',
    medication:
      'Garlic may interact with blood thinners and some HIV or diabetes medicines. Ask a pharmacist if that applies to you.',
    knowledgeNote:
      'Everyday cooking ingredient. No medicinal claim is made here.',
    tone: { background: '#EDEAF1', accent: '#7C6E8E' },
  },
  {
    id: 'coriander',
    label: 'Coriander',
    icon: '🍃',
    category: 'Herbs & leaves',
    summary: 'Fresh dhania leaves and the dried seeds — used in almost every Indian kitchen.',
    householdUses: [
      'Fresh leaves chopped over dal, curries, chutneys and salads.',
      'A few leaves and a pinch of cumin stirred into drinking water on a hot day.',
      'Whole seeds dry-roasted and ground into spice mixes.',
    ],
    traditionalContext:
      'Coriander is one of the most common Indian kitchen plants. Fresh leaves are used for freshness and flavour, and the seeds appear in everyday spice blends. Some households also make a light coriander water on a hot day. These are food traditions, described as such.',
    foodPreparation:
      'Wash the leaves in a bowl of water so grit sinks, then shake dry and chop just before use. For seeds, dry-roast them in a dry pan until they smell warm, then grind. Do not blend leaves into a fine paste for a drink — a light tear is enough.',
    storage: [
      'Wrap fresh leaves loosely in a paper towel or cloth and refrigerate for a few days.',
      'Stand the stems in a glass of water, covered loosely, if you will use them within a day.',
      'Keep seeds in a closed jar away from heat and sunlight.',
    ],
    cautions: [
      'Wash leaves very well — they often carry soil and grit.',
      'Avoid it if coriander has caused a reaction before.',
      'Do not use a flavoured water as a cooling treatment for heat stroke; that needs urgent cooling and medical help.',
    ],
    allergy:
      'Coriander is in the celery family. Avoid it with a known coriander or celery allergy.',
    age:
      'Small amounts in family food are usual for older children. Coriander water is a food drink for older children, not a replacement for breast milk or formula for babies.',
    pregnancy:
      'Culinary amounts are usual in pregnancy. Ask your clinician before concentrated or daily herbal use.',
    medication:
      'Culinary amounts are not expected to interact with medicines. Ask a pharmacist before concentrated or daily use if you take blood thinners or diabetes medicines.',
    knowledgeNote:
      'Everyday food use. No claim is made that coriander treats illness.',
    tone: { background: '#E4F0DB', accent: '#4F8A3D' },
  },
  {
    id: 'fennel',
    label: 'Fennel',
    icon: '🌱',
    category: 'Spices',
    summary: 'Saunf — the small sweet seed offered after meals in many Indian homes.',
    householdUses: [
      'Chewed plain as a mouth freshener after a meal.',
      'Lightly crushed into warm water as a simple after-meal drink.',
      'Used in some spice mixes and pickles.',
    ],
    traditionalContext:
      'Fennel seeds are a familiar after-meal offering in Indian households, often placed by the door of a restaurant or kept in a small jar at home. Traditionally they are used for freshness and for a gentle pause after eating. That is a household habit, not a treatment for a digestive disease.',
    foodPreparation:
      'Measure the seeds level in a spoon and crush them lightly with the back of a spoon so the flavour comes out. For a drink, simmer briefly and strain; the seeds are not usually swallowed in a warm water.',
    storage: [
      'Keep seeds in a small closed jar away from steam and sunlight.',
      'Their aroma fades over months; replace them when they smell flat.',
      'Use a dry spoon every time.',
    ],
    cautions: [
      'Keep to small culinary amounts.',
      'Avoid it if fennel has caused a reaction before.',
      'Do not use it to delay care for severe or persistent abdominal pain.',
    ],
    allergy:
      'Fennel is in the celery family. Avoid it with a known fennel or celery allergy.',
    age:
      'Small culinary amounts suit older children. Do not give seed waters to babies or young toddlers.',
    pregnancy:
      'Culinary amounts are common in pregnancy. Ask your clinician before a concentrated seed water, especially with abdominal pain or bleeding.',
    medication:
      'Concentrated amounts may affect blood sugar or clotting. Ask a pharmacist if you take diabetes medicines or blood thinners.',
    knowledgeNote:
      'Traditional after-meal practice and everyday food use, not a medical treatment.',
    tone: { background: '#EDEFD9', accent: '#7E8B3A' },
  },
  {
    id: 'cardamom',
    label: 'Cardamom',
    icon: '🫘',
    category: 'Spices',
    summary: 'Elaichi — the aromatic green pod used in tea, sweets and warm milk.',
    householdUses: [
      'Crushed into tea and warm milk.',
      'Added whole to pulao, kheer and some curries.',
      'Used in traditional sweet and festive cooking.',
    ],
    traditionalContext:
      'Green cardamom is a prized Indian kitchen spice, used to perfume tea, milk and festive food. A small cup of cardamom milk in the evening is a comfort routine in some homes. It is described here as food, not as a remedy.',
    foodPreparation:
      'Crush the pod lightly with the flat side of a knife or the back of a spoon so the seeds are exposed, then add it whole to warm milk or tea. One pod is plenty for a cup; more becomes bitter.',
    storage: [
      'Keep pods whole in a closed jar away from light — ground cardamom loses aroma fast.',
      'Do not refrigerate dry pods; moisture makes them dull.',
      'Discard pods that are pale, hollow or smell of nothing.',
    ],
    cautions: [
      'One pod per cup is enough; more tastes bitter.',
      'Avoid it if cardamom has caused a reaction before.',
      'Skip strong spiced drinks for young children.',
    ],
    allergy:
      'Cardamom is in the ginger family. Avoid it if you have reacted to cardamom or related spices.',
    age:
      'A small cup of lightly spiced milk suits children over 12 months. Skip strong spices for toddlers and never add honey under 12 months.',
    pregnancy:
      'Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular use.',
    medication:
      'Culinary amounts are not expected to interact. Ask a pharmacist before concentrated or daily use.',
    knowledgeNote:
      'Everyday culinary use. No medicinal claim is made here.',
    tone: { background: '#EAF1E2', accent: '#6E8F55' },
  },
  {
    id: 'cinnamon',
    label: 'Cinnamon',
    icon: '🪵',
    category: 'Spices',
    summary: 'Dalchini — warm bark used in small pinches in tea, milk and savoury dishes.',
    householdUses: [
      'A small piece simmered in tea or warm milk.',
      'A pinch in some savoury gravies and rice dishes.',
      'Used in festive sweets and spice mixes.',
    ],
    traditionalContext:
      'Cinnamon has been traded into Indian kitchens for centuries and is used in small amounts for warmth and aroma. It appears in tea, milk and festive cooking. Those are food uses, not evidence that it treats a condition.',
    foodPreparation:
      'Break a small piece of bark, or use a very small pinch of ground cinnamon. Add it while the milk or tea is warming so the flavour infuses, then strain if you prefer. A little goes a long way.',
    storage: [
      'Keep bark or powder in a closed jar away from light and heat.',
      'Ground cinnamon loses aroma within months; buy small amounts.',
      'Keep it dry — steam makes it clump.',
    ],
    cautions: [
      'Keep to a very small pinch; cassia cinnamon contains coumarin, which is best kept low.',
      'Avoid it if cinnamon has caused a reaction before.',
      'People with liver conditions should keep cassia cinnamon intake low.',
    ],
    allergy:
      'Cinnamon is a bark spice. Avoid it if you have reacted to cinnamon before.',
    age:
      'Small culinary amounts suit older children. Skip strong spices for toddlers and never add honey under 12 months.',
    pregnancy:
      'Culinary amounts are generally treated as food. Keep amounts small and ask your clinician before regular or concentrated use.',
    medication:
      'Large amounts may affect blood sugar and liver enzymes. Ask a pharmacist if you take diabetes medicines, blood thinners or liver-affecting medicines.',
    knowledgeNote:
      'Everyday culinary use in small amounts. No medicinal claim is made here.',
    tone: { background: '#F3E4D3', accent: '#96603A' },
  },
  {
    id: 'mint',
    label: 'Mint',
    icon: '🌿',
    category: 'Herbs & leaves',
    summary: 'Pudina — the cooling leaf used in chutneys, coolers and everyday cooking.',
    householdUses: [
      'Torn into water with lemon for a fresh summer drink.',
      'Ground into chutney with coriander.',
      'Added to some rice dishes, salads and yoghurt preparations.',
    ],
    traditionalContext:
      'Mint is grown in many Indian kitchen gardens and used for its cooling taste. A mint and lemon water is a familiar hot-weather drink. It is a food tradition, not a decongestant or a treatment.',
    foodPreparation:
      'Rinse the leaves well, tear them lightly rather than chopping finely, and add them to water just before drinking so the aroma stays. Strain if you prefer. Mint turns dark and bitter if boiled hard.',
    storage: [
      'Wrap the bunch loosely and refrigerate for a few days.',
      'Stand the stems in a glass of water if you will use them within a day.',
      'Freeze chopped leaves in an ice tray for drinks.',
    ],
    cautions: [
      'Mint can worsen reflux for some people.',
      'Avoid it if mint has caused a reaction before.',
      'Never let a child breathe steam from a bowl of hot water — scalding risk.',
    ],
    allergy:
      'Mint is a herb in the Lamiaceae family. Avoid it with a known mint allergy.',
    age:
      'A small amount in food or a food drink suits older children. Not for babies as a herbal drink.',
    pregnancy:
      'Mint in ordinary food and drink is generally fine in pregnancy. Ask your clinician if you have severe reflux.',
    medication:
      'Culinary amounts are not expected to interact. Ask a pharmacist about concentrated mint preparations.',
    knowledgeNote:
      'Everyday food use. No claim is made that mint clears a blocked nose or treats illness.',
    tone: { background: '#E3F1E4', accent: '#3F8A5B' },
  },
];

const BY_ID = new Map(INGREDIENTS.map((ingredient) => [ingredient.id, ingredient]));

export function getIngredient(id?: string) {
  return id ? BY_ID.get(id) : undefined;
}

export function ingredientByName(name: string) {
  return BY_ID.get(name.trim().toLowerCase());
}

/** Search across the library by name, category and summary text. */
export function searchIngredients(query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return INGREDIENTS;
  return INGREDIENTS.filter((ingredient) =>
    `${ingredient.label} ${ingredient.id} ${ingredient.category} ${ingredient.summary}`
      .toLowerCase()
      .includes(text),
  );
}
