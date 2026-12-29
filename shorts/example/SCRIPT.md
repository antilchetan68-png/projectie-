# How a Pile of Snow Becomes an Igloo (the example short)

The voice in `voice/voice.mp3` is a computer stand-in so the example renders with sound. Record your own for your shorts.

## The script (269 words, 17 lines; the file to read from is `voice/READ_THIS.txt`)

1. If you pile up snow to get out of the wind, you have a shelter.
2. But loose snow crumbles the moment you lean on it.
3. So you cut bricks out of snow that the wind has packed hard.
4. But a straight wall can never close over your head.
5. So you lay the bricks in a rising spiral, each one leaning in a little more, until a last brick locks the top. This is a dome.
6. But the wind blows straight in through the door.
7. So you dig the entrance as a tunnel, lower than the floor you sleep on. Cold air is heavy and settles there. This is a cold trap.
8. But the floor is still as cold as the snow around it.
9. So you build a raised bench, up where the warm air gathers. This is a sleeping platform.
10. But your own breath slowly uses up the air.
11. So you poke a small hole near the top. This is a vent.
12. But inside it is dark all day.
13. So you set a slab of clear ice into the wall. This is a window.
14. Now you light a lamp. The inner wall melts a little and freezes again into a hard shell of ice, and it can be forty degrees warmer inside than out.
15. And the dome is not a half ball by mistake. Its sides rise steeper, like a hanging chain turned upside down, so the bricks only press on each other and nothing buckles.
16. Add a caribou fur, a kettle, and a sled dog that insists on sleeping in the tunnel.
17. Congratulations. You have built an igloo.

## Facts and where they come from (checked 2026-11-22)

Main source: Wikipedia, "Igloo" (en.wikipedia.org/wiki/Igloo), read through a fetch that returned the article text.

| Line | Claim | Source | Note |
|---|---|---|---|
| 3 | Bricks cut from wind-packed snow | Wikipedia: "The best snow to use for this purpose is snow which has been blown by wind"; cut "with saws and machete-like blades" | |
| 5 | Laid in a spiral, leaning in, closed at the top | Wikipedia text: blocks "leaning on each other... without an additional supporting structure". The spiral is only in a diagram on the page (file "Igloo_spirale.svg"), not in the text | **Flag:** "spiral" rests on the diagram; "a last brick locks the top" is not stated on the page |
| 7 | Entrance tunnel; cold air settles in it; cold trap | Wikipedia: "a short tunnel is constructed at the entrance, to reduce wind and heat loss"; "With warmer air rising and cooler air settling, the entrance area acts as a cold trap" | "lower than the floor you sleep on" follows from the raised platform; the page does not say the tunnel is below floor level |
| 9 | Raised sleeping platform, where the heat stays | Wikipedia: "The sleeping platform is a raised area"; "the sleeping area will hold whatever heat is generated" | |
| 10, 11 | A small vent hole near the top | Not on the Wikipedia page. A web search turned up a Japanese airflow study of an igloo with a small roof hole and a cultural-history page saying a hole in the roof lets smoke out | **Flag:** secondary sources, read as search summaries only |
| 13 | A window of clear ice | Wikipedia: "a single block of clear freshwater ice is inserted to allow light into the igloo" | |
| 14 | The lamp melts the inside, which refreezes into ice that strengthens it | Wikipedia: "This melting and refreezing builds up a layer of ice that contributes to the strength of the igloo" (lamp: the qulliq) | |
| 14 | Forty degrees warmer inside | Wikipedia: outside "as low as −45 °C", inside "−7 to 16 °C... when warmed by body heat alone" | the difference is 38 to 61 °C; "forty" is the low end. On screen: "+40°C" |
| 15 | Not a half ball; a hanging-chain curve; only compression | Wikipedia: "not spherical but are built in a catenary"; "the pressures are nearer to being exclusively compressive"; "less likely to cause it to buckle" | |
| 16 | Caribou fur | Wikipedia: "beds made of loose snow, skins, and caribou furs" | kettle and sled dog are decoration and the format's closing joke |

## Shot list
See `src/example/story.ts` (object `C`: the word cues) and `src/example/World.ts`.
