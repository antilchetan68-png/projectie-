import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// Windows: draw with the graphics card. Without this line the 3D frames are drawn in software, several times slower.
if (process.platform === "win32") Config.setChromiumOpenGlRenderer("angle");
