// The stories are written in American spelling. This lists the British spellings and what they become.
//   node tools/us-spelling.mjs          says where a British spelling is left (check.mjs asks the same question)
//   node tools/us-spelling.mjs --fix    changes them in topics.js, quiz.js and cases.js
// Left alone: words in quotation marks, article names, links, ids, and the names in KEEP.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const PAIRS = `metre meter|metres meters|kilometre kilometer|kilometres kilometers|centimetre centimeter|centimetres centimeters|millimetre millimeter|millimetres millimeters|litre liter|litres liters
colour color|colours colors|coloured colored|colouring coloring|colourful colorful|colourless colorless|theatre theater|theatres theaters|amphitheatre amphitheater|amphitheatres amphitheaters|centre center|centres centers|centred centered
harbour harbor|harbours harbors|armour armor|armoured armored|honour honor|honours honors|honoured honored|honouring honoring|honourable honorable|favour favor|favours favors|favourite favorite|favourites favorites
neighbour neighbor|neighbours neighbors|neighbouring neighboring|neighbourhood neighborhood|rumour rumor|rumours rumors|rumoured rumored|labour labor|labourer laborer|labourers laborers|flavour flavor|flavours flavors|flavoured flavored|flavouring flavoring
humour humor|parlour parlor|savoury savory|saviour savior|endeavour endeavor|behaviour behavior|mould mold|moulds molds|moulded molded|vapour vapor|splendour splendor|vigour vigor|smoulder smolder|smouldering smoldering
travelled traveled|travelling traveling|traveller traveler|travellers travelers|quarrelled quarreled|quarrelling quarreling|modelled modeled|modelling modeling|remodelled remodeled|cancelled canceled|signalled signaled|tunnelled tunneled|labelled labeled|fuelled fueled|duelling dueling|shrivelled shriveled|jeweller jeweler|jewellers jewelers|jewelled jeweled|jewellery jewelry|marvelled marveled|woollen woolen|counsellors counselors|councillor council member
plough plow|ploughs plows|ploughed plowed|ploughing plowing|grey gray|greys grays|greyish grayish|moustache mustache|moustaches mustaches|axe ax|storey story|storeys stories|tyre tire|tyres tires|pyjamas pajamas|cheque check|cheques checks|kerb curb|sceptic skeptic|sceptics skeptics|sceptical skeptical|sceptre scepter|sabre saber|sabres sabers|fibre fiber|fibres fibers|spectre specter|draughts checkers|draught draft|miaow meow|prised pried|spelt spelled|programme program|programmes programs|catalogue catalog|chilli chili|chillies chilies|artefact artifact|artefacts artifacts|rouble ruble|roubles rubles|ageing aging|judgement judgment|aluminium aluminum|sulphur sulfur|caesium cesium|haemophilia hemophilia|leukaemia leukemia|anaesthetic anesthetic|encyclopaedia encyclopedia
licence license|licences licenses|defence defense|defences defenses|offence offense|practise practice|practised practiced|practising practicing|maths math|aeroplane airplane|aeroplanes airplanes|petrol gasoline|lorry truck|lorries trucks|motorway highway|windscreen windshield|nappy diaper|pavement sidewalk
baptised baptized|recognised recognized|recognise recognize|apologised apologized|organised organized|organise organize|organisers organizers|organisation organization|realise realize|realised realized|fertiliser fertilizer|decolonisation decolonization|ostracise ostracize|vandalised vandalized|synchronised synchronized|modernise modernize|modernised modernized|modernising modernizing|authorised authorized|westernisation westernization|nationalised nationalized|criticised criticized|scandalised scandalized|civilised civilized|civilisation civilization|civilisations civilizations|bowdlerise bowdlerize|paralysed paralyzed|analysed analyzed`;
const TO = new Map(PAIRS.split(/[|\n]/).map((p) => { const i = p.indexOf(" "); return [p.slice(0, i), p.slice(i + 1)]; }));
TO.delete("axe"); // both are right in American English
const WORD = new RegExp("(?<![\\p{L}])(" + [...TO.keys()].sort((a, b) => b.length - a.length).join("|") + ")(?![\\p{L}])", "giu");
// Names of people, places, ships, books and companies, and one story that is about spelling itself.
const KEEP = /Tyre\b|Jane Grey\b|Grey Ghost|Grey Owl|Earl Grey|Endeavour\b|Labour Party|The Theatre\b|Theatre of|(?:Broadway|Pompey's|Iroquois|Globe|Royal|Ford's) Theatre|Saviour on|Centre of the Earth|Encyclopaedia Britannica|horse Traveller|Irish Travellers|Rumours\. They|film Spectre|colour became color and centre|Greyfriars|Holy Sepulchre/g;
const QUOTED = /"[^"]*"|\u201c[^\u201d]*\u201d/g;
export const SKIP = new Set(["dictionary-makers"]);
export function american(s) {
  const safe = []; for (const re of [KEEP, QUOTED]) for (const m of s.matchAll(re)) safe.push([m.index, m.index + m[0].length]);
  return s.replace(WORD, (w, _g, at) => {
    if (safe.some(([a, b]) => at >= a && at < b)) return w;
    const to = TO.get(w.toLowerCase()); return w[0] === w[0].toLowerCase() ? to : to[0].toUpperCase() + to.slice(1);
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fix = process.argv.includes("--fix"), root = new URL("../", import.meta.url), w = {}; let n = 0;
  for (const f of ["topics.js", "photos.js", "quiz.js", "cases.js"]) new Function("window", fs.readFileSync(new URL(f, root), "utf8"))(w);
  const keys = new Set(Object.keys(w.PHOTO_DATA)), LIT = /"(?:[^"\\]|\\.)*"/g;
  for (const f of ["topics.js", "quiz.js", "cases.js"]) {
    const src = fs.readFileSync(new URL(f, root), "utf8"); let id = "";
    const out = src.replace(LIT, (lit, at) => {
      const before = src.slice(Math.max(0, at - 12), at), after = src.slice(at + lit.length, at + lit.length + 3), v = JSON.parse(lit);
      if (/^\s*:/.test(after) && /^[a-z0-9-]+$/.test(v)) { id = v; return lit; }
      if (/\bid\s*:\s*$/.test(before)) { id = v; return lit; }
      if (/^\s*:/.test(after) || /(card|shot)\(\s*$/.test(before) || /^https?:/.test(v) || keys.has(v) && /^\s*\)/.test(after) || SKIP.has(id)) return lit;
      if (/-/.test(v) && /^[a-z0-9-]+$/.test(v) && w.TOPICS.some((t) => t.id === v)) return lit;
      const to = american(v); if (to === v) return lit;
      n++; if (!fix) console.log(id + ": " + v); return JSON.stringify(to);
    });
    if (fix && out !== src) fs.writeFileSync(new URL(f, root), out);
  }
  console.log(n + (fix ? " pieces of text changed" : " pieces of text still have a British spelling")); process.exit(!fix && n ? 1 : 0);
}
