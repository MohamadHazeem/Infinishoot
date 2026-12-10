# InfiniShoot Localization Notes — Spanish (`es`) & Brazilian Portuguese (`pt-BR`)

## Register & Tone
- Tone: cheerful, punchy action-roguelike (Mega Man Legends vibe), pixel-art UI with compact uppercase labels.
- **Spanish (`es`)**: informal neutral second person **`tú`** (*tu/tus*; imperatives like *muévete, pulsa, elige, mantén, suelta, usa, sal, dispara, desvía, impúlsate, guarda, derrota*). No `usted`, no Castilian `vosotros` (*vuestro, os, haced, -áis/-éis*). Genuine plural addressees (e.g., *my pumpkins*, squad banter) use neutral plural `ustedes` (*¡Háganlos pedazos!*). Always use paired `¿…?` and `¡…!`.
- **Brazilian Portuguese (`pt-BR`)**: **Brazilian Portuguese only**, informal second person **`você`** (*seu/sua/seus/suas*; imperatives like *mova-se, aperte/pressione, escolha, segure, solte, use, saia, atire/dispare, apare, esquive, salve, derrote*; progressive gerund *jogando, carregando*, never *a jogar*). No `tu/teu/tua/ti/contigo/vosso`, no European Portuguese vocabulary (*comboio, caminho-de-ferro, fato, ecrã, rato, ficheiro, utilizador, equipa, controlo, cópia de segurança, em linha*), avoid stiff enclisis (*alcançam-no* → *o atingem*).

## Locked Glossary

| English | Spanish (`es`) | Brazilian Portuguese (`pt-BR`) | Notes |
| --- | --- | --- | --- |
| run | partida | partida | Reserve *carrera* / *corrida* strictly for *race*. |
| stage | fase | fase | Never *etapa* / *estágio*. |
| boss | jefe (`JEFE`) | chefe (`CHEFE`) | Mini-boss: `minijefe` / `minichefe`. |
| elite | élite (`ÉLITE`) | elite (`ELITE`) | |
| dash | impulso (`IMPULSO`); v. *impulsarte* | esquiva (`ESQUIVA`); v. *esquivar* | Matches existing file header glossaries; `perfect dash` = *impulso perfecto* / *esquiva perfeita*. |
| parry | desvío (`DESVÍO`); v. *desviar* | aparo (`APARO`); v./btn *aparar* (`APARAR`) | Matches existing file header glossaries. |
| combo | combo (`COMBO`) | combo (`COMBO`) | `cash in` = *canjear combo* / *resgatar combo*. Never *combinação*. |
| clear | completar / superar; banner `¡COMPLETADA!`; editor `LIMPIAR` | concluir / vencer; banner `CONCLUÍDA!`; editor `LIMPAR` | Noun: *al completar* / *por conclusão*. Never *claro*. |
| set bonus | bono de conjunto (`¡BONO DE CONJUNTO!`) | bônus de conjunto (`BÔNUS DE CONJUNTO!`) | Tight label: `BONO CONJ.` / `BÔNUS CONJ.`. |
| Mod | Mod / Mods | Mod / Mods | Capitalized for shop damage Mods; lowercase *mod* / *paquete* (*pacote*) for player-made content packs. |
| relic | reliquia (`RELIQUIA`) | relíquia (`RELÍQUIA`) | |
| loadout | equipamiento (short: `EQUIPO`) | equipamento (short: `EQUIP.`) | |
| left / right click | clic izquierdo / clic derecho (`CLIC IZQ.` / `CLIC DER.`) | clique esquerdo / clique direito (`CLIQUE ESQ.` / `CLIQUE DIR.`) | Never *rato*. |
| special | especial (`ESPECIAL`) | especial (`ESPECIAL`) | |
| ultimate | definitiva (`DEFINITIVA`) | suprema (`SUPREMA`) | Matches existing file header glossaries. |
| deal damage | infligir daño (*inflige / infligen*) | causar dano (*causa / causam*) | Singular *dano* in `pt-BR`. Never *trato* / *negócio*. |
| burning | ardiendo (`ARDIENDO`); noun *quemadura* | em chamas (`EM CHAMAS`); noun *queimadura* | |
| shocked | electrizado (`ELECTRIZADO`) | eletrizado (`ELETRIZADO`) | |
| frozen | congelado (`CONGELADO`) | congelado (`CONGELADO`) | |
| railgun | cañón de riel (`Cañón de riel`) | canhão elétrico (`Canhão elétrico`) | Localized (literal `Railgun` fails `sameSpelling` check). |
| mech | meca (`MECA`); Mech Suit: *Traje meca* | meca (`MECA`); Mech Suit: *Traje meca* | `Board mech` = *Subir al meca* / *Entrar no meca*. |
| rewind | rebobinar (`REBOBINAR`); noun *rebobinado* | rebobinar (`REBOBINAR`) | `TIME REWIND` = *REBOBINADO* / *REBOBINAR TEMPO*. |
| last stand | último aliento (`ÚLTIMO ALIENTO`) | último suspiro (`ÚLTIMO SUSPIRO`) | 14 chars (1.4×). Never *último stand* / *último estande*. |
| ascension | ascensión (`ASCENSIÓN`) | ascensão (`ASCENSÃO`) | |
| gear (currency) | engranaje | engrenagem | |
| reroll / banish | relanzar / desterrar | trocar / banir | |
| cooldown | recarga | recarga | |
| ethereal / plated / swarm / shielded | etéreo / blindado / enjambre / escudado | etéreo / blindado / enxame / com escudo | Never *Eterias* / *Eterno*. |
| heat (modifier) | calor (`CALOR`) | calor (`CALOR`) | |
| raid | incursión (`INCURSIÓN`) | raide (`RAIDE`) | |
| kill (noun) / pet | baja (`bajas`) / mascota | abate (`abates`) / mascote | Never *muertes* / *mortes* for enemy kills; never *animal de estimação*. |
| save (data vs. ally) | guardar (data) / rescate, salvar (ally) | salvar (data) / resgate, salvar (ally) | |
| online | en línea | online | Never *em linha*. |

## Proper Names
- Kept in English: `InfiniShoot`, `Buster`, `Mega Buster`, `Overdrive`, `Maestro`, `Bopper` (in `King Bopper`), `Rex` (in `Rex Furioso`), `Omega`/`Ômega`, `Gale`, `Katana`, `DJ`, `XP`, `HP`, `DPS`, `PvP`, `HUD`, `MVP` (`mvp.caption`: `¡M V P!` in `es`, `CRAQUE!` in `pt-BR`, because verbatim `"M V P!"` is rejected by `g10polish.test.ts`).
- Consistencies matching catalog (fixing garbled MT entries):
  - Heroes: `Rookie` → Novato / Novato; `Bulwark` → Baluarte / Baluarte; `Dash` → Impulso / Esquiva; `Ace` → As / Ás; `Duelist` → Duelista / Duelista; `Furnace` → Horno / Fornalha; `Twin` → Gemelo / Gêmeo; `Ronin` → Ronin / Rônin; `Tinker` → Artífice / Artífice; `Medic` → Médico / Médico; `Brawler` → Peleador / Brigão.
  - Bosses: `The Architect` → El Arquitecto / O Arquiteto; `PUMPKING` → REY CALABAZA / REI ABÓBORA; `King Bopper` → Rey Bopper / Rei Bopper; `Rampage Rex` → Rex Furioso / Rex Furioso; `Hive Queen` → Reina Colmena / Rainha da Colmeia; `Omega Overlord` → Soberano Omega / Soberano Ômega; `Titan Goliath` → Titán Goliat / Titã Golias; `Glitch DJ` → DJ Glitch / DJ Glitch; `Boxer Jack` → Jack Boxeador / Jack Boxeador; `Admiral Gale` → Almirante Gale / Almirante Gale; `Cake Tyrant` → Tirano Pastel / Tirano do Bolo; `Kraken King` → Rey Kraken / Rei Kraken; `Golden King` → Rey Dorado / Rei Dourado; `Shadow Hero` → Héroe Sombra / Herói da Sombra; `The Hydra Engine` → El Motor Hidra / O Motor Hidra.
  - Colorblind terms (`es`): accented `deuteranopía`, `protanopía`, `tritanopía` (`pt-BR`: unaccented `deuteranopia`, `protanopia`, `tritanopia`).

## Pass Summary
- `src/i18n/es.ts`: 3,182 keys updated in this pass (3,729 added/changed vs `gates8910`, covering all 2,523 lane-added/changed keys plus pre-existing register, entity, high-visibility UI/help/tips, glossary, and short-label fixes).
- `src/i18n/pt-BR.ts`: 3,120 keys updated in this pass (3,685 added/changed vs `gates8910`, covering all 2,366 lane-added/changed keys plus pre-existing European Portuguese/`tu`/`-te`, repeated-word, high-visibility UI/help/tips, glossary, and short-label fixes).
- Gate 2 tips fixed in both catalogs: `tips2.rewind.text` (once per run; refreshed each stage on Easy/Assist; team vote online) and `tips2.laststand.text` (Easy or Assist only; x50 combo; 30 kills in 5 s).
- HTML entities fixed to exact English parity across all 6,492 keys (removed all `&AMP;`, `&LT;`, `&GT;`, `&QUOT;` injections in `es.ts`; restored `&amp;` in credits).
- Note on `mvp.caption`: literal `"M V P!"` fails `g10polish.test.ts`'s unchanged-English allowlist, so `es.ts` uses `"¡M V P!"` and `pt-BR.ts` uses `"CRAQUE!"`.
- Note on `sets.bonus`: uses compact `"¡BONO CONJ.!"` (`es`) and `"BÔNUS CONJ.!"` (`pt-BR`) (12 chars, 1.2× `SET BONUS!`) inside the narrow inline `.set-chip` badge (`src/ui/setsUi.ts:39`).
- Note on untouched pre-existing entries: ~2,560 unchanged strings in `es.ts` and ~2,650 in `pt-BR.ts` outside the diff, high-visibility namespaces, and automated defect regexes were left alone except for explicit deep-scan fixes (stray English nouns, EU-PT forms, `escenario`/`palco`, `patrones`/`patrão`, `piscina`, `portaaviones`/`porta-aviões`).
