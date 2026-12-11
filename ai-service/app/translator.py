import re
from typing import Dict, Tuple

# Comprehensive English <-> Tamil domain glossary for Kottravai ERP
EN_TO_TA_PHRASES: Dict[str, str] = {
    # Pottery
    "clay pot": "மண் பானை",
    "terracotta pot": "சுடுமண் பானை",
    "terracotta water pot": "சுடுமண் குடிநீர் பானை",
    "handcrafted clay water pot": "கைவினை மண் குடிநீர் பானை",
    "decorative pot": "அலங்காரப் பானை",
    "decorative terracotta pot": "அலங்கார சுடுமண் பானை",
    "water pot": "குடிநீர் பானை",
    "clay lamp": "மண் விளக்கு",
    "diya": "அகல் விளக்கு",
    "clay diya": "மண் அகல் விளக்கு",
    "ceramic vase": "பீங்கான் பூந்தொட்டி",
    "ceramic bowl": "பீங்கான் கிண்ணம்",
    "alluvial terracotta clay": "வண்டல் மண்பாண்ட களிமண்",
    "alluvial clay": "வண்டல் களிமண்",
    "red clay": "செம்மண் களிமண்",
    "river clay": "நதி களிமண்",
    "natural red ochre pigment": "இயற்கை செம்மண் வண்ணப்பொடி",
    "kiln firewood": "சூளை விறகு",
    "coconut shell fuel": "தேங்காய் ஓடு எரிபொருள்",
    "pottery wheel": "குயவர் சக்கரம்",
    "master potter": "தலைமை குயவர்",
    "kiln operator": "சூளை இயக்குநர்",
    "finishing artisan": "மெருகூட்டல் கலைஞர்",
    # Weaving
    "cotton saree": "பருத்திப் புடவை",
    "silk saree": "பட்டுப் புடவை",
    "madurai sungudi handloom saree": "மதுரை சுங்குடி கைத்தறி சேலை",
    "handloom saree": "கைத்தறிப் புடவை",
    "handloom towel": "கைத்தறித் துண்டு",
    "cotton fabric": "பருத்தித் துணி",
    "cotton bedsheet": "பருத்திப் படுக்கை விரிப்பு",
    "bedsheet": "படுக்கை விரிப்பு",
    "organic unbleached cotton yarn": "இயற்கை பருத்தி நூல்",
    "cotton yarn": "பருத்தி நூல்",
    "silk yarn": "பட்டு நூல்",
    "indigo herbal natural dye": "அவுரி இயற்கை சாயம்",
    "natural dye": "இயற்கை சாயம்",
    "handloom weaver": "கைத்தறி நெசவாளர்",
    "master weaver": "தலைமை நெசவாளர்",
    "dyeing specialist": "சாயமிடுதல் நிபுணர்",
    # Foods
    "homemade pickle": "வீட்டு ஊறுகாய்",
    "mango pickle": "மாங்காய் ஊறுகாய்",
    "lemon pickle": "எலுமிச்சை ஊறுகாய்",
    "millet laddu": "சிறுதானிய லட்டு",
    "millet laddu pack": "சிறுதானிய லட்டு பொட்டலம்",
    "traditional snack": "பாரம்பரிய தின்பண்டம்",
    "murukku": "முறுக்கு",
    "spice powder": "மசாலாப் பொடி",
    "turmeric powder": "மஞ்சள் தூள்",
    "chilli powder": "மிளகாய்த் தூள்",
    "millet flour": "சிறுதானிய மாவு",
    "ragi flour": "கேழ்வரகு மாவு",
    "organic foxtail millet grain": "இயற்கை தினை அரிசி",
    "cold pressed sesame oil": "மரசெக்கு நல்லெண்ணெய்",
    "food processor": "உணவு தயாரிப்பாளர்",
    "packaging supervisor": "பேக்கேஜிங் மேற்பார்வையாளர்",
    # Woodworks
    "wooden furniture": "மர தளவாடம்",
    "wooden chair": "மர நாற்காலி",
    "wooden stool": "மர ஸ்டூல்",
    "wooden toy": "மரப் பொம்மை",
    "handcrafted decoration": "கைவினை அலங்காரப் பொருள்",
    "wooden utensil": "மர சமையல் பாத்திரம்",
    "hand-carved neem serving bowl": "கைச்செதுக்கு வேப்ப மரக் கிண்ணம்",
    "neem serving bowl": "வேப்ப மரக் கிண்ணம்",
    "seasoned neem wood timber": "பதப்படுத்தப்பட்ட வேப்ப மரம்",
    "teak timber": "தேக்கு மரம்",
    "natural beeswax polish": "இயற்கை தேன்மெழுகு பாலிஷ்",
    "wood polish": "மர பாலிஷ்",
    "master carpenter": "தலைமை தச்சர்",
    "wood carver": "மரச் செதுக்குநர்",
    # Common descriptors & quality/notes
    "good quality": "நல்ல தரம்",
    "high quality": "உயர் தரம்",
    "urgent requirement": "அவசரத் தேவை",
    "monthly batch": "மாதாந்திரத் தொகுதி",
    "festival batch": "திருவிழா தொகுதி",
    "passed inspection": "ஆய்வில் தேர்ச்சி",
    "minor crack": "சிறிய விரிசல்",
    "packed safely": "பாதுகாப்பாக பேக்கிங் செய்யப்பட்டது",
}

EN_TO_TA_WORDS: Dict[str, str] = {
    "clay": "களிமண்",
    "pot": "பானை",
    "pots": "பானைகள்",
    "terracotta": "சுடுமண்",
    "ceramic": "பீங்கான்",
    "decorative": "அலங்கார",
    "water": "குடிநீர்",
    "lamp": "விளக்கு",
    "lamps": "விளக்குகள்",
    "diya": "அகல் விளக்கு",
    "diyas": "அகல் விளக்குகள்",
    "cotton": "பருத்தி",
    "silk": "பட்டு",
    "saree": "புடவை",
    "sarees": "புடவைகள்",
    "handloom": "கைத்தறி",
    "towel": "துண்டு",
    "fabric": "துணி",
    "bedsheet": "படுக்கை விரிப்பு",
    "yarn": "நூல்",
    "fibre": "நார்",
    "dye": "சாயம்",
    "natural": "இயற்கை",
    "organic": "இயற்கை",
    "homemade": "வீட்டு",
    "pickle": "ஊறுகாய்",
    "pickles": "ஊறுகாய்கள்",
    "millet": "சிறுதானிய",
    "snack": "தின்பண்டம்",
    "snacks": "தின்பண்டங்கள்",
    "spice": "மசாலா",
    "powder": "பொடி",
    "flour": "மாவு",
    "turmeric": "மஞ்சள்",
    "wooden": "மர",
    "wood": "மரம்",
    "timber": "மரம்",
    "furniture": "தளவாடம்",
    "toy": "பொம்மை",
    "toys": "பொம்மைகள்",
    "bowl": "கிண்ணம்",
    "utensil": "பாத்திரம்",
    "utensils": "பாத்திரங்கள்",
    "polish": "பாலிஷ்",
    "varnish": "வார்னிஷ்",
    "handmade": "கைவினை",
    "handcrafted": "கைவினை",
    "traditional": "பாரம்பரிய",
    "artisan": "கைவினைஞர்",
    "master": "தலைமை",
    "helper": "உதவியாளர்",
    "supervisor": "மேற்பார்வையாளர்",
    "packing": "பேக்கிங்",
    "quality": "தரம்",
    "batch": "தொகுதி",
    "fresh": "புதிய",
    "pure": "தூய",
    "fine": "மென்மையான",
    "small": "சிறிய",
    "large": "பெரிய",
    "red": "சிவப்பு",
    "green": "பச்சை",
    "yellow": "மஞ்சள்",
    "blue": "நீலம்",
    "indigo": "அவுரி",
    "neem": "வேப்ப",
    "teak": "தேக்கு",
    "oil": "எண்ணெய்",
    "honey": "தேன்",
    "jaggery": "வெல்லம்",
    "good": "நல்ல",
    "best": "சிறந்த",
    "urgent": "அவசர",
    "order": "ஆர்டர்",
    "stock": "சரக்கு",
    "sale": "விற்பனை",
    "income": "வருமானம்",
    "for": "க்கான",
    "and": "மற்றும்",
    "with": "உடன்",
}

TA_TO_EN_PHRASES: Dict[str, str] = {v: k.title() for k, v in EN_TO_TA_PHRASES.items()}
TA_TO_EN_WORDS: Dict[str, str] = {v: k for k, v in EN_TO_TA_WORDS.items()}
# Add extra common Tamil forms
TA_TO_EN_WORDS.update({
    "பானை": "Pot",
    "புடவை": "Saree",
    "சேலை": "Saree",
    "நூல்": "Yarn",
    "களிமண்": "Clay",
    "மரம்": "Timber",
    "மர": "Wooden",
    "ஊறுகாய்": "Pickle",
    "மாவு": "Flour",
    "பொடி": "Powder",
    "தூள்": "Powder",
    "விளக்கு": "Lamp",
    "கைவினை": "Handcrafted",
    "இயற்கை": "Natural",
    "பாரம்பரிய": "Traditional",
    "வீட்டு": "Homemade",
    "சிறுதானிய": "Millet",
    "தரம்": "Quality",
    "நல்ல": "Good",
    "அவசர": "Urgent",
    "தொகுதி": "Batch",
    "விற்பனை": "Sales",
    "கூலி": "Wage",
    "கைவினைஞர்": "Artisan",
    "தலைமை": "Master",
    "குயவர்": "Potter",
    "நெசவாளர்": "Weaver",
    "தச்சர்": "Carpenter",
    "பருத்திப்": "Cotton",
    "பட்டுப்": "Silk",
    "அலங்காரப்": "Decorative",
})


def contains_tamil(text: str) -> bool:
    return bool(re.search(r"[\u0B80-\u0BFF]", text or ""))


def translate_text(text: str, source_lang: str, target_lang: str) -> Tuple[str, str]:
    """
    Translates between English ('en') and Tamil ('ta') using exact phrase matching
    followed by word-level compositional translation.
    Returns (translated_text, method).
    """
    cleaned = (text or "").strip()
    if not cleaned:
        return "", "empty"

    if source_lang == target_lang:
        return cleaned, "identity"

    # Auto-correct source_lang if Tamil script detected
    if contains_tamil(cleaned) and source_lang == "en":
        source_lang, target_lang = "ta", "en"

    if source_lang == "en" and target_lang == "ta":
        lowered = cleaned.lower()
        if lowered in EN_TO_TA_PHRASES:
            return EN_TO_TA_PHRASES[lowered], "glossary_phrase"

        # Replace known multi-word phrases first, then remaining tokens
        result = lowered
        for en_p, ta_p in sorted(EN_TO_TA_PHRASES.items(), key=lambda x: -len(x[0])):
            if en_p in result:
                result = result.replace(en_p, ta_p)

        tokens = result.split()
        out_tokens = []
        matched = 0
        for tok in tokens:
            stripped = tok.strip(",.;:!?()")
            if stripped in EN_TO_TA_WORDS:
                out_tokens.append(EN_TO_TA_WORDS[stripped])
                matched += 1
            else:
                out_tokens.append(tok)

        translated = " ".join(out_tokens)
        if contains_tamil(translated):
            return translated, "compositional"
        # Clean tagged fallback when purely proper noun / unrecognized phrase
        return f"{cleaned} (தமிழ்)", "fallback_tagged"

    if source_lang == "ta" and target_lang == "en":
        if cleaned in TA_TO_EN_PHRASES:
            return TA_TO_EN_PHRASES[cleaned], "glossary_phrase"

        result = cleaned
        for ta_p, en_p in sorted(TA_TO_EN_PHRASES.items(), key=lambda x: -len(x[0])):
            if ta_p in result:
                result = result.replace(ta_p, en_p)

        tokens = result.split()
        out_tokens = []
        for tok in tokens:
            stripped = tok.strip(",.;:!?()")
            if stripped in TA_TO_EN_WORDS:
                out_tokens.append(TA_TO_EN_WORDS[stripped].title())
            else:
                out_tokens.append(tok)

        translated = " ".join(out_tokens)
        if not contains_tamil(translated):
            return translated, "compositional"
        # Partial Tamil words remaining -> keep readable bilingual form
        return translated, "partial_compositional"

    return cleaned, "passthrough"
