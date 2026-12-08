export type TabId = "overview" | "studio" | "ig_live" | "sales" | "predict" | "chat" | "setup";

export interface AuthUser {
  id: number;
  full_name: string;
  business_name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface PropertyItem {
  id: number;
  title: string;
  property_type: "flat" | "plot";
  location: string;
  area_sqft: number;
  price_lakhs: number;
  status: "available" | "fast_selling" | "sold_out";
  highlights: string;
  image_url: string;
}

export interface ReelSceneItem {
  sceneNumber: number;
  durationSec: string;
  visualPrompt: string;
  overlayText: string;
  voiceover: string;
}

export interface CampaignItem {
  id: number;
  property_id: number | null;
  property_title: string;
  property_type: "flat" | "plot";
  content_type: "post" | "reel";
  goal: string;
  headline: string;
  subheadline: string;
  spec_badge: string;
  hook: string;
  caption: string;
  hashtags: string;
  cta: string;
  best_time: string;
  audio_vibe: string;
  scenes_json: string;
  media_url: string;
  bg_image_url: string;
  video_url: string | null;
  status: "pending_approval" | "approved" | "published" | "rejected" | "failed";
  scheduled_at: string | null;
  published_at: string | null;
  publish_mode: "live" | "sandbox" | null;
  ig_media_id: string | null;
  ig_permalink: string | null;
  ig_reach: number;
  ig_likes?: number;
  ig_comments?: number;
  error_message: string | null;
  ai_source: "gemini" | "template";
  created_at: string;
}

export interface SaleItem {
  id: number;
  month: string;
  property_type: "flat" | "plot";
  property_title: string;
  units_sold: number;
  enquiries: number;
  site_visits: number;
  revenue_lakhs: number;
  ig_reach: number;
  ig_posts_count: number;
  channel: string;
}

export interface MonthlyAgg {
  month: string;
  flatUnits: number;
  plotUnits: number;
  totalUnits: number;
  flatRevenueLakhs: number;
  plotRevenueLakhs: number;
  totalRevenueLakhs: number;
  enquiries: number;
  siteVisits: number;
  igReach: number;
  igPostsCount: number;
  trackedPostReach?: number;
  trackedPostLikes?: number;
  trackedPostComments?: number;
  trackedCampaignsCount?: number;
}

export interface DocumentItem {
  id: number;
  filename: string;
  mime_type: string;
  size_bytes: number;
  scan_status: "safe" | "blocked";
  risk_score: number;
  scan_findings_json: string;
  extracted_text: string;
  created_at: string;
}

export interface RagCitationItem {
  title: string;
  sourceType: "document" | "property" | "sales" | "campaign";
  score: number;
  snippet: string;
}

export interface ChatItem {
  id: number;
  role: "user" | "assistant";
  content: string;
  used_docs_json: string;
  ai_source: "gemini" | "template";
  created_at: string;
}

export interface SettingsData {
  settings: {
    business_name: string;
    city: string;
    instagram_handle: string;
    whatsapp_number: string;
    target_audience: string;
  };
  integrations: {
    database: string;
    geminiConfigured: boolean;
    geminiModel: string;
    meta: { configured: boolean; reason?: string };
  };
}
