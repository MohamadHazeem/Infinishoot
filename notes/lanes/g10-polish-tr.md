# g10-polish — Turkish (`tr`) Localisation Glossary & Notes

## Address Register & Style
- **Register:** Informal second person singular (**sen**) throughout UI, tutorials, tooltips, death advice, shop/Mod descriptions, and dialogue directed at the player (`atıl`, `seç`, `tıkla`, `hareket et`, `canın`, `silahın`, `özel yeteneğin`, `takımın`). Use plural (`siz` / `-ın`) only when a character explicitly addresses multiple listeners (e.g., Pumpking to pumpkins, a boss addressing the squad, team-wide cheer).
- **Tone:** Bright, punchy, cheerful arcade twin-stick roguelike (Mega Man Legends vibe). Short pixel-art UI labels stay crisp (≤ ~1.4× English length when English is ≤ 24 chars) and match English capitalisation using proper Turkish dotted/dotless casing (`i ↔ İ`, `ı ↔ I`).
- **Numbers & Percentages:** Put `%` before the number with no space (`%40`, `+%40`). Use `sn` or `s` matching English brevity (prefer `s` when English has `s` and space is tight). Keep `⟪slot⟫`, `{x}`, `%s`/`%d`, HTML tags (`<b>`, `<br>`, `<kbd>`, etc.), line breaks (`\n`), bullets (`·`, `•`), arrows (`→`), and valid lowercase HTML entities (`&lt;`, `&gt;`, `&amp;`, `&middot;`) strictly matching English.
- **Same-spelling test rule:** `tests/g10polish.test.ts` forbids `tr[key] === en[key]` outside its `sharedNames` and `sameSpelling.tr` allowlists (which remain untouched). Standalone keys outside those sets use natural Turkish equivalents or established casing.

## Locked Core Glossary

| English | Turkish (`tr`) | Uppercase / Short | Notes |
| --- | --- | --- | --- |
| run | koşu | KOŞU | Never `çalıştırma`, `tur`, `sefer` |
| stage | bölüm | BÖLÜM | Never `sahne`, `aşama` (use `aşama` for boss phase) |
| level | seviye | SEVİYE / SV | `LV` → `SV` |
| phase (boss) | aşama | AŞAMA | Distinguish from `stage` (`bölüm`) |
| wave / round | dalga / raunt | DALGA / RAUNT | `tur` for loop/turn/PvP round where natural |
| loop | döngü | DÖNGÜ | — |
| boss | boss | BOSS | Allowed by `sameSpelling.tr`; never `patron` |
| elite | seçkin | SEÇKİN | Plural `seçkinler`; replaces mixed `elit`/`seçkin` |
| dash | atılma (f. atıl) | ATILMA | `perfect dash` = `kusursuz atılma` |
| parry | savuşturma (f. savuştur) | SAVUŞTURMA / SAVUŞTUR | — |
| combo | kombo | KOMBO | `cash in` = `bozdur` |
| clear | tamamla / temizle | TEMİZLE | Stage/run clear = `temizle` / `tamamlama`; `per clear` = `bölüm başı` / `temizleme başı` |
| set bonus | set bonusu | SET BONUSU! | Never `bonus için tıklayın` |
| Mod (shop item) | Mod (çoğ. Modlar) | MOD / MODLAR | Content packs in `mods.*`: `MODLAR` / `mod paketi` |
| relic | yadigâr (çoğ. yadigârlar) | YADİGÂR | Never `emanet` / untranslated `relic` |
| loadout | teçhizat | TEÇHİZAT | — |
| gear (reroll currency) | dişli (çoğ. dişliler) | DİŞLİ | — |
| gold | altın | ALTIN | — |
| XP / XP gem | XP / XP taşı | XP | — |
| left click / right click | sol tık / sağ tık | SOL TIK / SAĞ TIK | — |
| primary / secondary weapon | birincil / ikincil silah | BİRİNCİL / İKİNCİL | `Alt fire` = `İkincil atış` |
| special | özel yetenek / özel | ÖZEL | Use `özel` on short labels |
| ultimate | ulti | ULTİ | — |
| deal damage | hasar ver | HASAR | Never `anlaşma` / `paylaş` / `trato` |
| life / HP | can / HP | CAN / HP | Match `CAN` for `LIFE`, `HP` where compact |
| cooldown | bekleme süresi | BEKLEME | Short: `BS` only if very cramped |
| crit / critical | kritik | KRİTİK | — |
| burning (Fire) | yanıyor / Yanma (Ateş) | YANIYOR | Element `Fire` = `Ateş` (never `yangın`) |
| shocked (Shock) | şokta / Şok (Şok) | ŞOKTA | Element `Shock` = `Şok` |
| frozen (Frost) | donmuş / Donma (Buz) | DONMUŞ | Element `Frost` = `Buz` |
| exposed | savunmasız | SAVUNMASIZ | Status applied by secondary/prisms |
| plated / ethereal / swarm / shielded | plakalı / ruhani / sürü / kalkanlı | PLAKALI / RUHANİ / SÜRÜ / KALKANLI | Never `Ethereum` |
| railgun | Raylı Top | RAYLI TOP | Matches `Rail Driver` = `Raylı Top` |
| mech | meka | MEKA | `Board mech` = `Mekaya bin`; never `Meclis` |
| rewind | geri sarma (f. geri sar) | GERİ SAR | Gate 2 rule: once per **run** (`koşuda bir kez`) |
| last stand | son direniş | SON DİRENİŞ | Gate 2 rule: Easy or Assist only (`Kolay veya Yardım`) |
| ascension | Yükseliş | YÜKSELİŞ | Never `Yükselen` |
| hardcore | Tek Can | TEK CAN | Matches existing `mx.hardRule` |
| heat (Pact Heat) | ısı | ISI | Matches `g5.heat` compactness |
| host | kurucu | KURUCU | Avoid literal `ev sahibi` in UI |
| reroll / banish / skip | yenile / yasakla / geç | YENİLE / YASAKLA / GEÇ | Level-up & shop card actions |
| revive | dirilt / canlandır | DİRİLT | — |

## Proper Names
- **Game & core equipment kept as established:** `InfiniShoot`, `Buster`, `Mega Buster`, `Overdrive`, `Mod`, `Katana`, `Tinker`, `Maestro`, `Omega`, `Rex`, `Rex Jr.`, `Jack Jr.`, `DJ VOLT`, `Bopper`, `Zippy`, `Bit`.
- **Heroes (consistent catalog names):** `Rookie` → `Çaylak`, `Bulwark` → `Siper`, `Dash` → `Atılma`, `Ace` → `As`, `Duelist` → `Düellocu`, `Furnace` → `Ocak`, `Twin` → `İkiz`, `Ronin` → `Ronin` (`RONİN` standalone), `Tinker` → `Tinker`, `Medic` → `Sıhhiye`, `Brawler` → `Kavgacı`.
- **Bosses:** `The Architect` → `Mimar`, `King Bopper` → `Kral Bopper`, `Rampage Rex` → `Öfkeli Rex`, `Hive Queen` → `Kovan Kraliçesi`, `Omega Overlord` → `Omega Hükümdar`, `Titan Goliath` → `Titan Goliath` (`TİTAN GOLİATH` standalone), `Glitch DJ` → `Glitch DJ` (`GLİTCH DJ` standalone), `Boxer Jack` → `Boksör Jack`, `Admiral Gale` → `Amiral Gale`, `Cake Tyrant` → `Pasta Tiranı`, `Kraken King` → `Kraken Kralı`, `Golden King` → `Altın Kral`, `Shadow Hero` → `Gölge Kahraman`, `PUMPKING` → `PUMPKİNG`, `The Hydra Engine` → `Hydra Motoru`.
- **Weapons (fixing broken names while keeping clean existing ones):** `Crosswind Blades` → `Çapraz Rüzgâr Bıçakları`, `Glass Gale` → `Cam Fırtınası`, `Hornet Grid` → `Eşekarısı Ağı`, `Storm Drones` → `Fırtına Dronları`, `Napalm Rockets` → `Napalm Roketleri`, `Ice Saws` → `Buz Testereleri`, `Supernova Field` → `Süpernova Alanı`, `Tesla Traps` → `Tesla Tuzakları`, `Prism Satellites` → `Prizma Uyduları`, `Dragon Cannon` → `Ejderha Topu`, `Comet Swarm` → `Kuyrukluyıldız Sürüsü`, `Meteor Barrage` → `Meteor Yaylımı`, `Volt Ricochet` → `Volt Sekmesi`, `Iaido Dash` → `Iaido Atılması`, `Turret Beacon` → `Taret İşaretçisi`, `Mending Beam` → `Onarım Işını`, `Revive Drone` → `Diriltme Dronu`, `Iron Fists` → `Demir Yumruklar`, `Grapple` → `Kanca`, `Rail Driver` → `Raylı Top`, `Beam Whip` → `Işık Kırbacı`, `Pocket Sentry` → `Cep Nöbetçisi`, `Tesla Coils` → `Tesla Bobinleri`, `Swarm Missiles` → `Füze Sürüsü`, `Prism Shards` → `Prizma Parçaları`.
- **Specials:** `Bomb` → `Bomba`, `Thunderstorm` → `Fırtına`, `Blizzard` → `Tipi`, `Meteor Shower` → `Meteor Yağmuru`, `Black Hole` → `Kara Delik`.
