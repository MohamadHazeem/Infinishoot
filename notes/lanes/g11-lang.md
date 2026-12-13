# g11-lang · Spanish and Brazilian Portuguese

## Scope and results

I reviewed both full catalogs in batches, side by side with the resolved English catalog from `src/i18n/en.ts`, including its imported lane catalogs. Counts are distinct keys. I compared the decoded values with HEAD, so a string edited more than once counts once. Unchanged proper names are included in the review.

| Language | Checked | Changed | Follow-up findings before correction | Estimated residual rate |
| --- | ---: | ---: | ---: | ---: |
| Spanish | 6,492 | 1,979 | 7 of 200 | ~3.5% |
| Brazilian Portuguese | 6,492 | 1,824 | 6 of 200 | ~3.0% |

The changes address missing actions, who benefits from a hit or kill, attack timing, cooldowns, reward conditions and co-op limits. I also revised dialogue, controls, accessibility settings, menu paths, progression, the arena and boss editors, campaign options and seasonal content. I checked ambiguous instructions against their uses in the game. For example, the voice mix is quiet beyond 25 m and reaches silence at 40 m. The tournament bracket uses BYE for an automatic pass. The co-op objective triggers when the carrier approaches the boss.

## Language and UI decisions

- I used informal **tú** and Brazilian **você** with the g10 glossary. The current instruction to retain English hero, boss, enemy and pet names supersedes the older localized examples. I kept translated gameplay actions, equipment and bonuses distinct from character names where the catalog has separate keys.
- I used *impulso / esquiva*, *desvío / aparo*, *relanzar / trocar*, *engranaje / engrenagem*, *baja / abate* and *último aliento / último suspiro*. Modes and navigation use the corresponding menu text, including *Reto de jefes / Série de chefes* and *Práctica / Treino*. Both use *ciclo* for a gameplay loop.
- I used decimal commas in authored gameplay stats, kept technical identifiers, the original save filename and license numbers intact, and matched English's use of words or digits for gameplay numbers. I preserved placeholder names and multiplicity, including fragments that are assembled at runtime. For example, `hunt.adapts` receives a complete localized damage label, so the surrounding string no longer repeats the word for damage.
- I shortened labels where practical. The length check used 2,170 English strings beginning with an uppercase letter, entirely uppercase and at most 32 characters. This includes announcements and excludes many tooltip sentences. Of those, 294 Spanish and 271 Brazilian Portuguese strings exceed 1.4× the English character count. Only 136 and 116 respectively also exceed 10 characters. Short English terms, grammatical articles, named abilities and urgent instructions account for some exceptions. I retained clear wording such as *¡LLEVA LA BOMBA AL JEFE!* where shortening could change the required action.

## How I estimated remaining errors

After the main pass I reread 200 distinct English keys and both translations, sampled uniformly across the full catalog without replacement. To reproduce, start with the key order of `es.ts`, shuffle indices from the end with Fisher–Yates, then take the first 200. Starting at 11011, advance the unsigned 32-bit state with `s = (1664525 * s + 1013904223) mod 2^32` before each swap and use `floor(s * (i + 1) / 2^32)` for the other index.

I counted a string once per language if it needed a correction for meaning, grammar, register, terminology or clarity in context. A length flag alone did not count as a defect. I corrected all findings from this check.

- Spanish findings included inconsistent armour naming and elite agreement, a snowball label, record eligibility, a shrine reward, automatic dash instructions and the composed resistance message. Keys were `secrets.reward`, `text.one_elite_with_a_modifier_and_escorts_002292`, `text.snowball_c0429b`, `mx.practice`, `g7.prize.shrine`, `casual.dashDesc`, `hunt.adapts`.
- Brazilian Portuguese findings included the music description, movement through volleys, record eligibility, a spike trap, the shrine reward and the resistance message. Keys were `story.boss.glitch`, `tips2.cx.t_shadow_hero`, `mx.practice`, `g7.machine.spikes`, `g7.prize.shrine`, `hunt.adapts`.

I use those pre-correction rates as working estimates for the remaining catalog. Approximate 95% Wilson intervals are 1.7–7.0% for Spanish and 1.4–6.4% for Brazilian Portuguese. These describe sampling uncertainty only. The same reviewer did both passes and may have missed repeated issues. This sample covers all keys, so the percentages are not directly comparable with the earlier changed-strings-only sample. There was no independent post-fix audit.

## Ten priority Spanish corrections

| Key | Before | After |
| --- | --- | --- |
| `biome3.tip.cake` | Pasea por las olas de hielo. Bolas de fuego de vela laterales; cada capa rota acelera el siguiente ataque. | Atraviesa las olas de glaseado con un impulso. Esquiva de lado las bolas de fuego de las velas. Cada capa que rompas acelera el siguiente ataque. |
| `followups.content.60` | Cada 12 mata: cura 8 debajo de la mitad de la vida, de lo contrario gana 2 oro. 6 s enfriamiento. | Cada 12 bajas, recuperas 8 de vida si te queda menos de la mitad. Si no, ganas 2 de oro. Recarga de 6 s. |
| `followups.content.117` | El técnico de relé aprendió a viajar por señal. Su rifle es considerablemente menos sutil. Un anillo cian marca su siguiente percha. Se parpadea, luego apunta una línea roja fresca. | Un técnico de relés que aprendió a viajar por las señales. Su rifle es bastante menos sutil. Un anillo cian marca su próxima posición. Se teletransporta y vuelve a apuntar con una línea roja. Muévete de lado en cuanto aparezca. |
| `story.sound` | La narración comienza después de un clic o la prensa clave. | Haz clic o pulsa una tecla para iniciar la narración. Los subtítulos siempre están visibles. |
| `text.saved_keep_infinishoot_save_json_somewhere_safe_82716c` | Mantener InfiniShoot-salvar.json en algún lugar seguro. | ¡Datos guardados! Guarda InfiniShoot-save.json en un lugar seguro. |
| `text.three_quick_fans_in_a_row_dash_through_after_the_d70eb7` | Tres ventiladores rápidos seguidos. | Tres ráfagas rápidas en abanico. Atraviesa los disparos con un impulso tras la tercera. |
| `text.hits_have_a_3_chance_to_freeze_enemies_for_1s_ki_e52dc8` | Los éxitos tienen un +3% de oportunidad para liberar enemigos durante 1s (matarlos congelados a Shatter) | +3% de prob. de congelar enemigos 1 s al golpear. Elimínalos congelados para causar Ruptura |
| `text.burn_ticks_damage_shock_makes_enemies_take_20_fr_22dfd5` | Quemar garrapatas daño, Shock hace que los enemigos tomen +20%, Freeze los detiene. Ponga dos en el mismo enemigo para un combo. | La quemadura inflige daño continuo, la descarga aumenta un 20% el daño recibido y la congelación inmoviliza. Aplica dos efectos al mismo enemigo para hacer un combo. |
| `coopplay.bomb_planted` | ¡BOMBA PLANTADA! | ¡BOMBA COLOCADA! ¡ALÉJATE! |
| `text.you_killed_pacifist_reward_forfeit_3c7955` | MATASTE: RECOMPENSA PACIFISTA | LOGRASTE UNA BAJA · PIERDES EL PREMIO PACIFISTA |

## Ten priority Brazilian Portuguese corrections

| Key | Before | After |
| --- | --- | --- |
| `trials.rhino.desc` | Faça 10 esquivas perfeitas contra investidas de Rhino. Esquive bem antes de um Rhino em investida atingir você. | Faça 10 esquivas perfeitas contra investidas de Rhino. Esquive no instante antes de o Rhino atingir você. |
| `pets2.catdrone.desc` | Um caçador de tesouros presunçoso. | Um caça-tesouros metido. Rouba ouro e dá sorte para você acertar golpes críticos. |
| `biome3.tip.cake` | Passe pelas ondas de cobertura. Bolas de fogo de vela laterais; cada camada quebrada acelera o próximo ataque. | Use a esquiva para atravessar as ondas de glacê. Desvie para o lado das bolas de fogo das velas. Cada camada quebrada acelera o próximo ataque. |
| `text.saved_keep_infinishoot_save_json_somewhere_safe_82716c` | Guarde InfiniShoot-salve.Json em um lugar seguro. | Dados salvos! Guarde InfiniShoot-save.json em um lugar seguro. |
| `text.three_quick_fans_in_a_row_dash_through_after_the_d70eb7` | Três fãs rápidos seguidos. | Três rajadas rápidas em leque. Use a esquiva para atravessar os tiros após a terceira. |
| `trading.legend_needs` | ⟪note⟫ LEGEND precisa de mais de 2 jogadores. | ⟪note⟫ LENDA exige 2 ou mais jogadores. |
| `text.enemies_you_kill_have_a_20_chance_to_explode_and_8a384c` | Inimigos que matam têm 20% de hipóteses de explodir, e a explosão pode acorrentar. | Inimigos que você abate têm 20% de chance de explodir. A explosão pode gerar uma reação em cadeia. |
| `text.press_to_dash_you_can_t_be_hit_mid_dash_dash_thr_ff9c38` | Pressione ⟪0⟫ para esquivar: você não pode ser atingido durante a esquiva. Esquive ATRAVÉS de um tiro rosa bem antes de ele acertar você. | Pressione ⟪0⟫ para esquivar. Durante a esquiva, você fica invulnerável. Use a esquiva para ATRAVESSAR um tiro rosa no instante antes do impacto. |
| `text.the_ring_of_fire_closes_in_stay_inside_0582bd` | O ANEL DE FOGO SE FECHA: FIQUE DENTRO DE CASA! | O ANEL DE FOGO ESTÁ FECHANDO! FIQUE DENTRO DELE! |
| `arabic2.4b385e2c96` | LIGADO: ouça todos os colegas de equipe no volume máximo. DESLIGADO: as vozes diminuem com a distância (silenciosas acima de 25 m) e se deslocam para a direção de quem fala. | LIGADO: você ouve todo o time no volume máximo. DESLIGADO: as vozes vêm da direção de quem fala e diminuem com a distância (bem baixas além de 25 m). |

## Verification and remaining risks

- `npm run typecheck` passed. `TEST_JOBS=1 npm test -- i18n langs g10polish` passed all three files. The first run caught unchanged English labels and differences between numerals and spelled-out quantities. I corrected both and reran the checks. The catalog comparison found zero differences in normalized numeric tokens, placeholders, line breaks, HTML tags, entities or checked UI symbols. `git diff --check` passed for the catalogs.
- I used one test worker and ran typechecking and tests sequentially. Per the shared-Mac restrictions, I did not run browsers, screenshots, smoke or the full test suite. Rendered widths and runtime combinations of translated fragments still need in-game review. The character counts above do not measure pixel width.
- The mixed-case English literal `Dash` is used for both the hero and some control text. I preserved the hero name. The uppercase action keys remain localized. A mixed-case action may display in English until those uses have separate keys.
- I preserved the English limits even where they differ. For example, `tips2.cx.coop` and the older room instructions say 4 heroes or players, while `eightp.coop_cap` says 8. `meta2.ach.m2_heroes7.desc` still refers to 7 heroes. Resolving these in the source is outside this lane.
- Files touched were `src/i18n/es.ts`, `src/i18n/pt-BR.ts` and `notes/lanes/g11-lang.md`. All edits are uncommitted.
