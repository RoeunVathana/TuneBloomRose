import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'node:child_process';
import * as fsp from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface ProcessedAudioInfo {
  durationSeconds: number;
  usedFfmpeg: boolean;
}

@Injectable()
export class AudioProcessingService {
  private readonly logger = new Logger(AudioProcessingService.name);

  /**
   * Probes audio duration using ffprobe if available, with a safe WAV header parser
   * and fallback when FFmpeg is not installed on the host.
   */
  async extractAudioMetadata(
    buffer: Buffer,
    originalFilename: string,
    fallbackDuration = 180,
  ): Promise<ProcessedAudioInfo> {
    const ext = path.extname(originalFilename).toLowerCase() || '.mp3';
    const tmpPath = path.join(os.tmpdir(), `tbr-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);

    try {
      await fsp.writeFile(tmpPath, buffer);
      const { stdout } = await execFileAsync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        tmpPath,
      ]);

      const parsed = Math.round(Number.parseFloat(stdout.trim()));
      if (Number.isFinite(parsed) && parsed > 0) {
        return { durationSeconds: parsed, usedFfmpeg: true };
      }
    } catch {
      this.logger.debug('ffprobe unavailable or failed; using built-in header/fallback duration.');
    } finally {
      await fsp.unlink(tmpPath).catch(() => undefined);
    }

    const wavDuration = this.tryParseWavDuration(buffer);
    if (wavDuration !== null) {
      return { durationSeconds: wavDuration, usedFfmpeg: false };
    }

    return { durationSeconds: fallbackDuration, usedFfmpeg: false };
  }

  private tryParseWavDuration(buffer: Buffer): number | null {
    if (buffer.length < 44) return null;
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
      return null;
    }
    const byteRate = buffer.readUInt32LE(28);
    const dataSize = buffer.readUInt32LE(40);
    if (byteRate <= 0) return null;
    return Math.max(1, Math.round(dataSize / byteRate));
  }
}
