// Entry: every short is one composition, 1080x1920. scripts/new_short.mjs adds a line at each marker.
import React from "react";
import { Composition, registerRoot } from "remotion";
import { ActorTest } from "./ActorTest";
import { Short as ExampleCutaway, FRAMES as EXAMPLE_FRAMES, FPS as EXAMPLE_FPS } from "./example/Short";
import { Short as WaterCutaway, FRAMES as WATER_FRAMES, FPS as WATER_FPS } from "./water/Short";
import { Short as OceanfallCutaway, FRAMES as OCEANFALL_FRAMES, FPS as OCEANFALL_FPS } from "./oceanfall/Short";
import { Short as HeartCutaway, FRAMES as HEART_FRAMES, FPS as HEART_FPS } from "./heart/Short";
// NEW IMPORTS

const Root: React.FC = () => (
  <>
    <Composition id="ExampleCutaway" component={ExampleCutaway} durationInFrames={EXAMPLE_FRAMES} fps={EXAMPLE_FPS} width={1080} height={1920} />
    <Composition id="WaterCutaway" component={WaterCutaway} durationInFrames={WATER_FRAMES} fps={WATER_FPS} width={1080} height={1920} />
    <Composition id="OceanfallCutaway" component={OceanfallCutaway} durationInFrames={OCEANFALL_FRAMES} fps={OCEANFALL_FPS} width={1080} height={1920} />
    <Composition id="HeartCutaway" component={HeartCutaway} durationInFrames={HEART_FRAMES} fps={HEART_FPS} width={1080} height={1920} />
    {/* NEW COMPOSITIONS */}
    <Composition id="ActorTest" component={ActorTest} durationInFrames={90} fps={30} width={1920} height={1080} />
  </>
);
registerRoot(Root);
