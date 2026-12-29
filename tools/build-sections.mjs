// Sorts every topic into the sections people browse on Explore, and writes sections.js.  node tools/build-sections.mjs
// Each topic has one home section and any number of others it also belongs in. A section needs at least 12 topics.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), w = {};
for (const f of ["topics.js", "photos.js"]) new Function("window", fs.readFileSync(path.join(root, f), "utf8"))(w);
const T = w.TOPICS;
// id, name, one plain sentence on what it is and why to read it, group, cover photograph [article, x%, y%], rule
// rule: era / theme = its home; also = other themes or eras that count; words = looked for in the title, summary and headlines
const S = [
  ["unsolved", "Unsolved Cases", "Bombings, thefts and strange deaths that police never figured out. Read the clues and make up your own mind.", "Case files", ["Wall Street bombing", 50, 40], { theme: ["Unsolved Case"] }],
  ["missing", "Missing Persons", "People who walked out of a door or took off in a plane and were never seen again. What we know, and what we don't.", "Case files", ["Charles Kingsford Smith", 50, 25], { theme: ["Missing Persons"] }],
  ["murder", "Murder Mysteries", "Real murders that still split people today. The suspects, the evidence and the holes in it.", "Case files", ["Thelma Todd", 50, 20], { theme: ["Murder Mystery"] }],
  ["solved", "Mysteries Solved", "Cases that stumped everybody until one clue cracked them. Every one tells you how it was solved.", "Case files", ["Racetrack Playa", 50, 60], { theme: ["Mystery Solved"] }],
  ["mysteries", "Unexplained Mysteries", "Lost messages, odd objects and events that experts still argue about.", "Case files", ["Voynich manuscript", 50, 40], { theme: ["Mysteries"], words: /\b(mystery|mysterious|unexplained|nobody knows|no one knows|riddle|undeciphered|vanish\w*)\b/i }],
  ["crime", "Heists and Con Artists", "People who sold things they didn't own, robbed trains and fooled experts. Some even got away with it.", "Case files", ["Victor Lustig", 30, 30], { theme: ["Heists and cons"], words: /\b(heist|robber\w*|robbed|thief|thieves|stole|stolen|forger\w*|forged|fake[sd]?|con man|con artist|swindl\w*|fraud\w*|hoax\w*|smuggl\w*|gangster\w*|outlaw\w*)\b/i }],
  ["spies", "Spies and Secrets", "Double agents, code breakers and secret plans that changed wars.", "Case files", ["Mata Hari", 50, 20], { theme: ["Spies"], words: /\b(spy|spies|spying|espionage|secret agent\w*|double agent\w*|codebreak\w*|code breakers?|cipher|enigma)\b/i }],

  ["first-cities", "The First Cities", "How people went from small villages to cities, writing and laws, about 5,000 years ago in the Middle East and Asia.", "Ancient world", ["Lamassu", 50, 40], { era: ["The first civilisations"] }],
  ["egypt", "Ancient Egypt", "Pyramids, mummies and kings called pharaohs, along the river Nile. It lasted about 3,000 years.", "Ancient world", ["Great Sphinx of Giza", 50, 40], { era: ["Ancient Egypt"], words: /\b(pharaoh\w*|pyramids? of giza|tutankhamun|ancient egypt\w*|cleopatra)\b/i }],
  ["greece", "Ancient Greece", "The people who gave us the Olympics, theater and voting. They also fought each other all the time.", "Ancient world", ["Alexander the Great", 50, 18], { era: ["Ancient Greece"], words: /\b(ancient greek?s?|ancient greece|athens|athenian\w*|spartan?s?|alexander the great)\b/i }],
  ["rome", "Ancient Rome", "Emperors, gladiators and an army that took over most of Europe. A lot of it still stands.", "Ancient world", ["Colosseum", 50, 45], { era: ["Ancient Rome"], words: /\b(ancient rom\w+|roman (empire|army|emperor|legion)\w*|gladiator\w*|julius caesar|pompeii)\b/i }],
  ["china", "China", "One of the oldest countries on Earth: the Great Wall, a clay army and the people who invented paper and gunpowder.", "Ancient world", ["Terracotta Army", 50, 40], { era: ["Imperial China"], words: /\b(china|chinese|beijing|peking)\b/i }],
  ["americas", "Aztecs, Maya and Inca", "Huge cities and empires in Mexico, Central and South America, long before Columbus showed up.", "Ancient world", ["Machu Picchu", 50, 40], { era: ["The ancient Americas"], words: /\b(aztecs?|mayas?|incas?|olmecs?|machu picchu|teotihuacan|nazca)\b/i }],

  ["vikings", "Vikings", "Sailors and raiders from Norway, Denmark and Sweden, about 1,000 years ago. They reached America first.", "Middle Ages and empires", ["Oseberg Ship", 50, 40], { era: ["The Vikings"], words: /\b(vikings?|norse)\b/i }],
  ["medieval", "Knights and Castles", "Europe from about the year 500 to 1500: castles, plague, holy wars and very strange medicine.", "Middle Ages and empires", ["Krak des Chevaliers", 50, 40], { era: ["The Middle Ages", "The Crusades"], words: /\b(medieval|middle ages|knights?|crusad\w*|castles?)\b/i }],
  ["samurai", "Samurai Japan", "Warriors, warlords and a country that shut its doors to the world for 200 years.", "Middle Ages and empires", ["Himeji Castle", 50, 40], { era: ["Samurai Japan"], words: /\b(samurai|shoguns?|japan|japanese)\b/i }],
  ["asia", "Mongols and Empires of Asia", "Genghis Khan, the Taj Mahal, Angkor and the big kingdoms between Turkey and Vietnam.", "Middle Ages and empires", ["Genghis Khan", 50, 42], { era: ["The Mongol Empire", "Empires of the East"], words: /\b(mongols?|genghis|ottomans?|mughals?|persian?s?|angkor)\b/i }],
  ["africa", "African Kingdoms", "Kingdoms that got rich on gold and trade, built giant stone cities and beat European armies.", "Middle Ages and empires", ["Mansa Musa", 50, 10], { era: ["African kingdoms"], words: /\b(ethiopia\w*|zulus?|mali empire|benin|african kingdoms?|great zimbabwe|kush)\b/i }],
  ["renaissance", "The Renaissance", "Italy and Europe around 1400 to 1600, when Leonardo, Michelangelo and some very rich families changed art and science.", "Middle Ages and empires", ["Mona Lisa", 50, 20], { era: ["The Renaissance"], words: /\b(renaissance|leonardo|michelangelo|medici)\b/i }],
  ["rulers", "Kings, Queens and Conquerors", "The people in charge: the brilliant ones, the cruel ones and the ones who lost everything.", "Middle Ages and empires", ["Elizabeth I", 50, 8], { theme: ["Rulers", "Conquerors"] }],

  ["battles", "Wars and Battles", "The fights that changed borders, and the odd things that decided them.", "Wars", ["Christmas truce", 50, 40], { theme: ["Great wars"], era: ["The age of Napoleon"], words: /\b(battles?|sieges?|war|wars|army|armies)\b/i }],
  ["ww1", "World War I", "1914 to 1918: trenches, tanks and gas. Four years that ended four empires.", "Wars", ["Mark I tank", 50, 50], { era: ["World War I"], words: /\b(world war i|first world war)\b/i }],
  ["ww2", "World War II", "1939 to 1945, the biggest war in history. Big battles, small acts of courage and secrets kept for decades.", "Wars", ["Japanese battleship Yamato", 50, 50], { era: ["World War II"], words: /\b(world war ii|second world war|nazis?|hitler)\b/i }],
  ["civil-war", "The American Civil War", "1861 to 1865: the North and South of the United States at war over slavery.", "Wars", ["Abraham Lincoln", 50, 20], { era: ["The American Civil War"], words: /\b(american civil war|abraham lincoln|confedera\w*|gettysburg)\b/i }],
  ["cold-war", "The Cold War", "1947 to 1991: America and the Soviet Union nearly blew up the world, several times.", "Wars", ["Berlin Wall", 50, 50], { era: ["The Cold War"], words: /\b(cold war|berlin wall|kgb|soviets?|nuclear)\b/i }],

  ["america", "American History", "From the first colonies to the moon landing: presidents, protests, and people who wouldn't sit down.", "Places and people", ["Empire State Building", 50, 30], { era: ["Revolutionary America", "Modern America"], also: ["The American Civil War", "The Wild West"], words: /\b(new york|chicago|boston|philadelphia|california|texas|white house|united states|george washington)\b/i }],
  ["wild-west", "The Wild West", "Cowboys, outlaws, gold and the Native American nations who fought to keep their land.", "Places and people", ["Sitting Bull", 50, 28], { era: ["The Wild West"], words: /\b(wild west|cowboys?|gold rush|native americans?|lakota|apache|sheriff)\b/i }],
  ["pirates", "Pirates", "Blackbeard and the rest: how pirates really lived, and why it usually ended badly.", "Places and people", ["Blackbeard", 50, 3], { era: ["The age of pirates"], words: /\b(pirates?|piracy|buccaneers?)\b/i }],
  ["explorers", "Explorers", "People who sailed, walked or flew off the edge of the map. Some came back.", "Places and people", ["Fram (ship)", 50, 50], { era: ["The age of exploration"], theme: ["Explorers"], words: /\b(explorers?|expeditions?|south pole|north pole|everest|voyages?)\b/i }],
  ["women", "Women in History", "Rulers, fighters, scientists and rebels. Plenty of them never got the credit.", "Places and people", ["Harriet Tubman", 50, 20], { women: true }],
  ["heroes", "Heroes", "Ordinary people who did something brave when it counted.", "Places and people", ["Wojtek (bear)", 50, 25], { theme: ["Heroes"] }],
  ["lost-places", "Lost Cities and Places", "Cities buried by ash, swallowed by jungle or just walked away from.", "Places and people", ["Pompeii", 50, 45], { theme: ["Lost places"], words: /\b(lost cit\w+|ghost towns?|abandoned|ruins?|buried cit\w+|underwater cit\w+)\b/i }],

  ["treasure", "Treasures and Artifacts", "Gold masks, lost crowns and objects that tell us how people lived. Some are still missing.", "Things and ideas", ["Mask of Tutankhamun", 50, 30], { theme: ["Lost relics"], words: /\b(treasures?|artifacts?|relics?|crowns?|jewels?|hoards?|tombs?|statues?|diamonds?|museum)\b/i }],
  ["inventions", "Inventions", "Who came up with the things you use every day, and how often it was an accident.", "Things and ideas", ["Wright Flyer", 50, 50], { theme: ["Inventions"], words: /\b(invent\w*|patents?|first (car|plane|phone|computer|camera)\w*)\b/i }],
  ["space", "Space", "The race to the Moon, and the people and animals who went up first.", "Things and ideas", ["Buzz Aldrin", 50, 25], { era: ["The Space Race"], words: /\b(space|astronauts?|cosmonauts?|moon landing|apollo|nasa|rockets?|satellites?|comets?|telescopes?)\b/i }],
  ["ships", "Ships and the Sea", "Shipwrecks, sea battles and boats that sailed off and were never found.", "Things and ideas", ["Vasa (ship)", 50, 45], { theme: ["Shipwrecks"], words: /\b(ships?|shipwrecks?|sank|sinking|titanic|submarines?|sailors?|lighthouses?|voyages?|at sea)\b/i }],
  ["medicine", "Plagues and Medicine", "Diseases that emptied cities, and the odd, brave or awful ways people tried to cure them.", "Things and ideas", ["Plague doctor", 50, 3], { theme: ["Medicine"], words: /\b(plagues?|disease|medicine|doctors?|surg\w+|vaccin\w+|epidemics?|cholera|smallpox|hospitals?|nurses?|penicillin)\b/i }],
  ["food", "Food and Drink", "Where pizza, ketchup and coffee come from, and the wars people have had over dinner.", "Things and ideas", ["Pizza Margherita", 50, 50], { words: /\b(foods?|cooks?|cooking|chefs?|bread|cheese|chocolate|coffee|tea|beer|wine|sugar|salt|spices?|kitchen|recipes?|sweets|restaurants?|dinner|soups?|pizza|potato\w*|carrots?|ketchup|breakfast|sandwich\w*|fruits?|ice cream|candy|cakes?|plates?|dish(es)?|vegetables?|herbs?|drinks?|cocktails?|puddings?|sausages?|cheeses?|breads?)\b/i, tight: true }],
  ["animals", "Animals", "Dogs, horses, pigeons and one bear who changed history.", "Things and ideas", ["Great auk", 50, 20], { theme: ["Animals", "Last of their kind"], words: /\b(animals?|dogs?|horses?|cats?|elephants?|pigeons?|bears?|birds?|whales?|lions?|zoos?|extinct)\b/i, tight: true }],
  ["disasters", "Disasters", "Fires, floods, crashes and plans that went badly wrong, and what people learned.", "Things and ideas", ["Hindenburg disaster", 50, 35], { theme: ["Disasters", "Gone wrong"], words: /\b(disasters?|earthquakes?|tsunamis?|volcan\w+|erupt\w+|floods?|great fire|famines?|crash\w*|explosions?|collapsed?|avalanches?)\b/i }],
  ["dark", "Dark History", "Witch trials, body snatchers and cruel punishments. Not for bedtime.", "Things and ideas", ["Malleus Maleficarum", 50, 30], { theme: ["Horrors"], words: /\b(witch\w*|tortur\w*|execut\w*|guillotine|massacres?|poison\w*|body snatch\w*|slavery|slaves?)\b/i }],
  ["daily-life", "Daily Life", "What people wore, played, bought and complained about in the past.", "Things and ideas", ["Turnspit dog", 50, 50], { theme: ["Everyday life"] }],
  ["strange", "Strange but True", "Stories that sound made up. They're not.", "Things and ideas", ["Mechanical Turk", 50, 30], { theme: ["Strange but true"] }]
];
const by = new Map(S.map((s) => [s[0], s])), home = new Map(), also = new Map(T.map((t) => [t.id, new Set()])), strong = new Map();
const eraHome = new Map(), themeHome = new Map();
S.forEach(([id, , , , , r]) => { (r.era || []).forEach((e) => eraHome.set(e, id)); (r.theme || []).forEach((e) => themeHome.set(e, id)); });
// Topics about the broad eras go home by their kind of story; the rest go home by their era.
const BROAD = new Set(["Across the ages", "1800s and 1900s", "The Victorian age", "Modern America"]);
for (const t of T) home.set(t.id, t.status || BROAD.has(t.era) ? themeHome.get(t.theme) : eraHome.get(t.era));
const CASES = new Set(["unsolved", "missing", "murder", "solved"]);
for (const t of T) {
  const head = [t.title, t.intro].join(" . "), heads = head + " . " + t.cards.map((c) => c.title + " . " + (t.status ? "" : c.wiki)).join(" . "), all = t.cards.map((c) => c.top + " " + c.bottom).join(" ");
  const set = also.get(t.id);
  for (const [id, , , , , r] of S) {
    if (CASES.has(id) && !t.status) continue;
    if ((r.era || []).includes(t.era) || (r.theme || []).includes(t.theme) || (r.also || []).includes(t.era)) set.add(id);
    if (r.words) { const g = new RegExp(r.words.source, "gi"), n = (heads.match(g) || []).length; strong.set(id + t.id, n); const k = t.cards.filter((c) => r.words.test(c.title + " . " + (t.status ? "" : c.wiki) + " . " + (r.tight ? "" : c.top))).length; // how many of the six cards are about it
      if (r.words.test(t.title) && k >= 1 || r.words.test(head) && k >= 2 || k >= 3) set.add(id); }
    if (r.women) { const she = (all.match(/\b(she|her|hers|herself|queen|empress|women|woman)\b/gi) || []).length, he = (all.match(/\b(he|his|him|himself|king|emperor|men|man)\b/gi) || []).length; if (she >= 9 && she > he * 1.6) set.add(id); }
  }
  // a topic about everyday things that is mostly about food, animals or ships belongs there first
  if (["daily-life", "strange", "heroes"].includes(home.get(t.id))) for (const id of ["food", "ships", "animals"]) if (set.has(id) && strong.get(id + t.id) >= 4) { set.add(home.get(t.id)); home.set(t.id, id); break; }
  set.delete(home.get(t.id));
}
// Best first: topics home here before visitors, names most people know first, then the ones that read easiest.
const KNOWN = /titanic|pompeii|everest|cleopatra|tutankhamun|einstein|napoleon|hitler|caesar|alexander the great|genghis|joan of arc|anne frank|rosa parks|martin luther king|lincoln|washington|columbus|leonardo|mona lisa|great wall|pyramid|sphinx|stonehenge|colosseum|gladiator|spartan|spartacus|viking|samurai|ninja|blackbeard|pirate|black death|plague|chernobyl|hiroshima|moon landing|apollo|berlin wall|d-day|pearl harbor|enigma|jack the ripper|bermuda|roswell|atlantis|easter island|machu picchu|petra|terracotta|taj mahal|rasputin|marie antoinette|guillotine|henry viii|elizabeth|victoria|tesla|edison|wright brothers|marie curie|frida|amelia earhart|houdini|al capone|bonnie and clyde|billy the kid|wild west|gold rush|salem|witch|dracula|vlad|nero|cleopatra|hindenburg|krakatoa|san francisco|pizza|coca-cola|ketchup|chocolate|coffee|christmas truce|wojtek|laika|zodiac|db cooper|alcatraz|amber room|rosetta|dead sea scrolls|sutton hoo|nazca|voynich|mary celeste|dyatlov|flight 19|rockefeller|stradivari|lindbergh|osage|mad bomber|dna/i;
const syl = (x) => { x = x.toLowerCase().replace(/(?:es|ed|e)$/, ""); return Math.max(1, (x.match(/[aeiouy]+/g) || []).length); };
const grade = (text) => { const s = Math.max(1, (text.match(/[.!?](\s|$)/g) || []).length), ws = text.match(/[A-Za-z0-9']+/g) || ["a"]; return 0.39 * ws.length / s + 11.8 * ws.reduce((n, x) => n + syl(x), 0) / ws.length - 15.59; };
const rank = (t, id) => (home.get(t.id) === id ? 6 : 0) + Math.min(strong.get(id + t.id) || 0, 6) * 0.6 + (KNOWN.test(t.title) ? 5 : KNOWN.test(t.intro) ? 3 : 0) + (/^(the|a|an|how|why|who|when|what) /i.test(t.title) ? 0.5 : 0) - Math.max(0, grade(t.intro + " " + t.cards[0].top) - 5) * 0.35;
const out = S.map(([id, name, desc, group, pic]) => ({ id, name, desc, group, pic, ids: T.filter((t) => home.get(t.id) === id || also.get(t.id).has(id)).map((t, i) => [rank(t, id), i, t.id]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]) }));
const bad = [];
out.forEach((s) => { if (s.ids.length < 12) bad.push("section too small: " + s.name + " " + s.ids.length); if (!w.PHOTO_DATA[s.pic[0]]) bad.push("section photo missing: " + s.name + " " + s.pic[0]); });
T.forEach((t) => { if (!by.has(home.get(t.id))) bad.push("no home section: " + t.id); });
fs.writeFileSync(path.join(root, "sections.js"), "// The sections on Explore, best topics first, made by tools/build-sections.mjs. SECTION_OF gives each topic its home section.\nwindow.SECTIONS = [\n" + out.map((s) => JSON.stringify(s)).join(",\n") + "\n];\nwindow.SECTION_OF = " + JSON.stringify(Object.fromEntries(home)) + ";\n");
console.log(out.map((s) => s.name + ": " + s.ids.length + " (home " + s.ids.filter((x) => home.get(x) === s.id).length + ")").join("\n"));
if (bad.length) { console.log(bad.join("\n")); process.exit(1); }
