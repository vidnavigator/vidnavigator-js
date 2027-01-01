export interface TranscriptSegmentJSON {
  text: string;
  start: number;
  end: number;
  speaker?: string;
}

/**
 * Why a transcript asked with `include_speakers` has no `speaker` labels
 * (`speakers_not_available`: the speakers of the video or the file could not be told apart).
 */
export interface SpeakersError {
  error?: string;
  message?: string;
}

/** Transcript from API: segment array (default) or plain string when transcript_text=true */
export type TranscriptOutput = TranscriptSegment[] | string;

export type TranscriptOutputJSON = TranscriptSegmentJSON[] | string;

/**
 * Parse API transcript field (segments or plain text).
 */
export function transcriptFromJSON(
  raw: TranscriptOutputJSON | undefined
): TranscriptOutput | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === 'string') return raw;
  return raw.map((s) => TranscriptSegment.fromJSON(s));
}

/**
 * Represents a single segment of a video or audio transcript.
 */
export class TranscriptSegment {
  /** The text content of the transcript segment. */
  text: string;
  /** The start time of the segment in seconds. */
  start: number;
  /** The end time of the segment in seconds. */
  end: number;
  /**
   * Only on transcripts asked with `include_speakers` (transcriptions, watched videos, uploaded
   * files), and on the files uploaded from the web app: a label (`'A'`, `'B'`, ...) that tells the
   * voices of the video or the file apart. It does not identify a person. Absent otherwise.
   */
  speaker?: string;

  constructor(data: TranscriptSegmentJSON) {
    this.text = data.text;
    this.start = data.start;
    this.end = data.end;
    if (data.speaker != null) this.speaker = data.speaker;
  }

  /**
   * Creates a TranscriptSegment instance from a JSON object.
   */
  static fromJSON(json: TranscriptSegmentJSON): TranscriptSegment {
    return new TranscriptSegment(json);
  }

  /**
   * Converts the instance to its JSON representation.
   */
  toJSON(): TranscriptSegmentJSON {
    return { ...this };
  }
} 