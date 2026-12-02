// The content of the app. Each topic is one stop in the feed.
// "cards" are Wikipedia article titles: the photo, description and source link
// for each card are loaded from Wikipedia when the topic comes on screen.
// To add a topic, copy a block and change the titles.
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
    cards: ["Krak des Chevaliers", "Siege of Jerusalem (1099)", "Knights Templar", "Children's Crusade"] },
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
