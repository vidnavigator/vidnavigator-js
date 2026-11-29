import { VideoInfo, VideoInfoJSON } from './VideoInfo';
import { WatchTranscriptError } from './Watch';
import { transcriptFromJSON, TranscriptOutput, TranscriptOutputJSON } from './TranscriptSegment';

export type { TranscriptOutputJSON };

export interface CarouselVideoResultJSON {
  index?: number;
  status?: 'success' | 'error';
  video_info?: VideoInfoJSON;
  transcript?: TranscriptOutputJSON;
  transcript_error?: WatchTranscriptError;
  error?: string;
  message?: string;
}

export class CarouselVideoResult {
  index?: number;
  status?: 'success' | 'error';
  video_info?: VideoInfo;
  transcript?: TranscriptOutput;
  /** Present when `transcript` is empty: the video has no sound, or nothing is said in it. */
  transcript_error?: WatchTranscriptError;
  error?: string;
  message?: string;

  constructor(data: Partial<{
    index?: number;
    status?: 'success' | 'error';
    video_info?: VideoInfo;
    transcript?: TranscriptOutput;
    transcript_error?: WatchTranscriptError;
    error?: string;
    message?: string;
  }>) {
    Object.assign(this, data);
  }

  static fromJSON(json: CarouselVideoResultJSON): CarouselVideoResult {
    return new CarouselVideoResult({
      index: json.index,
      status: json.status,
      video_info: json.video_info ? VideoInfo.fromJSON(json.video_info) : undefined,
      transcript: transcriptFromJSON(json.transcript),
      ...(json.transcript_error ? { transcript_error: json.transcript_error } : {}),
      error: json.error,
      message: json.message,
    });
  }
}
