import { VideoInfo, VideoInfoJSON } from './VideoInfo';
import { WatchTranscriptError } from './Watch';
import { SpeakersError, transcriptFromJSON, TranscriptOutput, TranscriptOutputJSON } from './TranscriptSegment';

export type { TranscriptOutputJSON };

export interface CarouselVideoResultJSON {
  index?: number;
  status?: 'success' | 'error';
  video_info?: VideoInfoJSON;
  transcript?: TranscriptOutputJSON;
  transcript_error?: WatchTranscriptError;
  speakers_error?: SpeakersError;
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
  /**
   * Present only with `include_speakers`, when the speakers of this video could not be told apart:
   * `transcript` then comes without `speaker` labels.
   */
  speakers_error?: SpeakersError;
  error?: string;
  message?: string;

  constructor(data: Partial<{
    index?: number;
    status?: 'success' | 'error';
    video_info?: VideoInfo;
    transcript?: TranscriptOutput;
    transcript_error?: WatchTranscriptError;
    speakers_error?: SpeakersError;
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
      ...(json.speakers_error ? { speakers_error: json.speakers_error } : {}),
      error: json.error,
      message: json.message,
    });
  }
}
