export type UnlimitedOrNumber = number | 'unlimited';

/** Meters that can appear in a per-call {@link UsageBlock}. */
export type UsageServiceType =
  | 'standard_request'
  | 'residential_request'
  | 'transcription_hour'
  // Hours of TikTok LIVE transcribed in real time (quantity in hours).
  | 'live_transcription_hour'
  // Hours of video watched: `watch`, and `include_scenes` (quantity in hours).
  | 'watch_hour'
  // Frames analyzed: the former unit of `watch`, replaced by `watch_hour`.
  | 'frame_analysis'
  | 'analysis_request'
  | 'search_request'
  | 'scene_analysis_hour';

export interface UsageTokens {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface UsageChargeJSON {
  service_type: UsageServiceType;
  quantity: number;
  credits: number;
  waived?: boolean;
  credits_saved?: number;
  tokens?: UsageTokens;
}

/** A single consolidated meter charge within a per-call usage block. */
export class UsageCharge {
  service_type: UsageServiceType;
  quantity: number;
  credits: number;
  waived?: boolean;
  credits_saved?: number;
  tokens?: UsageTokens;

  constructor(data: UsageChargeJSON) {
    this.service_type = data.service_type;
    this.quantity = data.quantity;
    this.credits = data.credits;
    this.waived = data.waived;
    this.credits_saved = data.credits_saved;
    this.tokens = data.tokens;
  }

  static fromJSON(json: UsageChargeJSON): UsageCharge {
    return new UsageCharge(json);
  }
}

export interface UsageBlockJSON {
  charges?: UsageChargeJSON[];
  total_credits?: number;
  /** Credits left on the account (monthly + purchased) after this request's charges. Absent on plans without a credit limit. */
  credits_remaining_after?: number;
  waived?: { credits_saved: number };
  /** Legacy flat token fields. Some /extract/* responses may still echo these. */
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

/**
 * Per-call usage disclosure returned when a request is made with `include_usage=true`.
 * Lists every meter charged during the request plus the credits actually deducted.
 *
 * LLM token counts live nested inside the `analysis_request` charge; use the
 * {@link UsageBlock.analysis_tokens} accessor to read them (it falls back to the
 * legacy flat token fields when present).
 */
export class UsageBlock {
  charges: UsageCharge[];
  total_credits?: number;
  /**
   * Credits left on the account (monthly + purchased) after this request's charges.
   * `undefined` on plans without a credit limit, where the API leaves it out.
   */
  credits_remaining_after?: number;
  waived?: { credits_saved: number };
  /** Legacy flat token fields, only present on some /extract/* responses. */
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;

  constructor(data: UsageBlockJSON) {
    this.charges = (data.charges ?? []).map(UsageCharge.fromJSON);
    this.total_credits = data.total_credits;
    this.credits_remaining_after = data.credits_remaining_after;
    this.waived = data.waived;
    this.prompt_tokens = data.prompt_tokens;
    this.completion_tokens = data.completion_tokens;
    this.total_tokens = data.total_tokens;
  }

  /** Return the consolidated charge entry for a given meter, if present. */
  charge_for(service_type: UsageServiceType): UsageCharge | undefined {
    return this.charges.find((c) => c.service_type === service_type);
  }

  /** camelCase alias for {@link UsageBlock.charge_for}. */
  chargeFor(service_type: UsageServiceType): UsageCharge | undefined {
    return this.charge_for(service_type);
  }

  /**
   * LLM token tally for this request. Reads the `tokens` object from the
   * `analysis_request` charge, falling back to legacy flat token fields.
   */
  get analysis_tokens(): UsageTokens | undefined {
    const analysis = this.charge_for('analysis_request');
    if (analysis?.tokens) return analysis.tokens;
    if (
      this.prompt_tokens !== undefined ||
      this.completion_tokens !== undefined ||
      this.total_tokens !== undefined
    ) {
      return {
        prompt_tokens: this.prompt_tokens,
        completion_tokens: this.completion_tokens,
        total_tokens: this.total_tokens,
      };
    }
    return undefined;
  }

  /** camelCase alias for {@link UsageBlock.analysis_tokens}. */
  get analysisTokens(): UsageTokens | undefined {
    return this.analysis_tokens;
  }

  static fromJSON(json: UsageBlockJSON): UsageBlock {
    return new UsageBlock(json);
  }
}

export interface CreditsInfoJSON {
  monthly_total: UnlimitedOrNumber;
  monthly_remaining: UnlimitedOrNumber;
  purchased: number;
}

export class CreditsInfo {
  monthly_total: UnlimitedOrNumber;
  monthly_remaining: UnlimitedOrNumber;
  purchased: number;

  constructor(data: CreditsInfoJSON) {
    this.monthly_total = data.monthly_total;
    this.monthly_remaining = data.monthly_remaining;
    this.purchased = data.purchased;
  }

  static fromJSON(data: CreditsInfoJSON): CreditsInfo {
    return new CreditsInfo(data);
  }
}

export interface ActivityCountJSON {
  used: number;
  unit?: string;
}

export class ActivityCount {
  used: number;
  unit?: string;

  constructor(data: ActivityCountJSON) {
    this.used = data.used;
    this.unit = data.unit;
  }

  static fromJSON(data: ActivityCountJSON): ActivityCount {
    return new ActivityCount(data);
  }
}

export interface CapacityMetricJSON {
  used: number;
  limit: number | 'unlimited';
  remaining: number | 'unlimited';
  percentage: number;
}

export class CapacityMetric {
  used: number;
  limit: number | 'unlimited';
  remaining: number | 'unlimited';
  percentage: number;

  constructor(data: CapacityMetricJSON) {
    this.used = data.used;
    this.limit = data.limit;
    this.remaining = data.remaining;
    this.percentage = data.percentage;
  }

  static fromJSON(data: CapacityMetricJSON): CapacityMetric {
    return new CapacityMetric(data);
  }
}

export interface StorageUsageJSON {
  used_bytes: number;
  used_formatted: string;
  limit_bytes: number | 'unlimited';
  limit_formatted: string;
  remaining_bytes: number | 'unlimited';
  remaining_formatted: string;
  percentage: number;
}

export class StorageUsage {
  public usedBytes: number;
  public usedFormatted: string;
  public limitBytes: number | 'unlimited';
  public limitFormatted: string;
  public remainingBytes: number | 'unlimited';
  public remainingFormatted: string;
  public percentage: number;

  constructor(data: StorageUsageJSON) {
    this.usedBytes = data.used_bytes;
    this.usedFormatted = data.used_formatted;
    this.limitBytes = data.limit_bytes;
    this.limitFormatted = data.limit_formatted;
    this.remainingBytes = data.remaining_bytes;
    this.remainingFormatted = data.remaining_formatted;
    this.percentage = data.percentage;
  }

  static fromJSON(data: StorageUsageJSON): StorageUsage {
    return new StorageUsage(data);
  }
}

export type PlanInterval = 'month' | 'year';

export interface UsageDataJSON {
  /** `start` and `end` are null when the account has no subscription period. */
  usage_period: {
    start: string | null;
    end: string | null;
  };
  billing_period: {
    start: string | null;
    end: string | null;
    interval: PlanInterval;
  };
  subscription: {
    plan_id: string;
    plan_name: string;
    interval: PlanInterval;
    status: string;
    cancel_at_period_end: boolean;
  };
  credits: CreditsInfoJSON;
  usage: {
    standard_request?: ActivityCountJSON;
    residential_request?: ActivityCountJSON;
    search_request?: ActivityCountJSON;
    analysis_request?: ActivityCountJSON;
    /** Hours of video whose scenes were analyzed (`unit: 'hours'`). */
    scene_analysis_hour?: ActivityCountJSON;
    transcription_hour?: ActivityCountJSON;
    /** Hours of video watched by `watch` and by `include_scenes` (`unit: 'hours'`). */
    watch_hour?: ActivityCountJSON;
    /** Hours of TikTok LIVE transcribed in real time (`unit: 'hours'`). */
    live_transcription_hour?: ActivityCountJSON;
    /**
     * Frames analyzed (`unit: 'frames'`): the former unit of `watch`, replaced by `watch_hour`.
     * Past charges of the current period still carry it.
     */
    frame_analysis?: ActivityCountJSON;
    /** @deprecated Legacy counters below: the API no longer sends them. */
    video_scene_analyses?: ActivityCountJSON;
    /** @deprecated */
    video_transcripts?: ActivityCountJSON;
    /** @deprecated */
    youtube_transcripts?: ActivityCountJSON;
    /** @deprecated */
    video_searches?: ActivityCountJSON;
    /** @deprecated */
    video_analyses?: ActivityCountJSON;
    /** @deprecated */
    video_uploads?: ActivityCountJSON;
  };
  channels_indexed: CapacityMetricJSON;
  storage: StorageUsageJSON;
  generated_at: string;
}

/** A date of the API, or `undefined` when it sent null (never `new Date(null)`, which is 1970). */
function optionalDate(value: string | null | undefined): Date | undefined {
  return value ? new Date(value) : undefined;
}

export class UsageData {
  /** `start` and `end` are `undefined` when the account has no subscription period. */
  public usagePeriod: {
    start: Date | undefined;
    end: Date | undefined;
  };
  /** `start` and `end` are `undefined` when the account has no subscription period. */
  public billingPeriod: {
    start: Date | undefined;
    end: Date | undefined;
    interval: PlanInterval;
  };
  public subscription: {
    planId: string;
    planName: string;
    interval: PlanInterval;
    status: string;
    cancelAtPeriodEnd: boolean;
  };
  public credits: CreditsInfo;
  public usage: {
    standardRequest?: ActivityCount;
    residentialRequest?: ActivityCount;
    searchRequest?: ActivityCount;
    analysisRequest?: ActivityCount;
    /** Hours of video whose scenes were analyzed. */
    sceneAnalysisHour?: ActivityCount;
    transcriptionHour?: ActivityCount;
    /** Hours of video watched by `watch` and by `include_scenes`. */
    watchHour?: ActivityCount;
    /** Hours of TikTok LIVE transcribed in real time. */
    liveTranscriptionHour?: ActivityCount;
    /**
     * Frames analyzed: the former unit of `watch`, replaced by `watchHour`.
     * Past charges of the current period still carry it.
     */
    frameAnalysis?: ActivityCount;
    /** @deprecated Legacy counters below: the API no longer sends them, so they stay undefined. */
    videoSceneAnalyses?: ActivityCount;
    /** @deprecated */
    videoTranscripts?: ActivityCount;
    /** @deprecated */
    youtubeTranscripts?: ActivityCount;
    /** @deprecated */
    videoSearches?: ActivityCount;
    /** @deprecated */
    videoAnalyses?: ActivityCount;
    /** @deprecated */
    videoUploads?: ActivityCount;
  };
  public channelsIndexed: CapacityMetric;
  public storage: StorageUsage;
  public generatedAt: Date;

  constructor(data: UsageDataJSON) {
    this.usagePeriod = {
      start: optionalDate(data.usage_period?.start),
      end: optionalDate(data.usage_period?.end),
    };
    this.billingPeriod = {
      start: optionalDate(data.billing_period?.start),
      end: optionalDate(data.billing_period?.end),
      interval: data.billing_period?.interval,
    };
    this.subscription = {
      planId: data.subscription.plan_id,
      planName: data.subscription.plan_name,
      interval: data.subscription.interval,
      status: data.subscription.status,
      cancelAtPeriodEnd: data.subscription.cancel_at_period_end,
    };
    this.credits = CreditsInfo.fromJSON(data.credits);
    this.usage = {
      standardRequest: data.usage.standard_request ? ActivityCount.fromJSON(data.usage.standard_request) : undefined,
      residentialRequest: data.usage.residential_request ? ActivityCount.fromJSON(data.usage.residential_request) : undefined,
      searchRequest: data.usage.search_request ? ActivityCount.fromJSON(data.usage.search_request) : undefined,
      analysisRequest: data.usage.analysis_request ? ActivityCount.fromJSON(data.usage.analysis_request) : undefined,
      sceneAnalysisHour: data.usage.scene_analysis_hour ? ActivityCount.fromJSON(data.usage.scene_analysis_hour) : undefined,
      transcriptionHour: data.usage.transcription_hour ? ActivityCount.fromJSON(data.usage.transcription_hour) : undefined,
      watchHour: data.usage.watch_hour ? ActivityCount.fromJSON(data.usage.watch_hour) : undefined,
      liveTranscriptionHour: data.usage.live_transcription_hour
        ? ActivityCount.fromJSON(data.usage.live_transcription_hour)
        : undefined,
      frameAnalysis: data.usage.frame_analysis ? ActivityCount.fromJSON(data.usage.frame_analysis) : undefined,
      videoSceneAnalyses: data.usage.video_scene_analyses ? ActivityCount.fromJSON(data.usage.video_scene_analyses) : undefined,
      videoTranscripts: data.usage.video_transcripts ? ActivityCount.fromJSON(data.usage.video_transcripts) : undefined,
      youtubeTranscripts: data.usage.youtube_transcripts ? ActivityCount.fromJSON(data.usage.youtube_transcripts) : undefined,
      videoSearches: data.usage.video_searches ? ActivityCount.fromJSON(data.usage.video_searches) : undefined,
      videoAnalyses: data.usage.video_analyses ? ActivityCount.fromJSON(data.usage.video_analyses) : undefined,
      videoUploads: data.usage.video_uploads ? ActivityCount.fromJSON(data.usage.video_uploads) : undefined,
    };
    this.channelsIndexed = CapacityMetric.fromJSON(data.channels_indexed);
    this.storage = StorageUsage.fromJSON(data.storage);
    this.generatedAt = new Date(data.generated_at);
  }

  static fromJSON(data: UsageDataJSON): UsageData {
    return new UsageData(data);
  }
}
