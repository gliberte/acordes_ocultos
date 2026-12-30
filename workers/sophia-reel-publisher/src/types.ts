export interface R2GetResult {
  etag: string;
  text(): Promise<string>;
}

export interface R2PutOptions {
  httpMetadata?: { contentType?: string };
  onlyIf?: { etagMatches?: string };
}

export interface R2PutResult {
  etag: string;
}

export interface R2BucketLike {
  get(key: string): Promise<R2GetResult | null>;
  put(key: string, value: string, options?: R2PutOptions): Promise<R2PutResult | null>;
}

export interface Env {
  CATALOG_BUCKET: R2BucketLike;
  SOPHIA_API_TOKEN: string;
  PUBLIC_SITE_URL?: string;
  R2_PRIMARY_KEY?: string;
  R2_MIRROR_KEY?: string;
  WEB_CACHE_TTL_SECONDS?: string;
  MAX_CONCURRENCY_RETRIES?: string;
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_PUBLICATIONS_TABLE?: string;
}

export interface CatalogStory {
  id: string;
  slug: string;
  articleSlug?: string | null;
  title?: string;
  artist?: string;
  songTitle?: string;
  song?: string;
  category?: string;
  categoryLabel?: string;
  instagramUrl?: string | null;
  igPublishedAt?: string | null;
  publishedAt?: string | null;
  isHidden?: boolean;
  isLatestReel?: boolean;
  // English fields (strictly read-only / preserved untouched)
  instagramUrlEn?: string | null;
  igPublishedAtEn?: string | null;
  isHiddenEn?: boolean;
  slugEn?: string | null;
  titleEn?: string | null;
  [key: string]: unknown;
}

export interface CandidateMetadata {
  story_id: string;
  slug: string;
  article_slug: string | null;
  title: string;
  artist: string;
  song_title: string;
  category: string;
  is_hidden: boolean;
  is_public: boolean;
  instagram_url: string | null;
  reel_shortcode: string | null;
  ig_published_at: string | null;
  public_url: string;
  match_score: number;
  match_reason: string;
}

export interface SearchChronicleInput {
  artista: string;
  cancion: string;
}

export interface LinkReelInput {
  story_id: string;
  reel_shortcode: string;
  published_at: string;
}

export interface PersistenceR2Status {
  primary_key: string;
  mirror_key: string;
  primary_saved: boolean;
  mirror_saved: boolean;
  etag: string | null;
  retries: number;
  error?: string;
}

export interface PersistenceSupabaseStatus {
  attempted: boolean;
  synced: boolean;
  status: string;
  http_status?: number;
  matched_row_id?: string | null;
  detail?: string;
}

export interface PublicVerificationStatus {
  checked: boolean;
  public_url: string;
  http_status: number | null;
  reel_visible: boolean;
  cache_ttl_seconds: number;
  note: string;
}

export interface LinkReelResult {
  success: boolean;
  status_code: number;
  error_code?: string;
  message: string;
  idempotent: boolean;
  story_id: string;
  slug: string | null;
  shortcode: string;
  instagram_url: string | null;
  published_at: string | null;
  public_url: string | null;
  r2: PersistenceR2Status;
  supabase: PersistenceSupabaseStatus;
  public_verification: PublicVerificationStatus | null;
}
