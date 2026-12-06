import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type CampaignRecord } from "@/lib/db";

/**
 * Fetches live likes, comments, and reach from Meta Graph API for published live posts.
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const token = process.env.META_ACCESS_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ synced: 0, message: "Meta token not configured." });
  }

  const db = getDb();
  const livePosts = db
    .prepare(
      `SELECT * FROM campaigns
       WHERE user_id = ? AND status = 'published' AND publish_mode = 'live' AND ig_media_id IS NOT NULL`
    )
    .all(user.id) as unknown as CampaignRecord[];

  let synced = 0;
  for (const camp of livePosts) {
    if (!camp.ig_media_id) continue;
    try {
      const metaRes = await fetch(
        `https://graph.facebook.com/v21.0/${camp.ig_media_id}?fields=like_count,comments_count&access_token=${encodeURIComponent(
          token
        )}`
      );
      let likes = camp.ig_likes || 0;
      let comments = camp.ig_comments || 0;
      if (metaRes.ok) {
        const j = (await metaRes.json()) as { like_count?: number; comments_count?: number };
        likes = j.like_count ?? likes;
        comments = j.comments_count ?? comments;
      }

      let reach = camp.ig_reach || 0;
      const insRes = await fetch(
        `https://graph.facebook.com/v21.0/${camp.ig_media_id}/insights?metric=reach&access_token=${encodeURIComponent(
          token
        )}`
      );
      if (insRes.ok) {
        const ins = (await insRes.json()) as {
          data?: Array<{ values?: Array<{ value?: number }> }>;
        };
        const val = ins.data?.[0]?.values?.[0]?.value;
        if (typeof val === "number") reach = val;
      }

      db.prepare(
        "UPDATE campaigns SET ig_likes = ?, ig_comments = ?, ig_reach = ? WHERE id = ? AND user_id = ?"
      ).run(likes, comments, reach, camp.id, user.id);
      synced++;
    } catch {
      // skip transient insight fetch errors
    }
  }

  return NextResponse.json({ synced });
}
