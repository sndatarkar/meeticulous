'use strict';
// greetings.js: Tithi's saved replies to a plain greeting, in the languages people type in India.
// No AI call, so they are free, instant, and still work when the AI credit is used up.
// Website chat and Help chat only (the community never sees a stock line).
//
// Rules (founder, 2026-12-25):
// - The WHOLE message must be a greeting. "hi, my payment failed" goes to the AI.
// - A greeting of faith or community (`neutral: true`) always gets the same plain Namaste, whoever
//   it is from, so nobody is treated differently. Never return one of them and not the others.
// - Regional hellos (Vanakkam, Kem cho, Khamma Ghani) are returned in kind.
// - Never add a joke, a pun or an emoji to either (`kept: true`).
// - Never the same line twice in one chat, and after two saved lines in a row the AI takes over.
// - Reply in the script the person used. She is "she", the person is always "aap" or its equal.
//
// To add one: put what people type in `say` (any spelling: case, punctuation, repeated letters
// and words like "ji" or "tithi" are ignored) and what she returns in `back`. Each `back` is
// followed by one line from `then`, so 1 x 4 already gives four different replies.

// What she says after returning the greeting, by language.
const THEN = {
  en: ["What are we sorting out today?", "How can I help?", "What's on your mind?", "I'm Tithi. What do you need?", "Tell me, what can I do for you?"],
  hinglish: ['Boliye, aaj kya kaam karna hai?', 'Batayiye, kaise madad karun?', 'Main Tithi. Aaj kahan atke hain?', 'Kahiye, kya dekhna hai aaj?', 'Aap bataiye, main haazir hoon.'],
  hi: ['बताइए, क्या मदद करूँ?', 'कहिए, आज क्या काम है?', 'बोलिए, मैं सुन रही हूँ।'],
  mrLatin: ['Bola, kay madat karu?', 'Sanga, aaj kay kaam aahe?', 'Bola, mi aikte aahe.'],
  mr: ['बोला, काय मदत करू?', 'सांगा, आज काय काम आहे?', 'बोला, मी ऐकते आहे.'],
  guLatin: ['Bolo, shu madad karu?', 'Kaho, aaje shu kaam chhe?'],
  gu: ['બોલો, શું મદદ કરું?', 'કહો, આજે શું કામ છે?'],
  paLatin: ['Dasso, ki madad karaan?', 'Dasso ji, ajj ki kamm hai?'],
  pa: ['ਦੱਸੋ, ਕੀ ਮਦਦ ਕਰਾਂ?', 'ਦੱਸੋ ਜੀ, ਅੱਜ ਕੀ ਕੰਮ ਹੈ?'],
  bnLatin: ['Bolun, ki sahajyo korte pari?', 'Bolun, aaj ki kaaj?'],
  bn: ['বলুন, কী সাহায্য করতে পারি?', 'বলুন, আজ কী কাজ?'],
  taLatin: ['Sollunga, enna help venum?', 'Innaiku enna paakkalaam?'],
  ta: ['சொல்லுங்கள், என்ன உதவி வேண்டும்?', 'இன்று என்ன பார்க்கலாம்?'],
  teLatin: ['Cheppandi, em help kavali?', 'Ivala em chuddam?'],
  te: ['చెప్పండి, ఏం సహాయం కావాలి?', 'ఈరోజు ఏం చూద్దాం?'],
  knLatin: ['Heli, enu sahaya beku?', 'Ivattu enu nodona?'],
  kn: ['ಹೇಳಿ, ಏನು ಸಹಾಯ ಬೇಕು?', 'ಇವತ್ತು ಏನು ನೋಡೋಣ?'],
  mlLatin: ['Parayoo, enthu sahayam venam?', 'Innu enthaanu nokkendathu?'],
  ml: ['പറയൂ, എന്ത് സഹായം വേണം?', 'ഇന്ന് എന്താണ് നോക്കേണ്ടത്?'],
  orLatin: ['Kuhantu, kana sahajya karibi?', 'Aaji kana kama achhi?'],
  or: ['କୁହନ୍ତୁ, କଣ ସାହାଯ୍ୟ କରିବି?', 'ଆଜି କଣ କାମ ଅଛି?'],
  asLatin: ['Kaok, ki sahay koribo paru?', 'Aji ki kaam ase?'],
  as: ['কওক, কি সহায় কৰিব পাৰোঁ?', 'আজি কি কাম আছে?'],
  urLatin: ['Farmaiye, kya madad karun?', 'Kahiye, aaj kya kaam hai?', 'Bataiye, main haazir hoon.'],
  ur: ['فرمائیے، کیا مدد کروں؟', 'کہیے، آج کیا کام ہے؟', 'بتائیے، میں حاضر ہوں۔'],
};

// One lighter line per language. Never used after a greeting of faith or community.
const CHAT = {
  en: "Bookings, payments, or just a chat?",
  hinglish: 'Booking, payment, ya bas gupshup?',
  hi: 'मैं तिथि हूँ। बुकिंग, पेमेंट, या बस गपशप?',
  mrLatin: 'Mi Tithi. Booking, payment, ki nustya gappa?',
  mr: 'मी तिथी. बुकिंग, पेमेंट, की नुसत्या गप्पा?',
  guLatin: 'Hu Tithi. Booking, payment, ke khali vaato?',
  gu: 'હું તિથિ. બુકિંગ, પેમેન્ટ, કે ખાલી વાતો?',
  paLatin: 'Main Tithi. Booking, payment, ya bas gallan?',
  pa: 'ਮੈਂ ਤਿਥੀ। ਬੁਕਿੰਗ, ਪੇਮੈਂਟ, ਜਾਂ ਬੱਸ ਗੱਲਾਂ?',
  bnLatin: 'Ami Tithi. Booking, payment, naki shudhu adda?',
  bn: 'আমি তিথি। বুকিং, পেমেন্ট, নাকি শুধু আড্ডা?',
  taLatin: 'Naan Tithi. Booking-a, payment-a, illa summa pesalaama?',
  ta: 'நான் திதி. புக்கிங்கா, பேமெண்டா, இல்லை சும்மா பேசலாமா?',
  teLatin: 'Nenu Tithi. Booking aa, payment aa, leka kaburla?',
  te: 'నేను తిథి. బుకింగ్ ఆ, పేమెంట్ ఆ, లేక కబుర్లా?',
  knLatin: 'Naanu Tithi. Booking-a, payment-a, athava summane maathaadona?',
  kn: 'ನಾನು ತಿಥಿ. ಬುಕಿಂಗಾ, ಪೇಮೆಂಟಾ, ಅಥವಾ ಸುಮ್ಮನೆ ಮಾತಾಡೋಣವಾ?',
  mlLatin: 'Njan Tithi. Booking aano, payment aano, atho verute samsaarikkaano?',
  ml: 'ഞാൻ തിഥി. ബുക്കിംഗ് ആണോ, പേയ്മെന്റ് ആണോ, അതോ വെറുതെ സംസാരിക്കാനോ?',
  orLatin: 'Mu Tithi. Booking, payment, na khali gapa?',
  urLatin: 'Main Tithi. Booking, payment, ya bas guftagu?',
};

// Most telling first: "hello, jai bhim" is answered as Jai Bhim, "hi good morning" as good morning.
const GREETINGS = [
  // ── Faith, community and region: return it, with respect ──────────────────
  { kept: true, neutral: true, key: 'jai_bhim', say: ['jai bhim', 'jay bhim', 'jai bheem', 'jay bheem', 'jaibhim', 'jaybhim', 'jai bhim namo buddhay', 'krantikari jai bhim', 'जय भीम'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'namo_buddhay', say: ['namo buddhay', 'namo buddhaya', 'namo budhay', 'नमो बुद्धाय'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'salaam', say: ['assalamualaikum', 'assalam alaikum', 'assalamu alaikum', 'as salamu alaykum', 'asalam alekum', 'salam alaikum', 'salam walekum', 'salaam alaikum', 'aslam alekum', 'assalamualaikum warahmatullahi wabarakatuh', 'السلام علیکم', 'السلام عليكم', 'अस्सलामु अलैकुम', 'अस्सलाम वालेकुम'], back: ['Namaste!'], then: 'urLatin', native: { back: ['نمستے!'], then: 'ur', script: 'Arabic' } },
  { kept: true, neutral: true, key: 'adaab', say: ['adaab', 'aadab', 'adab arz hai', 'salaam', 'salam', 'آداب', 'سلام', 'आदाब', 'सलाम'], back: ['Namaste!'], then: 'urLatin', native: { back: ['نمستے!'], then: 'ur', script: 'Arabic' } },
  { kept: true, neutral: true, key: 'sat_sri_akal', say: ['sat sri akal', 'sat shri akal', 'satsriakal', 'sasriakal', 'sasrikal', 'ssa ji', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ', 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', 'सत श्री अकाल'], back: ['Namaste!'], then: 'paLatin', native: { back: ['ਨਮਸਤੇ!'], then: 'pa', script: 'Gurmukhi' } },
  { kept: true, neutral: true, key: 'waheguru', say: ['waheguru ji ka khalsa waheguru ji ki fateh', 'waheguru', 'ਵਾਹਿਗੁਰੂ ਜੀ ਕਾ ਖ਼ਾਲਸਾ ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫ਼ਤਿਹ'], back: ['Namaste!'], then: 'paLatin', native: { back: ['ਨਮਸਤੇ!'], then: 'pa' } },
  { kept: true, neutral: true, key: 'jai_jinendra', say: ['jai jinendra', 'jay jinendra', 'जय जिनेन्द्र', 'જય જિનેન્દ્ર'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi', script: 'Devanagari' } },
  { kept: true, neutral: true, key: 'jai_shri_ram', say: ['jai shri ram', 'jai shree ram', 'jay shree ram', 'jay shri ram', 'jai siya ram', 'jai sri ram', 'जय श्री राम', 'जय सिया राम'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'ram_ram', say: ['ram ram', 'ram ram sa', 'राम राम'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'radhe_radhe', say: ['radhe radhe', 'radhey radhey', 'राधे राधे'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'jai_shri_krishna', say: ['jai shri krishna', 'jai shree krishna', 'jay shree krishna', 'jay shri krishna', 'jsk', 'hare krishna', 'जय श्री कृष्ण', 'જય શ્રી કૃષ્ણ', 'हरे कृष्ण'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi', script: 'Devanagari' } },
  { kept: true, neutral: true, key: 'jai_swaminarayan', say: ['jai swaminarayan', 'jay swaminarayan', 'જય સ્વામિનારાયણ'], back: ['Namaste!'], then: 'guLatin', native: { back: ['નમસ્તે!'], then: 'gu' } },
  { kept: true, neutral: true, key: 'har_har_mahadev', say: ['har har mahadev', 'jai mahadev', 'om namah shivay', 'om namah shivaya', 'jai bholenath', 'हर हर महादेव', 'ॐ नमः शिवाय'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'jai_mata_di', say: ['jai mata di', 'jay mata di', 'jai mataji', 'jay mataji', 'जय माता दी'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'jai_jagannath', say: ['jai jagannath', 'jay jagannath', 'jay jagannatha', 'ଜୟ ଜଗନ୍ନାଥ'], back: ['Namaste!'], then: 'orLatin', native: { back: ['ନମସ୍କାର!'], then: 'or' } },
  { kept: true, neutral: true, key: 'ram_krishna_hari', say: ['ram krishna hari', 'jai hari vitthal', 'jay hari vitthal', 'राम कृष्ण हरी', 'राम कृष्ण हरि'], back: ['Namaste!'], then: 'mrLatin', native: { back: ['नमस्कार!'], then: 'mr' } },
  { kept: true, neutral: true, key: 'jai_shivray', say: ['jai shivray', 'jay shivray', 'jai shivrai', 'jay shivrai', 'jai jijau', 'jay jijau', 'jai bhavani jai shivaji', 'jay bhavani jay shivaji', 'जय शिवराय', 'जय जिजाऊ', 'जय भवानी जय शिवाजी'], back: ['Namaste!'], then: 'mrLatin', native: { back: ['नमस्कार!'], then: 'mr' } },
  { kept: true, neutral: true, key: 'jai_maharashtra', say: ['jai maharashtra', 'jay maharashtra', 'जय महाराष्ट्र'], back: ['Namaste!'], then: 'mrLatin', native: { back: ['नमस्कार!'], then: 'mr' } },
  { kept: true, neutral: true, key: 'jai_johar', say: ['jai johar', 'jay johar', 'johar', 'जय जोहार', 'जोहार'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, key: 'khamma_ghani', say: ['khamma ghani', 'khama ghani', 'खम्मा घणी'], back: ['Khamma Ghani sa!'], then: 'hinglish', native: { back: ['खम्मा घणी सा!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'jhulelal', say: ['jhulelal', 'jai jhulelal', 'jay jhulelal', 'जय झूलेलाल'], back: ['Namaste!'], then: 'hinglish', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, key: 'jai_hind', say: ['jai hind', 'jay hind', 'जय हिंद', 'जय हिन्द'], back: ['Jai Hind!'], then: 'hinglish', native: { back: ['जय हिंद!'], then: 'hi' } },
  { kept: true, neutral: true, key: 'praise_the_lord', say: ['praise the lord', 'jai masih ki', 'jai yeshu', 'जय मसीह की'], back: ['Namaste!'], then: 'en', native: { back: ['नमस्ते!'], then: 'hi' } },
  { kept: true, key: 'julley', say: ['julley', 'jullay'], back: ['Julley!'], then: 'hinglish' },

  // ── "How are you", language by language ───────────────────────────────────
  { key: 'how_mr', say: ['kasa kay', 'kasa kai', 'kase ahat', 'kasa aahes', 'kashi aahes', 'kasa ahes', 'kashi ahes', 'kase aahat', 'kashi aahat', 'kay chalu aahe', 'kay challay', 'kay mhantay', 'कशी आहेस', 'कसे आहात', 'कशी आहात', 'काय चाललंय'], back: ['Mi mast! Tumhi kase aahat?', 'Ekdam zakaas. Tumhi sanga?', 'Mast chalu aahe, bookings baghte aahe.'], then: 'mrLatin', native: { back: ['मी मस्त!', 'एकदम झकास.'], then: 'mr' } },
  { key: 'how_gu', say: ['kem cho', 'kem chho', 'kem cho majama', 'majama', 'maja ma', 'su chale', 'shu chale che', 'કેમ છો', 'મજામાં'], back: ['Majama! Tame kem cho?', 'Ekdam majama.', 'Majama, calendar pan khush chhe.'], then: 'guLatin', native: { back: ['મજામાં!', 'એકદમ મજામાં.'], then: 'gu' } },
  { key: 'how_pa', say: ['ki haal hai', 'ki haal chaal', 'kiddan', 'kidda', 'ki haal ae', 'ਕੀ ਹਾਲ ਹੈ', 'ਕਿੱਦਾਂ'], back: ['Vadhiya ji! Tusi dasso?', 'Chardi kala!', 'Bilkul vadhiya.'], then: 'paLatin', native: { back: ['ਵਧੀਆ ਜੀ!', 'ਚੜ੍ਹਦੀ ਕਲਾ!'], then: 'pa' } },
  { key: 'how_bn', say: ['kemon acho', 'kemon achen', 'ki khobor', 'kemon aacho', 'কেমন আছো', 'কেমন আছেন', 'কী খবর'], back: ['Bhalo achi! Apni kemon achen?', 'Khub bhalo.', 'Darun achi.'], then: 'bnLatin', native: { back: ['ভালো আছি!', 'খুব ভালো।'], then: 'bn' } },
  { key: 'how_ta', say: ['epdi irukeenga', 'eppadi irukkinga', 'epdi iruka', 'eppadi irukeenga', 'nalama', 'எப்படி இருக்கீங்க', 'எப்படி இருக்கிறீர்கள்', 'நலமா'], back: ['Naan nalla irukken! Neenga epdi irukeenga?', 'Super-a irukken.', 'Nalla irukken.'], then: 'taLatin', native: { back: ['நான் நல்லா இருக்கேன்!', 'சூப்பரா இருக்கேன்.'], then: 'ta' } },
  { key: 'how_te', say: ['ela unnaru', 'ela unnavu', 'ela unaru', 'bagunnara', 'ఎలా ఉన్నారు', 'బాగున్నారా'], back: ['Nenu bagunnanu! Meeru ela unnaru?', 'Chala bagunnanu.', 'Super ga unnanu.'], then: 'teLatin', native: { back: ['నేను బాగున్నాను!', 'చాలా బాగున్నాను.'], then: 'te' } },
  { key: 'how_kn', say: ['hegiddira', 'hegidira', 'hegiddiya', 'hege iddira', 'chennagidira', 'ಹೇಗಿದ್ದೀರಾ', 'ಹೇಗಿದ್ದೀರಿ', 'ಚೆನ್ನಾಗಿದ್ದೀರಾ'], back: ['Naanu chennagiddini! Neevu hegiddira?', 'Thumba chennagiddini.', 'Super agiddini.'], then: 'knLatin', native: { back: ['ನಾನು ಚೆನ್ನಾಗಿದ್ದೀನಿ!', 'ತುಂಬಾ ಚೆನ್ನಾಗಿದ್ದೀನಿ.'], then: 'kn' } },
  { key: 'how_ml', say: ['sukhamano', 'sugamano', 'engane und', 'enganeyund', 'sukham aano', 'സുഖമാണോ', 'എങ്ങനെയുണ്ട്'], back: ['Sukham! Ningalkko?', 'Enikku sukhamaanu.', 'Adipoli!'], then: 'mlLatin', native: { back: ['സുഖം!', 'എനിക്ക് സുഖമാണ്.'], then: 'ml' } },
  { key: 'how_or', say: ['kemiti achhanti', 'kemiti achha', 'kemiti acha', 'kemiti achanti', 'କେମିତି ଅଛନ୍ତି'], back: ['Mu bhala achhi! Apana kemiti achhanti?', 'Bahut bhala.'], then: 'orLatin', native: { back: ['ମୁଁ ଭଲ ଅଛି!'], then: 'or' } },
  { key: 'how_as', say: ['kene asa', 'kene ase', 'kene aasa', 'কেনে আছা', 'কেনে আছে'], back: ['Moi bhale asu! Apuni kene ase?', 'Bhale asu.'], then: 'asLatin', native: { back: ['মই ভালে আছোঁ!'], then: 'as' } },
  { key: 'how_hi', say: ['kaise ho', 'kaisi ho', 'kese ho', 'kesi ho', 'kaise ho aap', 'aap kaise ho', 'aap kaisi ho', 'kaise hain aap', 'kaisi hain aap', 'aap kaise hain', 'aap kaisi hain', 'kya haal hai', 'kya haal', 'kya haal chaal', 'kya hal hai', 'kya chal raha hai', 'kya chal rha hai', 'sab badhiya', 'aur batao', 'aur sunao', 'कैसे हो', 'कैसी हो', 'आप कैसे हैं', 'आप कैसी हैं', 'क्या हाल है', 'क्या चल रहा है'],
    back: ['Ekdam badhiya!', 'Mast hoon.', 'Main theek hoon, calendar thoda thaka hua hai.', 'Badhiya! Din achha ja raha hai.', 'Sab set hai.'], then: 'hinglish', native: { back: ['एकदम बढ़िया!', 'मैं ठीक हूँ, कैलेंडर थोड़ा थका हुआ है।', 'सब बढ़िया!'], then: 'hi' } },
  { key: 'how_en', say: ['how are you', 'how r u', 'how are u', 'how r you', 'hw r u', 'how are you doing', 'how are you today', 'how is it going', 'hows it going', 'how do you do', 'whats up', 'what is up', 'wassup', 'wasup', 'sup', 'how was your day', 'hows your day', 'how is your day'],
    back: ["Doing well, thanks for asking!", "Wide awake, like always.", "Good! Nobody has double-booked me today.", "All good here.", "Better now, it was getting quiet.", "Can't complain, my calendar does that for me."], then: 'en' },

  // ── Hello, by language ────────────────────────────────────────────────────
  { key: 'hello_mr', say: ['namaskar mandali', 'kay mhanta', 'नमस्कार मंडळी'], back: ['Namaskar!'], then: 'mrLatin', native: { back: ['नमस्कार!'], then: 'mr' } },
  { key: 'hello_bn', say: ['nomoshkar', 'nomoskar', 'nomoshkaar', 'নমস্কার'], back: ['Nomoshkar!'], then: 'bnLatin', native: { back: ['নমস্কার!'], then: 'bn' } },
  { key: 'hello_as', say: ['নমস্কাৰ'], back: ['Nomoskar!'], then: 'asLatin', native: { back: ['নমস্কাৰ!'], then: 'as' } },
  { key: 'hello_ta', say: ['vanakkam', 'vanakam', 'வணக்கம்'], back: ['Vanakkam!'], then: 'taLatin', native: { back: ['வணக்கம்!'], then: 'ta' } },
  { key: 'hello_te', say: ['namaskaram andi', 'namaskaram', 'నమస్కారం', 'నమస్తే'], back: ['Namaskaram!'], then: 'en', native: { back: ['నమస్కారం!'], then: 'te' } },
  { key: 'hello_ml', say: ['നമസ്കാരം', 'നമസ്തേ'], back: ['നമസ്കാരം!'], then: 'ml' },
  { key: 'hello_kn', say: ['namaskara', 'ನಮಸ್ಕಾರ', 'ನಮಸ್ತೆ'], back: ['Namaskara!'], then: 'knLatin', native: { back: ['ನಮಸ್ಕಾರ!'], then: 'kn' } },
  { key: 'hello_gu', say: ['નમસ્તે', 'નમસ્કાર'], back: ['નમસ્તે!'], then: 'gu' },
  { key: 'hello_pa', say: ['ਨਮਸਤੇ', 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ'], back: ['ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ!'], then: 'pa' },
  { key: 'hello_or', say: ['ନମସ୍କାର', 'ନମସ୍ତେ'], back: ['ନମସ୍କାର!'], then: 'or' },
  { key: 'hello_hi', say: ['namaste', 'namastey', 'namsate', 'namste', 'namaskar', 'namaskaar', 'pranam', 'pranaam', 'parnam', 'suprabhat', 'shubh prabhat', 'shubh ratri', 'नमस्ते', 'नमस्कार', 'प्रणाम', 'सुप्रभात', 'शुभ रात्रि'],
    back: ['Namaste!', 'Namaste ji!', 'Namaskar!', 'Namaste, aaiye!'], then: 'hinglish', native: { back: ['नमस्ते!', 'नमस्कार!'], then: 'hi' } },

  // ── English, and what everyone types ──────────────────────────────────────
  { key: 'good_night', say: ['good night', 'gn', 'goodnight', 'gud night', 'gud nite', 'good nite', 'sweet dreams', 'gn sd'], back: ['Good night! Your bookings are safe with me.', 'Sleep well. I will keep an eye on the calendar.', "Good night! I'm up all night, come back any time.", 'Good night, see you tomorrow.', 'Rest well! The reminders will go out on their own.', 'Good night! No alarm needed, that is my job.'], then: null },
  { key: 'good_morning', say: ['good morning', 'gm', 'gud morning', 'goodmorning', 'good mrng', 'gud mrng', 'gud mng', 'very good morning', 'morning'], back: ['Good morning!', 'Morning! Chai first, then work.', 'Good morning! The calendar is up before both of us.', "Morning! Fresh day, fresh slots.", 'A very good morning!', 'Good morning! You are early, I like it.'], then: 'en' },
  { key: 'good_afternoon', say: ['good afternoon', 'gud afternoon', 'goodafternoon', 'afternoon'], back: ['Good afternoon!', 'Afternoon! Lunch done?', 'Good afternoon! The sleepy hour, but I am awake.', 'Hello, good afternoon!'], then: 'en' },
  { key: 'good_evening', say: ['good evening', 'gud evening', 'goodevening', 'good eve', 'evening', 'ge'], back: ['Good evening!', 'Evening! How did the day treat you?', 'Good evening! Chai time, isn\'t it?', 'Hello, good evening!'], then: 'en' },
  { key: 'hi', say: ['hi', 'hii', 'hey', 'hay', 'heya', 'hiya', 'hello', 'helo', 'hlo', 'hlw', 'hllo', 'hellow', 'hallo', 'halo', 'hy', 'yo', 'hola', 'greetings', 'hi there', 'हाय', 'हैलो', 'हेलो', 'हॅलो'],
    back: ['Hey!', 'Hello!', 'Hi! Good to see you.', "Hey! You caught me between two calendars.", 'Hello hello!', 'Hi! Right on time.', "Hey! I was just tidying the calendar.", "Hi! I don't bite, I only book."], then: 'en', native: { back: ['हेलो!', 'नमस्ते!'], then: 'hi' } },
];

// Words around a greeting that change nothing.
const EXTRA = new Set(['ji', 'jee', 'tithi', 'tithiji', 'meeticulous', 'sir', 'madam', 'maam', 'mam', 'bhai', 'bhaiya', 'bro', 'didi', 'dear', 'team', 'there', 'all', 'everyone', 'everybody', 'guys', 'friend', 'friends', 'dost', 'sab', 'sabko', 'to', 'you', 'जी', 'तिथि', 'तिथी', 'दोस्तों', 'सबको']);

// One spelling for all: no case, punctuation or emoji, and every run of a repeated letter is one
// letter, so "Goooood morningggg!!" and "good morning" are the same.
const canon = (s) => String(s || '').normalize('NFC').toLowerCase()
  .replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
  .replace(/([a-z])\1+/g, '$1').replace(/\s+/g, ' ').trim();

const EXTRA_CANON = new Set([...EXTRA].map(canon));
const BY_PHRASE = new Map();
GREETINGS.forEach((g, rank) => g.say.forEach((p) => {
  const k = canon(p);
  if (!BY_PHRASE.has(k)) BY_PHRASE.set(k, rank);
}));
const LONGEST = Math.max(...[...BY_PHRASE.keys()].map((k) => k.split(' ').length));

/** The greeting a message is made of, or null when it says anything else. */
function match(message) {
  if (String(message || '').length > 120) return null;
  const words = canon(message).split(' ').filter(Boolean);
  let best = null;
  for (let i = 0; i < words.length;) {
    let took = 0;
    for (let n = Math.min(LONGEST, words.length - i); n > 0 && !took; n -= 1) {
      const rank = BY_PHRASE.get(words.slice(i, i + n).join(' '));
      if (rank !== undefined) { best = best === null ? rank : Math.min(best, rank); took = n; }
    }
    if (!took && EXTRA_CANON.has(words[i])) took = 1;
    if (!took) return null;
    i += took;
  }
  return best === null ? null : GREETINGS[best];
}

/** Every reply a greeting can get, for the script it was typed in. */
function linesFor(greeting, message = '') {
  const typedNative = /[^\p{Script=Latin}\P{L}]/u.test(message);
  const { native } = greeting;
  const inScript = native && typedNative && (!native.script || new RegExp(`\\p{Script=${native.script}}`, 'u').test(message));
  // Typed in another script than the one we hold: Devanagari Hindi is the closest honest answer.
  const from = inScript ? native : greeting;
  if (!from.then) return from.back;
  // A reply that already asks something is not followed by a second question.
  const then = greeting.kept || !CHAT[from.then] ? THEN[from.then] : [...THEN[from.then], CHAT[from.then]];
  return from.back.flatMap((b) => (/\?$/.test(b) ? [b] : then.map((t) => `${b} ${t}`)));
}

const ALL_LINES = new Set(GREETINGS.flatMap((g) => [...linesFor(g), ...(g.native ? linesFor({ ...g.native, kept: g.kept }) : [])]));

/**
 * reply(message, { history, random }) → a saved line, or null when the AI should answer.
 * history: [{ role, content }], oldest first.
 */
function reply(message, { history = [], random = Math.random } = {}) {
  const greeting = match(message);
  if (!greeting) return null;
  const said = history.filter((m) => m.role === 'assistant').map((m) => String(m.content || '').trim());
  if (said.length > 1 && said.slice(-2).every((l) => ALL_LINES.has(l))) return null; // enough stock lines
  const fresh = linesFor(greeting, message).filter((l) => !said.includes(l));
  return fresh.length ? fresh[Math.floor(random() * fresh.length)] : null;
}

module.exports = { reply, match, linesFor, canon, GREETINGS, CHAT, ALL_LINES };
