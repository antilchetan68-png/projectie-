// One entry point for everything, the same on Windows, macOS and Linux. Run it from the project folder:
//
//   node run.mjs check                      list what is installed and what is missing (changes nothing)
//   node run.mjs setup                      install the project's packages (Node packages, .venv) and the render browser
//   node run.mjs setup --steps              only the project's own step (the render browser): no npm, no pip
//   node run.mjs speed [--software]         which graphics device draws the frames, and how long a video takes here
//                                           (--software: measure without the graphics card)
//   node run.mjs example                    make the example video (the igloo) from start to finish
//   node run.mjs example --test             fault finder: the example's first 3 seconds, half size, no sound
//   node run.mjs new <slug>                 start a new short from the example (letters and digits, e.g. lighthouse)
//   node run.mjs standin <slug>             computer stand-in voice + word times, for drafts and tests
//   node run.mjs voice <slug> [file] [--raw]
//                                           time a real voice. With no file: the one in shorts/<slug>/voice/
//                                           (voice.mp3 = a clean read or a text-to-speech file, voice_raw.mp3 = a read
//                                           with retakes, which is cleaned first). A file you name is copied there.
//   node run.mjs stills <slug> <frames | --every 1.5> [--scale 0.4] [--name a]
//                                           check stills (frame numbers 30,120,210 or one every so many seconds),
//                                           tiled on sheets: out/<slug>/<name>_sheet1.jpg ...
//   node run.mjs actors                     one sheet of the animation clips listed in src/ActorTest.tsx
//   node run.mjs selfcheck <slug>           pose the world at every quarter second and print what is wrong
//   node run.mjs sound <slug>               sound events and the mix, with the mix's numbers
//   node run.mjs make <slug>                the whole chain to out/<slug>/<slug>.mp4 (log: out/<slug>/make.log)
//   node run.mjs status <slug>              the last lines of that log and STATE: RUNNING, FINISHED or FAILED
//   node run.mjs frames <slug> <seconds>    full-size frames of the finished video, e.g. frames igloo 20,47,67
//   node run.mjs sheet <out.jpg> <columns> <cell width> <pictures...>     tile any pictures into one sheet
//   node run.mjs typecheck                  check every source file for mistakes, in seconds
//   node run.mjs py <script.py> [args]      run a tool in scripts/ or audio/ with the project's own Python
//   node _update/run.mjs update             bring an older project up to this version (see INSTALL.md)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {create} from './aiquest/run-lib.mjs';

const cwd0 = process.cwd();
const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const k = create(root, {pyMin: 10, pyMax: 12});

const EXAMPLE = 'example';
const SLUG_HINT = 'lower-case letters and digits, starting with a letter';
const STANDIN_SPEED = '1.3'; // the format speaks fast (about 240 words a minute); the example's voice was made at 1.3
const AUDIO = ['.mp3', '.wav', '.m4a', '.flac', '.ogg', '.opus', '.aac', '.aif', '.aiff', '.wma', '.mp4', '.mov', '.webm', '.mka'];
const compOf = (slug) => slug[0].toUpperCase() + slug.slice(1) + 'Cutaway';
const rel = (p) => path.relative(root, p).split(path.sep).join('/');
const readJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return null;
  }
};
const sha = (data) => crypto.createHash('sha1').update(data).digest('hex').slice(0, 16);

const dirs = (slug) => {
  const voice = path.join(root, 'shorts', slug, 'voice');
  return {
    voice,
    script: path.join(voice, 'READ_THIS.txt'),
    words: path.join(voice, 'words.json'),
    standinWav: path.join(voice, 'standin.wav'),
    standinJson: path.join(voice, 'standin.json'),
    rawDone: path.join(voice, 'voice_raw.done'),
    cleanWav: path.join(voice, 'voice.wav'),
    audio: path.join(root, 'shorts', slug, 'audio'),
    src: path.join(root, 'src', slug),
    out: path.join(root, 'out', slug),
  };
};
const needPackages = () => {
  if (!k.findPkg('remotion') || !k.findPkg('@remotion/renderer')) k.die('The packages are not installed yet. Run: node run.mjs setup');
};
const needShort = (slug) => {
  if (!fs.existsSync(path.join(root, 'src', slug, 'story.ts'))) k.die(`There is no short called "${slug}" (no src/${slug}/story.ts). Start one with: node run.mjs new ${slug}`);
};
const slugArg = (s) => k.slugOf(s, /^[a-z][a-z0-9]*$/, SLUG_HINT);

/* The project's own FFmpeg (it comes with the Python package imageio-ffmpeg). Asked once, handed on as AIQUEST_FFMPEG. */
let ffmpegPath = null;
const ffmpeg = () => {
  if (!ffmpegPath) {
    const asked = process.env.AIQUEST_FFMPEG || (k.hasVenv() && k.quiet(k.venvPy, ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {env: k.pyEnv()}));
    ffmpegPath = (asked ? asked.split(/\r?\n/).pop().trim() : '') || 'ffmpeg';
  }
  return ffmpegPath;
};
const toolEnv = () => k.pyEnv({AIQUEST_FFMPEG: ffmpeg()});

/* ---------------------------------------------------------------- check and setup */
function check() {
  const {rows} = k.baseRows();
  const packages = ['remotion', '@remotion/cli', '@remotion/bundler', '@remotion/renderer', '@remotion/three', '@react-three/fiber', 'react', 'react-dom', 'three', 'esbuild', 'typescript'];
  rows.push(['Remotion and three.js (Node packages)', packages.every((n) => k.findPkg(n)), '', 'node run.mjs setup']);
  rows.push(['Python packages with FFmpeg (.venv)', k.pyCan('numpy, PIL, scipy, soundfile, faster_whisper, av, imageio_ffmpeg, onnxruntime, espeakng_loader, phonemizer'), '', 'node run.mjs setup']);
  rows.push(['Rigged person (public/mannequin.glb)', fs.existsSync(path.join(root, 'public', 'mannequin.glb')), '', 'part of the zip: unpack it again']);
  rows.push(['Caption font (public/caption.woff2)', fs.existsSync(path.join(root, 'public', 'caption.woff2')), '', 'part of the zip: unpack it again']);
  let st = null;
  if (k.hasVenv()) {
    const text = k.quiet(k.venvPy, ['aiquest/models.py', 'status'], {env: k.pyEnv()});
    try {
      st = JSON.parse(text.slice(text.indexOf('{')));
    } catch {
      st = null;
    }
  }
  const optional = [
    ['Speech model that times a recording (484 MB)', !!st?.speech?.ready, '', 'it downloads by itself the first time a voice is timed'],
    ['Stand-in voice (338 MB)', !!st?.standin?.ready, '', 'it downloads by itself the first time node run.mjs standin runs'],
  ];
  return k.report(rows, optional, 'Make the example video: node run.mjs example');
}

function steps() {
  needPackages();
  console.log("\nRemotion's render browser (a small download, once)");
  k.must(k.remotion(['browser', 'ensure']), "downloading Remotion's render browser");
}

function setup(stepsOnly) {
  if (stepsOnly) {
    steps();
    console.log('\nSTEPS DONE');
    return;
  }
  const n = k.nodeCheck();
  if (!n.ok) k.die(`Node.js ${n.version} is too old: this needs ${n.want}. Install the LTS version from https://nodejs.org, open a new terminal, run this again.`);
  console.log('\n1/3 Node packages: Remotion and three.js (about 0.5 GB, a few minutes)');
  k.installNode();
  console.log('\n2/3 Python environment in .venv: speech-to-text, the stand-in voice, the sound tools, FFmpeg');
  k.installPython(['requirements.txt']);
  console.log('\n3/3 The project\'s own step');
  steps();
  if (check().length) k.die('Setup ended but something is still missing (see the list).');
  console.log('\nSETUP DONE');
}

/* ---------------------------------------------------------------- the voice */
/* One rule: of the voices lying in shorts/<slug>/voice/ (voice_raw.*, voice.*, standin.wav), the one that was put */
/* there last is used. voice.wav made by cleaning a raw recording is our own product and does not count as put there. */
const arrived = (f) => {
  const s = fs.statSync(f);
  return Math.max(s.mtimeMs, s.ctimeMs, s.birthtimeMs);
};
const scriptLines = (slug) => {
  const f = dirs(slug).script;
  if (!fs.existsSync(f)) return [];
  const text = fs.readFileSync(f, 'utf8');
  return (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
};
const scriptSha = (slug) => sha(scriptLines(slug).join('\n'));

function voiceState(slug) {
  const d = dirs(slug);
  const files = fs.existsSync(d.voice) ? fs.readdirSync(d.voice) : [];
  const named = (stem) => files.filter((f) => path.parse(f).name.toLowerCase() === stem && AUDIO.includes(path.extname(f).toLowerCase())).map((f) => path.join(d.voice, f));
  const done = readJson(d.rawDone);
  const isProduct = (f) => !!done && path.basename(f).toLowerCase() === 'voice.wav' && fs.statSync(f).size === done.outBytes;
  const mark = readJson(d.standinJson);
  const isStandin = (f) => path.basename(f) === 'standin.wav' || (mark?.source === 'standin' && mark.file === path.basename(f) && fs.statSync(f).size === mark.bytes);
  const all = [
    ...named('voice_raw').map((file) => ({kind: 'raw', file})),
    ...named('voice').filter((f) => !isProduct(f)).map((file) => ({kind: 'clean', file})),
    ...named('standin').filter((f) => path.basename(f) === 'standin.wav').map((file) => ({kind: 'standin', file})),
  ].map((x) => ({...x, at: arrived(x.file)})).sort((a, b) => b.at - a.at);
  return {d, all, real: all.filter((x) => x.kind !== 'standin'), done, mark, isStandin, isProduct};
}

/** Copy a file the user named into the fixed place, so it is the voice that arrived last. */
function placeVoice(slug, file, raw) {
  const d = dirs(slug);
  const src = path.resolve(cwd0, file);
  const inRoot = path.resolve(root, file);
  const from = fs.existsSync(src) ? src : fs.existsSync(inRoot) ? inRoot : null;
  if (!from) k.die(`There is no file "${file}". Give the recording's path, or put it in shorts/${slug}/voice/ as voice.mp3 (a read with retakes: voice_raw.mp3).`);
  const ext = path.extname(from).toLowerCase();
  if (!AUDIO.includes(ext)) k.die(`"${path.basename(from)}" does not look like a sound file. Use mp3, wav, m4a or flac.`);
  fs.mkdirSync(d.voice, {recursive: true});
  const dest = path.join(d.voice, (raw ? 'voice_raw' : 'voice') + ext);
  if (path.resolve(dest).toLowerCase() !== from.toLowerCase()) fs.copyFileSync(from, dest);
  const now = new Date();
  fs.utimesSync(dest, now, now);
  if (!raw && fs.existsSync(d.rawDone) && path.basename(dest).toLowerCase() === 'voice.wav') fs.rmSync(d.rawDone); // this voice.wav is the user's now
  return dest;
}

/** A raw recording with retakes -> shorts/<slug>/voice/voice.wav. Skipped when done for this file and this script. */
async function cleanRaw(slug, rawFile, io) {
  const st = voiceState(slug);
  const d = st.d;
  const id = {raw: path.basename(rawFile), rawSha: sha(fs.readFileSync(rawFile)), script: scriptSha(slug)};
  const done = st.done;
  if (done && done.raw === id.raw && done.rawSha === id.rawSha && done.script === id.script && fs.existsSync(d.cleanWav) && fs.statSync(d.cleanWav).size === done.outBytes) {
    io.say(`The raw recording ${id.raw} is already cleaned for this script: ${rel(d.cleanWav)}`);
    return d.cleanWav;
  }
  if (fs.existsSync(d.cleanWav) && !st.isProduct(d.cleanWav)) {
    const old = path.join(d.voice, 'old');
    fs.mkdirSync(old, {recursive: true});
    const keep = path.join(old, `voice-${Date.now()}.wav`);
    fs.renameSync(d.cleanWav, keep);
    io.say(`An older voice.wav was moved to ${rel(keep)}: the cleaned recording takes its place.`);
  }
  fs.rmSync(d.rawDone, {force: true});
  io.say(`Cleaning the raw recording ${id.raw}: the best take of every line, no fillers, no dead air.`);
  const edit = path.join(d.voice, 'edit.json');
  const code = await io.py(['aiquest/retakes.py', d.script, rawFile, d.cleanWav, '--edit', edit]);
  if (code === 2) {
    const lines = scriptLines(slug);
    const lost = (readJson(edit)?.phrases ?? []).filter((p) => p.take === null || p.take === undefined).map((p) => Number(String(p.id).replace(/\D/g, '')));
    const list = lost.map((n) => `  line ${n}: ${lines[n - 1] ?? ''}`).join('\n');
    io.fail(`MISSING LINES: these lines of ${rel(d.script)} were not found in the recording ${id.raw}:\n${list}\nRecord them again (the whole script, or only these lines added at the end of the same file), or change the script to what was said. Then run this again.`);
  }
  if (code !== 0) io.fail(`Cleaning the raw recording failed (exit code ${code}). The reason is in the lines above.`);
  fs.writeFileSync(d.rawDone, JSON.stringify({...id, outBytes: fs.statSync(d.cleanWav).size, made: new Date().toISOString()}, null, 1) + '\n');
  return d.cleanWav;
}

const putWords = (slug, words) => {
  const d = dirs(slug);
  const text = JSON.stringify(words, null, 0).replace(/\},\{/g, '},\n{') + '\n';
  fs.writeFileSync(d.words, text);
  if (fs.existsSync(d.src)) fs.writeFileSync(path.join(d.src, 'words.json'), text);
};

/** Word times of a clean voice file: scripts/words.py, then a copy for the film in src/<slug>/. */
async function timeVoice(slug, file, io, standin) {
  const d = dirs(slug);
  const code = await io.py(['scripts/words.py', file, d.script, d.words]);
  if (code !== 0) io.fail(`Timing the voice failed (exit code ${code}). The reason is in the lines above.`);
  const words = readJson(d.words);
  if (!Array.isArray(words) || !words.length) io.fail('No word times were written. Is the script empty?');
  if (standin) words[0].source = 'standin';
  putWords(slug, words);
  const lines = scriptLines(slug);
  const off = [];
  for (let i = 0; i < lines.length; i++) {
    const w = words.filter((x) => x.line === i);
    const guessed = w.filter((x) => x.guess).length;
    if (w.length && guessed >= Math.max(2, Math.ceil(w.length / 2))) off.push(i + 1);
  }
  const guesses = words.filter((x) => x.guess).length;
  io.say(`VOICE TIMED: ${words.length} words, ${guesses} placed by guess, last word ends at ${words[words.length - 1].e} s. Word times: ${rel(d.words)}${fs.existsSync(d.src) ? ` and src/${slug}/words.json` : ''}`);
  if (off.length) io.say(`LINES THAT DO NOT MATCH THE SCRIPT (half or more of their words were not heard): ${off.map((n) => `line ${n} "${lines[n - 1].slice(0, 50)}"`).join('; ')}. The recording differs from ${rel(d.script)} there.`);
  return {words, off};
}

function standinWords(slug, data) {
  const lines = scriptLines(slug);
  const words = [];
  for (const ln of data.lines ?? []) for (const w of ln.words ?? []) words.push({w: w.w, line: ln.i, s: w.t, e: w.end});
  const want = lines.join(' ').split(/\s+/).filter(Boolean).length;
  if (!words.length || words.length !== want) return null;
  words[0].source = 'standin';
  putWords(slug, words);
  return words;
}

/** The stand-in voice for a short: standin.wav, standin.json and the same words.json a real voice gives. */
async function makeStandin(slug, io) {
  const d = dirs(slug);
  if (!scriptLines(slug).length) io.fail(`The script is empty. Write the lines to read into ${rel(d.script)} first.`);
  const code = await io.py(['aiquest/standin.py', d.script, d.standinWav, '--json', d.standinJson, '--speed', STANDIN_SPEED, '--lead', '0']);
  if (code !== 0) io.fail(`The stand-in voice failed (exit code ${code}). The reason is in the lines above.`);
  const data = readJson(d.standinJson);
  if (!data) io.fail('The stand-in voice wrote no timing file.');
  Object.assign(data, {file: 'standin.wav', bytes: fs.statSync(d.standinWav).size, script: scriptSha(slug)});
  fs.writeFileSync(d.standinJson, JSON.stringify(data, null, 1) + '\n');
  const now = new Date();
  fs.utimesSync(d.standinWav, now, now);
  const words = standinWords(slug, data);
  if (!words) io.fail('The stand-in timing does not fit the script (the word counts differ).');
  io.say(`STAND-IN READY: ${rel(d.standinWav)}, ${data.duration} s, ${words.length} words. Word times: ${rel(d.words)}${fs.existsSync(d.src) ? ` and src/${slug}/words.json` : ''} (inside a line they are estimates, marked "source": "standin").`);
  return {file: d.standinWav, words};
}

/** `voice <slug>`: the real voice that arrived last. A raw one is cleaned, then the clean file is timed. */
async function realVoice(slug, io) {
  const st = voiceState(slug);
  const pick = st.real[0];
  if (!pick) io.fail(`There is no recording yet. Put it in shorts/${slug}/voice/ as voice.mp3 (a clean read or a text-to-speech file) or voice_raw.mp3 (a read with retakes), or name the file: node run.mjs voice ${slug} <file>. For a draft without a recording: node run.mjs standin ${slug}`);
  if (st.real.length > 1) io.say(`More than one recording is in shorts/${slug}/voice/. Using the one that was put there last: ${path.basename(pick.file)}`);
  if (!scriptLines(slug).length) io.fail(`The script is empty. Write the lines to read into ${rel(st.d.script)} first.`);
  const file = pick.kind === 'raw' ? await cleanRaw(slug, pick.file, io) : pick.file;
  const standin = st.isStandin(file);
  const timed = await timeVoice(slug, file, io, standin);
  // the real voice replaces a stand-in made earlier with `standin`
  if (!standin && st.mark?.file === 'standin.wav') {
    fs.rmSync(st.d.standinWav, {force: true});
    fs.rmSync(st.d.standinJson, {force: true});
  }
  return {file, standin, ...timed};
}

/** What `make` uses: the voice that arrived last, real or stand-in. */
async function anyVoice(slug, io) {
  const st = voiceState(slug);
  const pick = st.all[0];
  if (!pick) io.fail(`There is no voice yet. Put the recording in shorts/${slug}/voice/ as voice.mp3 (a read with retakes: voice_raw.mp3), or make a stand-in for a draft: node run.mjs standin ${slug}`);
  if (pick.kind !== 'standin') return realVoice(slug, io);
  if (st.real.length) io.say(`A recording is in shorts/${slug}/voice/ too, but the stand-in was made after it, so the stand-in is used. To use the recording: node run.mjs voice ${slug}`);
  if (st.mark?.script === scriptSha(slug)) {
    const words = standinWords(slug, st.mark);
    if (words) {
      io.say(`Stand-in voice: ${rel(pick.file)}, ${words.length} words (its own word times).`);
      return {file: pick.file, standin: true, words, off: []};
    }
  }
  io.say('The script changed since the stand-in was made: speaking it again.');
  return {...(await makeStandin(slug, io)), standin: true, off: []};
}

const plainIo = {
  say: (line) => console.log(line),
  py: async (args) => k.py(args).status ?? 1,
  fail: (why) => k.die(why),
};

/* ---------------------------------------------------------------- make */
async function make(slug, opt = {}) {
  needPackages();
  needShort(slug);
  if (!k.hasVenv()) k.die('The Python environment (.venv) is not there yet. Run: node run.mjs setup');
  if (opt.voice) placeVoice(slug, opt.voice, opt.raw);
  const d = dirs(slug);
  const comp = compOf(slug);
  const log = k.openLog(slug, 7);
  /* NO_COLOR: the log is a file, colour codes would only clutter it */
  const env = {...toolEnv(), NO_COLOR: '1'};
  const io = {say: log.say, py: (args) => log.py(args, {must: false, env}), fail: (why) => log.fail(why)};
  log.say(`Making "${slug}" (composition ${comp}). The log is out/${slug}/make.log`);

  log.step('voice and word times');
  const voice = await anyVoice(slug, io);
  if (voice.standin) log.say(k.STANDIN_NOTE);

  log.step('sound events');
  await log.node('scripts/sound.mjs', [slug], {env});

  log.step('sound mix');
  await log.py(['audio/mix.py', voice.file, path.join(d.audio, 'events.json'), path.join(d.audio, 'out')], {env});

  log.step('self-check');
  await log.node('scripts/check.mjs', [comp], {env});

  log.step('render');
  const silent = path.join(d.out, 'video_silent.mp4');
  const final = path.join(d.out, `${slug}.mp4`);
  const props = path.join(d.out, '_noaudio.json');
  fs.writeFileSync(props, '{"audio": false}');
  await log.remotion(['render', 'src/index.tsx', comp, silent, '--codec', 'h264', '--crf', '21', '--concurrency', '3', '--timeout', '300000', `--props=${props}`], {env});

  log.step('picture and sound joined');
  await log.exec(ffmpeg(), ['-v', 'error', '-y', '-i', silent, '-i', path.join(d.audio, 'out', 'mix.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', final], {env});

  log.step('sheet');
  await log.exec(ffmpeg(), ['-v', 'error', '-y', '-i', final, '-vf', 'fps=1,scale=180:320,tile=14x6:padding=3', '-frames:v', '1', '-q:v', '3', path.join(d.out, `${slug}_sheet.jpg`)], {env});

  const total = readJson(path.join(d.audio, 'events.json'))?.total;
  if (voice.standin) log.say(`\n${k.STANDIN_NOTE}`);
  log.done(final, `${total ? `${total.toFixed(1)} s, ` : ''}1080x1920. Sheet: out/${slug}/${slug}_sheet.jpg. Now look at three full-size frames: node run.mjs frames ${slug} <seconds,seconds,seconds>`);
}

function quickTest() {
  needPackages();
  const out = dirs(EXAMPLE).out;
  fs.mkdirSync(out, {recursive: true});
  const props = path.join(out, '_noaudio.json');
  fs.writeFileSync(props, '{"audio": false}');
  const t0 = Date.now();
  const r = k.remotion(['render', 'src/index.tsx', 'ExampleCutaway', path.join(out, 'setup-test.mp4'), '--codec', 'h264', '--crf', '23', '--scale', '0.5', '--frames=0-179', '--concurrency', '2', '--timeout', '300000', `--props=${props}`, '--log', 'error']);
  if (r.status !== 0) k.die("The test render failed. Run it once more: the first run downloads Remotion's render browser.");
  console.log(`\nTest render done in ${((Date.now() - t0) / 1000).toFixed(0)} s: out/example/setup-test.mp4 (3 seconds, half size, no sound)`);
}

/* ---------------------------------------------------------------- stills and sheets */
function stills(slug, args) {
  needPackages();
  needShort(slug);
  const opt = {scale: '0.4', name: 'a', every: null};
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--scale') opt.scale = args[++i];
    else if (args[i] === '--name') opt.name = args[++i];
    else if (args[i] === '--every') opt.every = args[++i];
    else pos.push(args[i]);
  }
  const which = opt.every ? `every:${opt.every}` : pos[0];
  if (!which || (!opt.every && !/^\d+(,\d+)*$/.test(which)) || (opt.every && !(Number(opt.every) > 0)) || !/^[a-z0-9]+$/i.test(opt.name) || !(Number(opt.scale) > 0)) {
    k.die(`Say which frames: frame numbers (30,120,210) or --every <seconds>. Example: node run.mjs stills ${slug} --every 1.5   or   node run.mjs stills ${slug} 300,1200 --scale 0.5 --name b`);
  }
  const d = dirs(slug);
  fs.mkdirSync(d.out, {recursive: true});
  const list = path.join(d.out, `${opt.name}_stills.json`);
  fs.rmSync(list, {force: true});
  k.must(k.node('scripts/stills.mjs', [`out/${slug}/${opt.name}_`, which, opt.scale, compOf(slug)], {env: {...process.env, AIQUEST_STILLS_LIST: list}}), 'rendering the stills');
  const files = readJson(list) ?? [];
  fs.rmSync(list, {force: true});
  if (!files.length) k.die('No stills were written.');
  for (const f of fs.readdirSync(d.out)) if (new RegExp(`^${opt.name}_sheet\\d+\\.jpg$`).test(f)) fs.rmSync(path.join(d.out, f));
  const sheets = [];
  if (k.hasVenv()) {
    for (let i = 0; i < files.length; i += 20) {
      const sheet = `out/${slug}/${opt.name}_sheet${i / 20 + 1}.jpg`;
      k.must(k.py(['scripts/sheet.py', sheet, '5', '216', ...files.slice(i, i + 20)]), 'making the sheet');
      sheets.push(sheet);
    }
  }
  console.log(`STILLS DONE: ${files.length} stills (out/${slug}/${opt.name}_<frame>.jpg)${sheets.length ? `, sheets to look at: ${sheets.join(', ')}` : ''}`);
}

function frames(slug, list) {
  const d = dirs(slug);
  const final = path.join(d.out, `${slug}.mp4`);
  if (!fs.existsSync(final)) k.die(`There is no out/${slug}/${slug}.mp4 yet. Make it first: node run.mjs make ${slug}`);
  const times = (list || '').split(',').map(Number).filter((t) => Number.isFinite(t) && t >= 0);
  if (!times.length) k.die(`Say which seconds, e.g. node run.mjs frames ${slug} 20,47,67`);
  const made = [];
  for (const t of times) {
    const out = path.join(d.out, `final_${String(t).replace('.', '_')}s.jpg`);
    k.must(k.run(ffmpeg(), ['-v', 'error', '-y', '-ss', String(t), '-i', final, '-frames:v', '1', '-q:v', '2', out]), `taking the frame at ${t} s`);
    made.push(rel(out));
  }
  console.log(`FRAMES DONE (full size, from the finished video): ${made.join(', ')}`);
}

/* ---------------------------------------------------------------- update an older project (run from _update/) */
function update() {
  const target = path.dirname(root);
  const skill = path.join('.claude', 'skills', '3d-explainer-shorts', 'SKILL.md');
  if (path.basename(root) !== '_update' || !fs.existsSync(path.join(target, skill))) {
    k.die('This command brings an older project up to date. Unpack the new zip into a folder called _update inside the project folder, then run from the project folder: node _update/run.mjs update');
  }
  const studio = readJson(path.join(root, 'studio.json')) ?? {};
  const keep = studio.update?.keep ?? [];
  const merge = studio.update?.merge ?? [];
  const day = new Date().toISOString().slice(0, 10);
  let backup = path.join(target, '_backup', day);
  for (let n = 2; fs.existsSync(backup); n++) backup = path.join(target, '_backup', `${day}-${n}`);
  const walk = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const same = (a, b) => fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b));
  const res = {added: [], replaced: [], kept: [], unchanged: 0};
  for (const file of walk(root)) {
    const r = path.relative(root, file).split(path.sep).join('/');
    const dest = path.join(target, r);
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.copyFileSync(file, dest);
      res.added.push(r);
    } else if (keep.includes(r)) res.kept.push(r);
    else if (same(file, dest)) res.unchanged += 1;
    else {
      const b = path.join(backup, r);
      fs.mkdirSync(path.dirname(b), {recursive: true});
      fs.copyFileSync(dest, b);
      fs.copyFileSync(file, dest);
      res.replaced.push(r);
    }
  }
  // src/index.tsx lists the user's shorts: carry their lines over to the new file.
  const notes = [];
  const index = 'src/index.tsx';
  if (res.replaced.includes(index)) {
    const fresh = fs.readFileSync(path.join(target, index), 'utf8');
    const freshLines = new Set(fresh.split(/\r?\n/).map((l) => l.trim()));
    const mine = fs.readFileSync(path.join(backup, index), 'utf8').split(/\r?\n/).filter((l) => l.trim() && !freshLines.has(l.trim()));
    const imports = mine.filter((l) => /^\s*import\s/.test(l));
    const comps = mine.filter((l) => /<Composition\s/.test(l));
    const other = mine.filter((l) => !imports.includes(l) && !comps.includes(l));
    let text = fresh;
    if (imports.length) text = text.replace('// NEW IMPORTS', `${imports.map((l) => l.trim()).join('\n')}\n// NEW IMPORTS`);
    if (comps.length) text = text.replace('{/* NEW COMPOSITIONS */}', `${comps.map((l) => l.trim()).join('\n    ')}\n    {/* NEW COMPOSITIONS */}`);
    fs.writeFileSync(path.join(target, index), text);
    notes.push(`${index}: carried over ${imports.length} import line(s) and ${comps.length} composition line(s) of your shorts.${other.length ? ` ${other.length} other changed line(s) were NOT carried over: compare with the backup.` : ''}`);
  }
  for (const r of merge.filter((m) => m !== index && res.replaced.includes(m))) {
    notes.push(`${r}: the new file is in place and the old one is in the backup. Carry over by hand what the user added to the old one.`);
  }
  const oldSkill = path.join(backup, skill);
  if (fs.existsSync(oldSkill)) {
    const section9 = (t) => (t.split(/^## 9\./m)[1] ?? '').split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean);
    const fresh = new Set(section9(fs.readFileSync(path.join(target, skill), 'utf8')));
    const added = section9(fs.readFileSync(oldSkill, 'utf8')).slice(1).filter((b) => !fresh.has(b));
    if (added.length) notes.push(`SKILL.md, section 9: ${added.length} rule(s) in the old file are not in the new one. Add them to the new file:\n${added.map((b) => '      ' + b.split(/\r?\n/).join('\n      ')).join('\n\n')}`);
  }
  console.log(`\nUPDATE: ${res.replaced.length} files replaced, ${res.added.length} added, ${res.unchanged} already the same, ${res.kept.length} kept as they were (${res.kept.join(', ') || 'none'}).`);
  if (res.replaced.length) console.log(`The replaced files' old copies are in ${path.relative(target, backup).split(path.sep).join('/')}/.`);
  console.log('Nothing else in the folder was touched: your shorts in src/ and shorts/, your renders in out/ and your recordings are as they were.');
  if (notes.length) console.log(`\nTO MERGE:\n${notes.map((n) => '  - ' + n).join('\n')}`);
  /* the unpacked copy has done its work */
  process.chdir(target);
  let left = '';
  try {
    fs.rmSync(root, {recursive: true, force: true, maxRetries: 3});
  } catch {
    left = ' The folder _update/ could not be removed: delete it yourself.';
  }
  console.log(`\nUPDATE FILES DONE.${left} Next, from the project folder: node run.mjs setup   then   node run.mjs check   (see INSTALL.md).`);
}

/* ---------------------------------------------------------------- commands */
const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case 'check':
    if (rest[0]) {
      // `check <slug>` means the short's self-check
      needPackages();
      needShort(slugArg(rest[0]));
      k.must(k.node('scripts/check.mjs', [compOf(rest[0])]), 'the self-check');
    } else check();
    break;
  case 'setup':
    setup(rest.includes('--steps'));
    break;
  case 'speed':
    needPackages();
    k.must(k.node('scripts/gpu.mjs', rest), 'the speed check');
    break;
  case 'example':
    if (rest.includes('--test')) quickTest();
    else await make(EXAMPLE);
    break;
  case 'new':
    if (!rest[0] || !/^[a-z][a-z0-9]*$/.test(rest[0]) || rest[0] === 'example' || rest[0] === 'engine') k.die(`Give the new short a name: ${SLUG_HINT}, not "example" or "engine". Example: node run.mjs new lighthouse`);
    k.must(k.node('scripts/new_short.mjs', [rest[0]]), 'starting the short');
    break;
  case 'standin': {
    const slug = slugArg(rest[0]);
    if (!fs.existsSync(dirs(slug).script)) k.die(`There is no shorts/${slug}/voice/READ_THIS.txt. Start the short first: node run.mjs new ${slug}`);
    const had = voiceState(slug).real[0];
    await makeStandin(slug, plainIo);
    if (had) console.log(`A recording is in shorts/${slug}/voice/ too (${path.basename(had.file)}). The stand-in is used until a new recording arrives or you run: node run.mjs voice ${slug}`);
    break;
  }
  case 'voice': {
    const slug = slugArg(rest[0]);
    if (!fs.existsSync(dirs(slug).script)) k.die(`There is no shorts/${slug}/voice/READ_THIS.txt. Start the short first: node run.mjs new ${slug}`);
    const file = rest.slice(1).find((a) => !a.startsWith('--'));
    if (file) placeVoice(slug, file, rest.includes('--raw'));
    const v = await realVoice(slug, plainIo);
    if (v.standin) console.log(k.STANDIN_NOTE);
    break;
  }
  case 'make': {
    const slug = slugArg(rest[0]);
    const i = rest.indexOf('--voice');
    await make(slug, {voice: i > 0 ? rest[i + 1] : null, raw: rest.includes('--raw')});
    break;
  }
  case 'status':
    k.status(slugArg(rest[0]), rest[1] ?? 12);
    break;
  case 'stills':
    stills(slugArg(rest[0]), rest.slice(1));
    break;
  case 'actors':
    needPackages();
    k.must(k.node('scripts/stills.mjs', ['out/actors_', '40', '1', 'ActorTest']), 'rendering the clip sheet');
    console.log('ACTORS DONE: out/actors_00040.jpg (the clips listed at the top of src/ActorTest.tsx)');
    break;
  case 'selfcheck': {
    const slug = slugArg(rest[0]);
    needPackages();
    needShort(slug);
    k.must(k.node('scripts/check.mjs', [compOf(slug)]), 'the self-check');
    break;
  }
  case 'sound': {
    const slug = slugArg(rest[0]);
    needPackages();
    needShort(slug);
    const st = voiceState(slug);
    const pick = st.all[0];
    const file = pick && (pick.kind === 'raw' ? (fs.existsSync(st.d.cleanWav) ? st.d.cleanWav : null) : pick.file);
    if (!file) k.die(`There is no timed voice yet for ${slug}. Run node run.mjs voice ${slug} (a recording) or node run.mjs standin ${slug} (a draft) first.`);
    k.must(k.node('scripts/sound.mjs', [slug]), 'the sound events');
    k.must(k.py(['audio/mix.py', file, path.join(st.d.audio, 'events.json'), path.join(st.d.audio, 'out')]), 'the sound mix');
    console.log(`SOUND DONE: shorts/${slug}/audio/out/mix.wav (the numbers are in the line above and in mix_log.txt)`);
    break;
  }
  case 'frames':
    frames(slugArg(rest[0]), rest[1]);
    break;
  case 'sheet':
    if (rest.length < 4) k.die('usage: node run.mjs sheet <out.jpg> <columns> <cell width> <pictures...>');
    k.must(k.py(['scripts/sheet.py', ...rest]), 'making the sheet');
    break;
  case 'typecheck':
    k.must(k.node(k.needBin('tsc'), ['--noEmit']), 'type check');
    console.log('TYPECHECK OK');
    break;
  case 'py':
    if (!rest[0]) k.die('usage: node run.mjs py <script.py> [args]');
    k.must(k.py(rest, {env: {AIQUEST_FFMPEG: ffmpeg()}}), `python ${rest.join(' ')}`);
    break;
  case 'update':
    update();
    break;
  default:
    k.help(import.meta.url);
}
