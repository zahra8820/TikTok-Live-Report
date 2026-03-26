export type LiveSessionPayload = {
  brand_name?: string | null;
  obs?: string | null;
  duration_hours?: number | null;
  session_date?: string | null;
  session_start?: string | null;
  total_viewers?: number | null;
  watch_pv?: number | null;
  avg_duration?: number | null;
  comment_rate?: number | null;
  new_followers?: number | null;
  share_count?: number | null;
  created_orders?: number | null;
  paid_orders?: number | null;
  average_price?: number | null;
  ctr_pct?: number | null;
  co_rate_pct?: number | null;
  ttr_pct?: number | null;
  gmv?: number | null;
  gmv_per_hour?: number | null;
  views?: number | null;
  ads_spending?: number | null;
  extra?: Record<string, unknown>;
};

export type ProductSkuPayload = {
  creator_username?: string | null;
  creator_nickname?: string | null;
  product_id: string;
  product_info?: string | null;
  shop_name?: string | null;
  level1_category?: string | null;
  level2_category?: string | null;
  live_direct_gmv?: number | null;
  live_orders?: number | null;
  live_products_sold?: number | null;
};

export type UploadRequestBody = {
  type: "live" | "product";
  sourceFilename: string;
  reportStart?: string | null;
  reportEnd?: string | null;
  liveRows?: LiveSessionPayload[];
  productRows?: ProductSkuPayload[];
};
