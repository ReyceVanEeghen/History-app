// The content of the app. Each topic is one stop in the feed.
// A card can be written two ways:
//   1. Just a Wikipedia article title, e.g. "Colosseum". The photo, a short description and the
//      source link are loaded from Wikipedia. Quick, but the text is generic.
//   2. A written card: { wiki, title, top, bottom }. The photo and source link still come from the
//      Wikipedia article named in "wiki"; the words are ours. "top" is the fact, shown at the top of
//      the photo. "bottom" is why it matters and how it leads to the next card.
// A topic can also have an "intro" line for its cover. Written cards are the standard to aim for:
// the four cards of a topic should tell one story in order.
window.APP_NAME = "Backstory";

window.TOPICS = [
  { id: "lost-landmarks", title: "Landmarks that no longer exist", era: "1800s and 1900s", theme: "Lost places",
    cards: ["Pennsylvania Station (1910–1963)", "The Crystal Palace", "Sutro Baths", "Singer Building"] },
  { id: "last-of-kind", title: "The last of their kind", era: "1800s and 1900s", theme: "Last of their kind",
    cards: ["Thylacine", "Martha (passenger pigeon)", "Lonesome George", "Quagga"] },
  { id: "rome-built", title: "What Rome built to last", era: "Ancient Rome", theme: "Lost places",
    cards: ["Colosseum", "Pantheon, Rome", "Pont du Gard", "Baths of Caracalla"] },
  { id: "voyages", title: "Voyages that went wrong", era: "1800s and 1900s", theme: "Gone wrong",
    cards: ["Franklin's lost expedition", "Endurance (1912 ship)", "Terra Nova Expedition", "Mary Celeste"] },
  { id: "vanished-relics", title: "Relics that vanished", era: "1800s and 1900s", theme: "Lost relics",
    cards: ["Amber Room", "Irish Crown Jewels", "Peking Man", "Royal Casket"] },
  { id: "unsolved", title: "Still unsolved", era: "Across the ages", theme: "Mysteries",
    cards: ["Voynich manuscript", "Dyatlov Pass incident", "Roanoke Colony", "Antikythera mechanism"] },
  { id: "ww2-machines", title: "Machines of the Second World War", era: "World War II", theme: "Inventions",
    cards: ["Enigma machine", "Supermarine Spitfire", "LCVP (United States)", "Mulberry harbours"] },
  { id: "ww1-front", title: "The Western Front", era: "World War I", theme: "Horrors",
    cards: ["Western Front (World War I)", "Christmas truce", "Battle of the Somme", "Harlem Hellfighters"] },
  { id: "crusades", title: "The Crusades in four stops", era: "The Crusades", theme: "Gone wrong",
    intro: "How Jerusalem was taken, held and lost, 1099 to 1291.",
    cards: [
      { wiki: "Siege of Jerusalem (1099)", title: "1099: Jerusalem is taken",
        top: "Four years after Pope Urban II called for a crusade, the army reached Jerusalem. On 15 July 1099 a siege tower was pushed against the wall and the crusaders got in.",
        bottom: "Thousands of the city's Muslims and Jews were killed in the days that followed. The crusaders now held Jerusalem, and the next two centuries were a fight to keep it." },
      { wiki: "Knights Templar", title: "The knights who guarded the road",
        top: "Pilgrims poured in, and the roads were dangerous. Around 1118 a small group of knights swore to protect them and set up on the Temple Mount, which is where the name Templar comes from.",
        bottom: "They grew into a rich military order that also moved money for pilgrims, an early kind of banking. Orders like this became the standing army of the crusader states." },
      { wiki: "Krak des Chevaliers", title: "The castle that held the frontier",
        top: "A rival order, the Knights Hospitaller, was given this castle in 1142. It guarded the plain between Homs and the crusader city of Tripoli.",
        bottom: "It was strong enough that Saladin looked at it in 1188 and marched on. It fell in 1271, after Sultan Baibars sent a forged letter telling the garrison to surrender." },
      { wiki: "Siege of Acre (1291)", title: "1291: the last city",
        top: "By 1291 the crusaders held little more than Acre, on the coast. Sultan al-Ashraf Khalil besieged it for six weeks and broke in on 18 May.",
        bottom: "Acre was the kingdom's last major stronghold. With it gone, the crusader states on the mainland were finished, 192 years after Jerusalem was taken." }
    ] },
  { id: "vietnam", title: "The Vietnam War up close", era: "Vietnam War", theme: "Horrors",
    cards: ["Ho Chi Minh trail", "Củ Chi tunnels", "Bell UH-1 Iroquois", "Fall of Saigon"] },
  { id: "inventions", title: "Inventions that changed a day's work", era: "Across the ages", theme: "Inventions",
    cards: ["Printing press", "Difference engine", "Wright Flyer", "ENIAC"] },
  { id: "egypt", title: "Egypt, carved and buried", era: "Ancient Egypt", theme: "Lost relics",
    cards: ["Mask of Tutankhamun", "Great Sphinx of Giza", "Rosetta Stone", "Abu Simbel"] },
  { id: "disasters", title: "Disasters nobody saw coming", era: "1800s and 1900s", theme: "Disasters",
    cards: ["Great Molasses Flood", "Hindenburg disaster", "Halifax Explosion", "Tunguska event"] },
  { id: "vikings", title: "What the Vikings left behind", era: "The Vikings", theme: "Lost relics",
    cards: ["Oseberg Ship", "L'Anse aux Meadows", "Lindisfarne", "Lewis chessmen"] },
  { id: "cold-war", title: "The Cold War in objects", era: "The Cold War", theme: "Inventions",
    cards: ["Berlin Wall", "Sputnik 1", "Checkpoint Charlie", "Lockheed U-2"] },
  { id: "shipwrecks", title: "Ships on the sea floor", era: "Across the ages", theme: "Shipwrecks",
    cards: ["Vasa (ship)", "Mary Rose", "RMS Lusitania", "Wreck of the Titanic"] }
];
