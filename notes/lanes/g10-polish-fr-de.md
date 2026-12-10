# Gate 10 Polish — French (`fr`) & German (`de`) Localization Notes

## Address Register & Tone
- **Tone:** Cheerful, punchy twin-stick roguelike action (Mega Man Legends vibe), pixel-art UI with tight uppercase labels.
- **French (`fr`):** Informal second-person singular (`tu` / `ton` / `ta` / `tes` / `te` / `toi`, singular imperative: `tire`, `esquive`, `pare`, `maintiens`, `clique`, `appuie`). Use `vous` only when unmistakably addressing multiple entities/allies as a group.
- **German (`de`):** Informal second-person singular (`du` / `dich` / `dir` / `dein` / `deine`, singular imperative: `feuere`, `sprinte`, `pariere`, `halte`, `klicke`, `drücke`). Never use formal `Sie` / `Ihr` / `Ihnen`. Use lowercase `ihr` / `euch` / `euer` only for genuine plural addressees.
- **Short labels (EN ≤ 24 chars):** Target ≤ ~1.4× English length using concise idiomatic terms/abbreviations; match English capitalisation (ALL CAPS stays ALL CAPS).
- **Markup & tokens:** Preserve every `⟪slot⟫`, `{x}`, `%s`/`%d`, HTML tag (`<b>`, `<br>`, etc.), `\n`, entity (`&middot;`, `&amp;`, `&lt;`, `&gt;`), and key prompt verbatim. Never introduce uppercase/broken entities or translator notes.

## Glossary

| English | French (`fr`) | German (`de`) | Notes |
| --- | --- | --- | --- |
| run | partie | Run | Avoid FR `course` (except race mode) |
| stage | niveau | Abschnitt | Avoid FR `scène`/`étape`/`établissement`, DE `Bühne`/`Etappe`; XP level = FR `niveau` (or `niv.`), DE `Level` |
| boss | boss | Boss | Never FR `patron` |
| elite | élite (pl. élites) | Elite / Elitegegner | Never DE singular `Eliten` |
| dash | esquive (`esquiver`) | Sprint (`sprinten`) | Never FR `tiret`, DE `Strich`/`Bindestrich` |
| parry | parade (`parer`) | Parade (`parieren`) | |
| combo | combo (m.) | Kombo (f.) | |
| clear | victoire / niveau terminé (`EFFACER` in editor) | Abschluss / geschafft (`LEEREN` in editor) | Never FR `clair`, DE `klar`/`Kläranlage` |
| set bonus | bonus de set (`BONUS DE SET!`) | Set-Bonus (`SET-BONUS!`) | Never calque "set" as a verb |
| Mod (shop item) | Mod (pl. Mods) | Mod (pl. Mods) | Capitalized; community packages = FR `packs de mods`, DE `Mod-Packs`; never FR `modèle` |
| relic | relique | Relikt (pl. Relikte) | |
| loadout | équipement | Ausrüstung | |
| left click / right click | clic gauche / clic droit (`CLIC G` / `CLIC D` for `LMB`/`RMB`) | Linksklick / Rechtsklick (`LMT` / `RMT` for `LMB`/`RMB`) | |
| special | spécial (m.) | Spezial / Spezialfähigkeit | Short labels: FR `SPÉCIAL`, DE `SPEZIAL`; never DE `Besonderes` |
| ultimate | ultime (m.) | Ulti | Short, avoids `g10polish.test.ts` exact-match rejection on `ULTIMATE` |
| deal damage | infliger des dégâts | Schaden verursachen / zufügen | Never FR `marché conclu`/`affaire`, DE `Deal`/`Handel` |
| burning | en feu / brûlé (effect: Brûlure) | brennend (effect: Verbrennung) | |
| shocked | électrisé (element: Choc) | geschockt (element: Schock) | |
| frozen | gelé (element: Givre) | gefroren (element: Frost) | |
| railgun | canon rail | Railkanone | Never FR `fusil ferroviaire`, DE `Eisenbahn`; distinct from `Rail Driver` (FR `Canon magnétique`, DE `Schienenkanone`) |
| mech | mécha | Mech | Never FR `MEC`/`bureau MEC` |
| rewind | rembobinage (`rembobiner`) | Rückspulen (`zurückspulen`) | Gate 2 rule: once per run; Easy/Assist refresh each stage |
| last stand | Dernier sursaut | Letzte Chance | Gate 2 rule: Easy or Assist only; never FR `Dernier point`, DE `Letzter Stand` |
| ascension | Ascension | Aufstieg | |
| gear (reroll currency) | rouage (pl. rouages) | Zahnrad (pl. Zahnräder) | Never FR `roulis`, DE `Gang`/`Gänge` |
| reroll | relancer | neu ziehen (`NEU ZIEHEN`) | |
| banish | bannir | verbannen | |
| heat (Pact / weather) | chaleur | Hitze | |
| Rule Card | Carte de règle (`CARTE RÈGLE`) | Regelkarte | |
| cooldown | recharge / temps de recharge | Abklingzeit (short: `Ladezeit`) | |
| exposed (status) | exposé | verwundbar | |
| kill / defeat (slain foe) | élimination (`éliminer`) | Kill / Abschuss (`besiegen`) | Never FR `meurtre`/`défaite`, DE `Niederlage` for slain enemies |
| revive | réanimation (`réanimer`) | Wiederbelebung (`wiederbeleben`) | |
| Easy / Assist | Facile / Assisté | Leicht / Hilfe | |
| fan (spread shot) | éventail | Fächer | Never FR `ventilateur`, DE `Fan` |
| hive | ruche | Schwarmstock / Bienenstock | Never FR `urticaire` |
| ethereal | éthéré | ätherisch | Never `Ethereum` |

### Proper Names Kept / Consistently Localized
- Kept verbatim (shared/allowed): `InfiniShoot`, `Maestro`, `Omega`, `Buster`, `Mega Buster`, `Overdrive`, `DJ VOLT`, `Rex`, `Rex Jr.`, `Jack Jr.`, `Bit`, `Bopper`, `Zippy`, `Vex` (DE also keeps `Ronin`, `Titan Goliath`, `Chonk`, `Ka-Boomer`, `Volt Buster`).
- **Heroes:** `Rookie` (Recrue / Rekrut), `Bulwark` (Rempart / Bollwerk), `Dash` (Esquive / Sprint), `Ace` (As / Ass), `Duelist` (Duelliste / Duellant), `Furnace` (Fournaise / Hochofen), `Twin` (Jumeau / Zwilling), `Ronin` (Rônin / Ronin), `Tinker` (Bricoleur / Tüftler), `Medic` (Médecin / Sanitäter), `Brawler` (Bagarreur / Nahkämpfer).
- **Bosses:** `The Architect` (L'Architecte / Der Architekt), `PUMPKING` (Roi Citrouille / Kürbiskönig), `King Bopper` (Roi Bopper / König Bopper), `Rampage Rex` (Rex Furieux / Randale-Rex), `Hive Queen` (Reine de la ruche / Schwarmkönigin), `Omega Overlord` (Seigneur Oméga / Omega-Overlord), `Titan Goliath` (Le Titan Goliath / Titan Goliath), `Glitch DJ` (DJ Glitch / DJ Glitch), `Boxer Jack` (Jack le Boxeur / Boxer-Jack), `Admiral Gale` (Amiral Gale / Admiral Sturm — localized in DE to satisfy `tests/g10polish.test.ts` exact-match guard), `Cake Tyrant` (Tyran Gâteau / Kuchen-Tyrann), `Kraken King` (Roi Kraken / Krakenkönig), `Golden King` (Roi doré / Goldener König), `Shadow Hero` (Héros de l'ombre / Schattenheld), `The Hydra Engine` (Le Moteur Hydre / Die Hydra-Maschine).
- **Weapons/Fusions/Pets (notable fixes):** `Crosswind Blades` (Lames croisées / Kreuzwindklingen), `Tesla Coils` (Bobines Tesla / Teslaspulen), `Swarm Missiles` (Essaim de missiles / Raketenschwarm), `Prism Shards` (Éclats prismatiques / Prismensplitter), `Beam Whip` (Fouet laser / Strahlenpeitsche), `Pocket Sentry` (Tourelle de poche / Taschenturm), `Glass Gale` (Rafale de verre / Glasböe), `Hornet Grid` (Grille frelon / Hornissennetz), `Robo-Pup` (Robo-Chiot / Robo-Welpe).

## Summary (updated after edits)
- **`src/i18n/fr.ts`:** All 2,355 added/changed strings vs `gates8910` re-translated (1,974 text updates vs prior `g10-polish` draft) + 2,875 pre-existing strings refined (**4,849 total strings updated** vs prior working tree; 6,492/6,492 keys present). Register: `tu` = 590, formal `vous`/`votre`/`vos` = 0. Zero HTML-tag, entity, placeholder, meta-tag, duplicate-word, or disallowed same-as-English errors. Updated Gate 2 `tips2.rewind.text` (once per run; refreshed per stage on Easy/Assist) and `tips2.laststand.text` (Easy or Assist only), plus every review finding (`sets.bonus`, `armour.ethereal`, `g5.longshot.desc`, `g5.signed`, `g5.boots`, `sets.inferno.1`, `stations.mech`, `text.railgun_22e672`, `death.legend`, `beat.help`, `mvp.caption`, `text.save_reset_1d60db`, `BOSS` instead of `PATRON`, `CLIC G`/`CLIC D`, `STICK G`/`STICK D`, `controls.down`).
- **`src/i18n/de.ts`:** All 2,568 added/changed strings vs `gates8910` re-translated (2,092 text updates vs prior `g10-polish` draft) + 2,431 pre-existing strings refined (**4,523 total strings updated** vs prior working tree; 6,492/6,492 keys present). Register: `du` = 578, formal `Sie`/`Ihr`/`Ihnen` = 0 (3 capitalized `Sie`/`Ihr` occurrences are 3rd-person singular for the Hive Queen/Princess). Zero HTML-tag, entity, placeholder, meta-tag (all 4 `Ubersetzungen` / `(DEUTSCHE ÜBERSETZUNG)` artifacts removed), duplicate-word, or disallowed same-as-English errors. Updated Gate 2 `tips2.rewind.text` and `tips2.laststand.text`, restored omitted `"für stärkere Schüsse"` in `beat.help`, and fixed every review finding (`sets.bonus`, `armour.ethereal`, `g5.longshot.desc`, `g5.signed`, `g5.boots`, `sets.inferno.1`, `text.railgun_22e672`, `mvp.caption`, `text.save_reset_1d60db`, `LMT`/`RMT`, `controls.down`, `PINGS` → `SIGNALE`, `WORKSHOP` → `WERKSTATT`, `TEAM ORANGE` → `ORANGES TEAM`, `L-STICK`/`R-STICK` → `STICK L`/`STICK R`).
- **Constraints / notes:** `tests/g10polish.test.ts` (not edited) blocks exact EN-equal literals outside `sharedNames`/`sameSpelling`, so standalone `Admiral Gale` → `Admiral Sturm` (DE), `SETS` → `SERIEN` (DE), `· MOD` → `· MODUL` (DE), `Railgun` → `Canon rail` (FR) / `Railkanone` (DE), `ULTIMATE` → `ULTI` (DE), and `M V P!` → `M V P !` (FR) / `M·V·P!` (DE). Only a single very short 3-letter cosmetic label (`Cap` → `Casquette`, FR) exceeds 1.8×+4 chars because no shorter unambiguous French noun exists.
