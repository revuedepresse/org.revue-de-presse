import { execa } from 'execa';

export interface TranscodeOpts {
  trimStartSec?: number;
}

export async function transcode(
  inputWebm: string,
  outputMp4: string,
  opts: TranscodeOpts = {},
): Promise<void> {
  const trim =
    opts.trimStartSec !== undefined && opts.trimStartSec > 0.05
      ? `trim=start=${opts.trimStartSec.toFixed(3)},setpts=PTS-STARTPTS,`
      : '';

  const args: string[] = ['-y'];
  args.push(
    '-i', inputWebm,
    '-f', 'lavfi',
    '-i', 'anullsrc=r=44100:cl=stereo',
    '-vf', `${trim}scale=1080:1920:flags=lanczos`,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '21',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-r', '30',
    '-c:a', 'aac',
    '-b:a', '64k',
    '-shortest',
    outputMp4,
  );
  await execa('ffmpeg', args);
}
