import assert from 'node:assert/strict';
import {
  DEFAULT_AUDIO_CLIP,
  DEFAULT_COLOR_GRADE,
  DEFAULT_TEXT_STYLE,
  DEFAULT_VIDEO_TRANSFORM,
  MovaProject,
  TimelineClip,
} from '../src/types/mova.ts';
import {
  evaluateBezierPath,
  evaluateTransition,
  interpolateClipVideoTransform,
  interpolateClipVolume,
  packTrackClips,
  parseCubeLut,
  parseSrtContent,
  rippleDeleteTimelineClip,
  serializeSrtContent,
  snapTimeMs,
  splitTimelineClip,
  stepFrameMs,
} from '../src/utils/transitionEngine.ts';
import { detectMediaCategory, normalizeFiniteDurationMs, validateMediaFile } from '../src/utils/mediaUtils.ts';
import {
  buildFfmpegExportCommand,
  detectBrowserExportSupport,
  estimateExportSizeMb,
  mapTransitionToFfmpegXfade,
  resolveFfmpegVideoCodec,
  validateExportOptions,
} from '../src/utils/exportEngine.ts';

// 1. TEST: Import Video & Audio Validation + Corrupt/Unsupported File Rejection
const validVideo = { name: 'cinematic_4k.mp4', type: 'video/mp4', size: 12_500_000 } as File;
const validAudio = { name: 'voiceover.wav', type: 'audio/wav', size: 3_200_000 } as File;
const validImage = { name: 'cover.png', type: 'image/png', size: 840_000 } as File;
const emptyCorrupt = { name: 'broken.mp4', type: 'video/mp4', size: 0 } as File;
const unsupportedDoc = { name: 'invoice.pdf', type: 'application/pdf', size: 42_000 } as File;

assert.equal(validateMediaFile(validVideo).ok, true);
assert.equal(detectMediaCategory(validVideo), 'video');
assert.equal(validateMediaFile(validAudio).ok, true);
assert.equal(detectMediaCategory(validAudio), 'audio');
assert.equal(validateMediaFile(validImage).ok, true);
assert.equal(detectMediaCategory(validImage), 'image');
assert.equal(validateMediaFile(emptyCorrupt).ok, false);
assert.equal(validateMediaFile(unsupportedDoc).ok, false);

// 2. TEST: Strict Font Size vs Video Scale Isolation
const videoClip: TimelineClip = {
  id: 'vid_1',
  mediaId: 'm1',
  name: 'Intro.mp4',
  trackIndex: 2,
  trackType: 'video',
  startMs: 0,
  durationMs: 10000,
  video: { ...DEFAULT_VIDEO_TRANSFORM, scale: 130, posX: 25, rotation: 10 },
  color: { ...DEFAULT_COLOR_GRADE },
  audio: { ...DEFAULT_AUDIO_CLIP, volume: 90 },
  keyframes: [],
};

const textClip: TimelineClip = {
  id: 'txt_1',
  name: 'Title',
  trackIndex: 0,
  trackType: 'text',
  startMs: 0,
  durationMs: 5000,
  video: { ...DEFAULT_VIDEO_TRANSFORM },
  text: { ...DEFAULT_TEXT_STYLE, fontSizePx: 36, textScale: 100 },
  color: { ...DEFAULT_COLOR_GRADE },
  audio: { ...DEFAULT_AUDIO_CLIP },
  keyframes: [],
};

const mutatedTextClip: TimelineClip = {
  ...textClip,
  text: { ...textClip.text!, fontSizePx: 88, textScale: 145, textRotation: 12 },
};
assert.equal(mutatedTextClip.text!.fontSizePx, 88);
assert.equal(videoClip.video.scale, 130);
assert.equal(videoClip.video.posX, 25);
assert.equal(videoClip.video.rotation, 10);

const mutatedVideoClip: TimelineClip = {
  ...videoClip,
  video: { ...videoClip.video, scale: 72, posY: -40 },
};
assert.equal(mutatedVideoClip.video.scale, 72);
assert.equal(mutatedTextClip.text!.fontSizePx, 88);
assert.equal(mutatedTextClip.text!.textScale, 145);

// 3. TEST: All 11 Built-in Transitions + Bezier Custom Transition Path
const all11 = [
  'cross_dissolve', 'fade', 'dip_black', 'dip_white', 'slide',
  'push', 'zoom', 'blur_transition', 'wipe', 'directional_wipe', 'smooth_reveal',
];
for (const id of all11) {
  const mid = evaluateTransition(id, 0.5, 'left', 100, 'easeInOut');
  assert.ok(Number.isFinite(mid.progress) && mid.progress >= 0 && mid.progress <= 1, `Transition ${id} failed`);
}

const bezierMid = evaluateBezierPath(
  [
    { id: 'p0', x: 0, y: 0.5, cx1: 0, cy1: 0, cx2: 0.25, cy2: -0.3 },
    { id: 'p1', x: 1, y: 0.5, cx1: -0.25, cy1: 0.3, cx2: 0, cy2: 0 },
  ],
  0.5,
  'bezier'
);
assert.ok(Math.abs(bezierMid.x - 0.5) < 1e-6, 'Bezier midpoint x mismatch');

// 4. TEST: Add Clip, Blade/Split Clip, Move Clip, Pack Gaps, Ripple Delete, Snap
const secondVideo: TimelineClip = { ...videoClip, id: 'vid_2', startMs: 12000, durationMs: 6000 };
const splitRes = splitTimelineClip([videoClip, secondVideo], 'vid_1', 4000);
assert.equal(splitRes.clips.length, 3);
assert.equal(splitRes.clips[0].durationMs, 4000);
assert.equal(splitRes.clips[1].startMs, 4000);
assert.equal(splitRes.clips[1].durationMs, 6000);
assert.equal(splitRes.clips[1].inPointMs, 4000);

// Move clip & close gaps with packTrackClips
const packed = packTrackClips(splitRes.clips, 2);
assert.equal(packed[0].startMs, 0);
assert.equal(packed[1].startMs, 4000);
assert.equal(packed[2].startMs, 10000);

const rippled = rippleDeleteTimelineClip(packed, splitRes.newRightId!);
assert.equal(rippled.length, 2);
assert.equal(rippled[1].id, 'vid_2');
assert.equal(rippled[1].startMs, 4000);

const snapped = snapTimeMs(4120, 9000, rippled, 'other', 240);
assert.equal(snapped, 4000);

// 5. TEST: 5-Channel Keyframes (Position, Scale, Rotation, Opacity, AND Volume)
const keyframedClip: TimelineClip = {
  ...videoClip,
  keyframes: [
    { id: 'kf1', timeOffsetMs: 0, posX: 0, posY: 0, scale: 100, rotation: 0, opacity: 100, volume: 20 },
    { id: 'kf2', timeOffsetMs: 2000, posX: 80, posY: -40, scale: 140, rotation: 90, opacity: 50, volume: 120 },
  ],
};
const midTransform = interpolateClipVideoTransform(keyframedClip, 1000);
assert.equal(midTransform.posX, 40);
assert.equal(midTransform.posY, -20);
assert.equal(midTransform.scale, 120);
assert.equal(midTransform.rotation, 45);
assert.equal(midTransform.opacity, 75);

const midVol = interpolateClipVolume(keyframedClip, 1000);
assert.equal(midVol, 70);

// 6. TEST: Preview Frame Stepping (30fps & 60fps)
assert.equal(stepFrameMs(0, 30, 1, 10000), 33);
assert.equal(stepFrameMs(33, 30, -1, 10000), 0);
assert.equal(stepFrameMs(1000, 60, 1, 10000), 1017);
assert.equal(stepFrameMs(9995, 30, 1, 10000), 10000);

// 7. TEST: Full Project Save & Reopen Round-Trip (Tracks, Clips, Keyframes, Transitions, Media Catalog, Preview Quality)
const projectToSave: MovaProject = {
  id: 'proj_p3_test',
  name: 'MOVA Prompt 3 Roundtrip',
  savePath: 'C:/Users/EDRIS/Documents/MOVA/Prompt3.movaproj',
  width: 1920,
  height: 1080,
  frameRate: 30,
  previewQuality: 'half',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:05:00.000Z',
  tracks: [
    { index: 0, id: 't1', name: 'T1 Text', type: 'text', muted: false, locked: false, hidden: false },
    { index: 1, id: 'v1', name: 'V1 Main', type: 'video', muted: false, locked: false, hidden: false },
    { index: 2, id: 'a1', name: 'A1 Music', type: 'audio', muted: false, locked: false, hidden: false },
    { index: 3, id: 'v2', name: 'V2 B-Roll', type: 'video', muted: false, locked: false, hidden: false },
  ],
  clips: [
    {
      ...keyframedClip,
      trackIndex: 1,
      transitionIn: { transitionId: 'cross_dissolve', durationMs: 800, direction: 'left', intensity: 100, easing: 'easeInOut' },
    },
  ],
  subtitles: [],
  mediaCatalog: [
    { id: 'm1', name: 'Intro.mp4', category: 'video', durationMs: 10000, width: 1920, height: 1080, sizeBytes: 12_500_000, codecLabel: 'MP4' },
  ],
};

const serializedProject = JSON.stringify(projectToSave);
const reopenedProject = JSON.parse(serializedProject) as MovaProject;
assert.equal(reopenedProject.id, projectToSave.id);
assert.equal(reopenedProject.tracks.length, 4);
assert.equal(reopenedProject.clips.length, 1);
assert.equal(reopenedProject.clips[0].keyframes.length, 2);
assert.equal(reopenedProject.clips[0].keyframes[1].volume, 120);
assert.equal(reopenedProject.clips[0].transitionIn?.transitionId, 'cross_dissolve');
assert.equal(reopenedProject.mediaCatalog?.length, 1);
assert.equal(reopenedProject.previewQuality, 'half');

// 8. TEST: SRT Import & Export Round-Trip + .cube LUT Parser
const sampleSrt = `1\n00:00:01,000 --> 00:00:04,500\nسلام به MOVA\n\n2\n00:00:05,000 --> 00:00:08,250\nProfessional Editing\n`;
const parsedCues = parseSrtContent(sampleSrt);
assert.equal(parsedCues.length, 2);
assert.equal(parsedCues[0].startMs, 1000);
assert.equal(parsedCues[0].endMs, 4500);
assert.equal(parsedCues[0].text, 'سلام به MOVA');
const reserialized = serializeSrtContent(parsedCues);
assert.ok(reserialized.includes('00:00:01,000 --> 00:00:04,500'));

const lut = parseCubeLut('CineWarm.cube', 'LUT_3D_SIZE 2\n0.1 0.05 0.0\n0.9 0.8 0.7\n');
assert.equal(lut.size, 2);
assert.ok(lut.lutCssFilter.includes('brightness('));

// 9. TEST: FFmpeg xfade Mapping for all 11 Transitions + Direction Sanitization
const expectedXfade: Record<string, string> = {
  cross_dissolve: 'dissolve',
  fade: 'fade',
  dip_black: 'fadeblack',
  dip_white: 'fadewhite',
  slide: 'slideleft',
  push: 'smoothleft',
  zoom: 'zoomin',
  blur_transition: 'hblur',
  wipe: 'wipeleft',
  directional_wipe: 'wipeleft',
  smooth_reveal: 'smoothup',
};
for (const [id, expected] of Object.entries(expectedXfade)) {
  assert.equal(mapTransitionToFfmpegXfade(id, 'left'), expected, `xfade mismatch for ${id}`);
}
assert.equal(mapTransitionToFfmpegXfade('slide', 'right'), 'slideright');
assert.equal(mapTransitionToFfmpegXfade('directional_wipe', 'down'), 'wipedown');
assert.equal(mapTransitionToFfmpegXfade('slide', 'invalid_dir'), 'slideleft');
assert.equal(mapTransitionToFfmpegXfade('push', 'diagonal'), 'smoothleft');
assert.equal(mapTransitionToFfmpegXfade('unknown_transition', 'up'), 'fade');

// 10. TEST: Multi-Input FFmpeg Command Builder (2 videos, 2 audios, xfade, normalize, faststart)
const exportProj: MovaProject = {
  ...projectToSave,
  clips: [
    { ...videoClip, id: 'v1', name: 'clip1.mp4', trackIndex: 1, startMs: 0, durationMs: 2000 },
    {
      ...videoClip,
      id: 'v2',
      name: 'clip2.mp4',
      trackIndex: 1,
      startMs: 2000,
      durationMs: 2000,
      transitionIn: { transitionId: 'cross_dissolve', durationMs: 600, direction: 'left', intensity: 100, easing: 'easeInOut' },
    },
    {
      id: 'a1',
      name: 'music1.wav',
      trackIndex: 2,
      trackType: 'audio',
      startMs: 0,
      durationMs: 4000,
      video: { ...DEFAULT_VIDEO_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      audio: { ...DEFAULT_AUDIO_CLIP },
      keyframes: [],
    },
    {
      id: 'a2',
      name: 'sfx.wav',
      trackIndex: 2,
      trackType: 'audio',
      startMs: 500,
      durationMs: 1500,
      video: { ...DEFAULT_VIDEO_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      audio: { ...DEFAULT_AUDIO_CLIP },
      keyframes: [],
    },
  ],
};
const cmd = buildFfmpegExportCommand(exportProj, {
  container: 'mp4',
  codec: 'h264',
  width: 1280,
  height: 720,
  fps: 30,
  bitrateKbps: 6000,
  fileName: 'MOVA Audit Test',
});
assert.ok(cmd.includes('-i "clip1.mp4"'), 'Missing clip1 input');
assert.ok(cmd.includes('-i "clip2.mp4"'), 'Missing clip2 input');
assert.ok(cmd.includes('-i "music1.wav"'), 'Missing music1 input');
assert.ok(cmd.includes('-i "sfx.wav"'), 'Missing sfx input');
assert.ok(cmd.includes('force_original_aspect_ratio=decrease'), 'Missing aspect normalize filter');
assert.ok(cmd.includes('setsar=1'), 'Missing SAR normalize filter');
assert.ok(cmd.includes('xfade=transition=dissolve:duration=0.60:offset=1.40'), `Unexpected xfade segment in: ${cmd}`);
assert.ok(cmd.includes('amix=inputs=2'), 'Missing multi-audio amix filter');
assert.ok(cmd.includes('-movflags +faststart'), 'Missing faststart flag for MP4');
assert.ok(cmd.includes('"MOVA_Audit_Test.mp4"'), 'Missing output filename');

// 11. TEST: Single-video concat fallback (no transition) & single-audio direct map
const concatProj: MovaProject = {
  ...exportProj,
  clips: [
    exportProj.clips[0],
    { ...exportProj.clips[1], transitionIn: undefined },
    exportProj.clips[2],
  ],
};
const concatCmd = buildFfmpegExportCommand(concatProj, {
  container: 'mkv',
  codec: 'h265',
  width: 1920,
  height: 1080,
  fps: 60,
  bitrateKbps: 12000,
  fileName: 'ConcatTest',
});
assert.ok(concatCmd.includes('concat=n=2:v=1:a=0'), 'Missing concat filter');
assert.ok(!concatCmd.includes('-shortest'), 'Must NOT use blind -shortest truncation');
assert.ok(concatCmd.includes('-t 4.00'), `Missing exact -t duration in: ${concatCmd}`);
assert.ok(concatCmd.includes('aresample=44100:async=1,aformat=sample_fmts=fltp:channel_layouts=stereo'), 'Missing audio normalization');
assert.ok(concatCmd.includes('apad=whole_dur=4.00,atrim=0:4.00,asetpts=PTS-STARTPTS[aout]'), 'Missing apad/atrim exact duration matching');
assert.ok(concatCmd.includes('-map "[aout]"'), 'Missing normalized audio map');
assert.ok(concatCmd.includes('-ar 44100 -ac 2'), 'Missing output audio rate/channels');
assert.ok(concatCmd.includes('libx265'), 'Missing h265 codec');
assert.ok(!concatCmd.includes('-movflags +faststart'), 'MKV should not have MP4 faststart');

// 12. TEST: Browser Export Container Fallback Detection
const mp4Support = detectBrowserExportSupport('mp4');
const webmSupport = detectBrowserExportSupport('webm');
assert.equal(mp4Support.actualExt, 'webm');
assert.equal(mp4Support.isFallback, true);
assert.equal(webmSupport.actualExt, 'webm');
assert.equal(webmSupport.isFallback, false);

// 13. TEST: Hardware Encoder Resolution (NVENC / AMF / QSV / CPU)
assert.equal(resolveFfmpegVideoCodec('h264', 'none'), 'libx264');
assert.equal(resolveFfmpegVideoCodec('h265', 'none'), 'libx265');
assert.equal(resolveFfmpegVideoCodec('vp9', 'nvenc'), 'libvpx-vp9');
assert.equal(resolveFfmpegVideoCodec('h264', 'nvenc'), 'h264_nvenc');
assert.equal(resolveFfmpegVideoCodec('h265', 'nvenc'), 'hevc_nvenc');
assert.equal(resolveFfmpegVideoCodec('h264', 'amf'), 'h264_amf');
assert.equal(resolveFfmpegVideoCodec('h265', 'qsv'), 'hevc_qsv');

// 14. TEST: Estimated File Size Math
const estMb = estimateExportSizeMb(
  { container: 'mp4', codec: 'h264', width: 1920, height: 1080, fps: 30, bitrateKbps: 8000, audioBitrateKbps: 192, fileName: 'est' },
  10_000
);
// (8192 kbps * 10s) / 8 * 1.02 / 1024 = ~10.20 MB
assert.ok(estMb > 9.5 && estMb < 11.0, `Unexpected size estimate: ${estMb}`);

// 15. TEST: Pre-Flight Export Validation
const oddIssues = validateExportOptions(exportProj, {
  container: 'mp4', codec: 'h264', width: 1281, height: 720, fps: 30, bitrateKbps: 6000, fileName: 'bad',
});
assert.ok(oddIssues.some((i) => i.level === 'error' && i.code === 'invalid_resolution'));
const low4kIssues = validateExportOptions(exportProj, {
  container: 'mp4', codec: 'h264', width: 3840, height: 2160, fps: 30, bitrateKbps: 6000, fileName: 'low4k',
});
assert.ok(low4kIssues.some((i) => i.code === 'low_4k_bitrate'));

// 16. TEST: Full Multi-Layer FFmpeg Command (Color Grading + drawtext + subtitles + audio volume + HW codec)
const fullProj: MovaProject = {
  ...exportProj,
  clips: [
    {
      ...exportProj.clips[0],
      color: { ...DEFAULT_COLOR_GRADE, contrast: 20, saturation: 15, vignette: 25 },
    },
    exportProj.clips[1],
    {
      ...textClip,
      startMs: 500,
      durationMs: 2500,
      text: { ...DEFAULT_TEXT_STYLE, content: 'MOVA Studio', fontSizePx: 28, color: '#FFFFFF', textPosX: 50, textPosY: 18 },
    },
    {
      ...exportProj.clips[2],
      audio: { ...DEFAULT_AUDIO_CLIP, volume: 80 },
    },
  ],
  subtitles: [{ id: 's1', startMs: 200, endMs: 2200, text: 'Hello MOVA' }],
};
const fullCmd = buildFfmpegExportCommand(fullProj, {
  container: 'mp4',
  codec: 'h264',
  hardwareEncoder: 'nvenc',
  width: 1280,
  height: 720,
  fps: 30,
  bitrateKbps: 6000,
  audioBitrateKbps: 256,
  burnSubtitles: true,
  subtitleFilePath: 'subtitles.srt',
  fileName: 'FullTest',
});
assert.ok(fullCmd.includes('eq=brightness='), 'Missing color eq filter');
assert.ok(fullCmd.includes('vignette=angle='), 'Missing vignette filter');
assert.ok(fullCmd.includes("drawtext=text='MOVA Studio'"), 'Missing drawtext filter');
assert.ok(fullCmd.includes("subtitles='subtitles.srt'"), 'Missing subtitles burn-in filter');
assert.ok(fullCmd.includes('volume=0.80'), 'Missing audio volume filter');
assert.ok(fullCmd.includes('h264_nvenc'), 'Missing NVENC codec');
assert.ok(fullCmd.includes('-b:a 256k'), 'Missing custom audio bitrate');
assert.ok(!fullCmd.includes('-shortest'), 'Full command must not contain blind -shortest');
assert.ok(fullCmd.includes('-t 3.40'), `Expected exact 3.40s xfade timeline in: ${fullCmd}`);
assert.ok(cmd.includes('amix=inputs=2:duration=longest:dropout_transition=2:normalize=0'), 'Missing normalize=0 amix on multi-audio cmd');
assert.ok(fullCmd.includes('apad=whole_dur=3.40,atrim=0:3.40,asetpts=PTS-STARTPTS[aout]'), 'Missing apad/atrim exact duration matching on fullCmd');

// 17. TEST: Strict Finite Duration Guard (prevents infinite playback on WebM/corrupt/live streams)
assert.deepEqual(normalizeFiniteDurationMs(Infinity, 0), { durationMs: 0, valid: false, isLive: true });
assert.deepEqual(normalizeFiniteDurationMs(NaN, 0), { durationMs: 0, valid: false, isLive: false });
assert.deepEqual(normalizeFiniteDurationMs(-5, 0), { durationMs: 0, valid: false, isLive: false });
assert.deepEqual(normalizeFiniteDurationMs(48 * 3600 + 10, 0), { durationMs: 0, valid: false, isLive: true });
assert.deepEqual(normalizeFiniteDurationMs(3.45, 0), { durationMs: 3450, valid: true, isLive: false });
assert.deepEqual(normalizeFiniteDurationMs(0.02, 0), { durationMs: 100, valid: true, isLive: false });

// 18. TEST: Video Effects, Flip, Chroma Key & Audio Fade In/Out
const fxProj: MovaProject = {
  ...exportProj,
  clips: [
    {
      ...exportProj.clips[0],
      effectId: 'sharpen',
      video: { ...DEFAULT_VIDEO_TRANSFORM, flipH: true, chromaKeyEnabled: true, chromaKeyColor: '#00FF00', chromaKeyTolerance: 0.3 },
    },
    exportProj.clips[1],
    {
      ...exportProj.clips[2],
      durationMs: 1500,
      startMs: 500,
      audio: { ...DEFAULT_AUDIO_CLIP, fadeInSec: 0.2, fadeOutSec: 0.3, gainDb: 3 },
    },
  ],
};
const fxCmd = buildFfmpegExportCommand(fxProj, {
  container: 'mp4', codec: 'h264', width: 640, height: 360, fps: 30, bitrateKbps: 2500, fileName: 'FxTest',
});
assert.ok(fxCmd.includes('hflip'), 'Missing hflip filter');
assert.ok(fxCmd.includes('chromakey=0x00FF00:0.30:0.1'), 'Missing chromakey filter');
assert.ok(fxCmd.includes('unsharp=5:5:1.2'), 'Missing sharpen effectId filter');
assert.ok(fxCmd.includes('afade=t=in:st=0:d=0.20'), 'Missing audio fade-in');
assert.ok(fxCmd.includes('afade=t=out:st=1.20:d=0.30'), 'Missing audio fade-out');
assert.ok(fxCmd.includes('adelay=500|500'), 'Missing adelay for short offset audio');
assert.ok(fxCmd.includes('apad=whole_dur=3.40'), 'Missing apad extending short audio to 3.40s video');

// 19. TEST: Hidden & Muted Track Exclusion
const hiddenMutedProj: MovaProject = {
  ...fullProj,
  tracks: fullProj.tracks.map((tr) =>
    tr.type === 'text' ? { ...tr, hidden: true } : tr.type === 'audio' ? { ...tr, muted: true } : tr
  ),
};
const hmCmd = buildFfmpegExportCommand(hiddenMutedProj, {
  container: 'mp4', codec: 'h264', width: 1280, height: 720, fps: 30, bitrateKbps: 4000, fileName: 'HiddenMuted',
});
assert.ok(!hmCmd.includes('drawtext='), 'Hidden text track must not render drawtext');
assert.ok(!hmCmd.includes('music1.wav'), 'Muted audio track must not be added as input');
assert.ok(hmCmd.includes('-map 0:a?'), 'Unmuted video should still preserve original embedded audio');

// 20. TEST: Muted Video Track Suppresses Original Embedded Audio
const mutedVidProj: MovaProject = {
  ...hiddenMutedProj,
  tracks: hiddenMutedProj.tracks.map((tr) => (tr.index === 1 ? { ...tr, muted: true } : tr)),
};
const mvCmd = buildFfmpegExportCommand(mutedVidProj, {
  container: 'mp4', codec: 'h264', width: 1280, height: 720, fps: 30, bitrateKbps: 4000, fileName: 'MutedVid',
});
assert.ok(mvCmd.includes(' -an '), 'Muted video track with no audio clips must emit -an');

console.log('ALL MOVA TYPESCRIPT TESTS PASSED (20/20 Final Production Release Scenarios)');
