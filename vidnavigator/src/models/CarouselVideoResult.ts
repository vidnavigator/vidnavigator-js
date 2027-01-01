import { VideoInfo, VideoInfoJSON } from './VideoInfo';
import { WatchTranscriptError } from './Watch';
import {
  SpeakersError,
  transcriptFromJSON,
  TranscriptOutput,
  TranscriptOutputJSON,
  TranscriptTranslation,
  TranslationError,
  TranslationJSON,
  translationFromJSON,
} from './TranscriptSegment';

export type { TranscriptOutputJSON };

export interface CarouselVideoResultJSON extends TranslationJSON {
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
  /** Present only with `translate_to`: the transcript of this video in that language. */
  translation?: TranscriptTranslation;
  /** Present only with `translate_to`, when the transcript could not be translated: why. */
  translation_error?: TranslationError;
  error?: string;
  message?: string;

  constructor(data: Partial<{
    index?: number;
    status?: 'success' | 'error';
    video_info?: VideoInfo;
    transcript?: TranscriptOutput;
    transcript_error?: WatchTranscriptError;
    speakers_error?: SpeakersError;
    translation?: TranscriptTranslation;
    translation_error?: TranslationError;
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
      ...translationFromJSON(json),
      error: json.error,
      message: json.message,
    });
  }
}
