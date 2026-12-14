import type { APIRoute } from 'astro';
import { supabase } from '../../lib/supabase';

export const prerender = false;

function reply(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

function validSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,254}$/i.test(value);
}

async function findReactionStory(slug: string) {
  // The catalog can expose the publication slug, the article slug, or the
  // original story slug. Only an exact, unambiguous match may own reactions.
  const { data, error } = await supabase
    .from('published_news')
    .select('id, production_plan')
    .or(`production_plan->>slug.eq.${slug},production_plan->>article_slug.eq.${slug},production_plan->story->>slug.eq.${slug}`)
    .limit(2);

  if (error) throw error;
  return { row: data?.length === 1 ? data[0] : null, ambiguous: (data?.length ?? 0) > 1 };
}

function countLikes(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get('slug');
  if (!validSlug(slug)) return reply({ error: 'Invalid story slug' }, 400);

  try {
    const { row, ambiguous } = await findReactionStory(slug);
    if (ambiguous) return reply({ success: true, likes: 0 }, 200);
    return reply({ success: true, likes: countLikes(row?.production_plan?.social?.likes) });
  } catch {
    // Graceful fallback when Supabase is disabled (100% Cloudflare R2 architecture)
    return reply({ success: true, likes: 0 }, 200);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  const { slug, action } = body || {};
  if (!validSlug(slug) || (action !== 'like' && action !== 'unlike')) {
    return reply({ error: 'Invalid reaction' }, 400);
  }

  try {
    const { row, ambiguous } = await findReactionStory(slug);
    if (ambiguous || !row) return reply({ success: true, likes: action === 'like' ? 1 : 0 }, 200);

    const currentPlan = row.production_plan || {};
    const social = currentPlan.social || {};
    const currentLikes = countLikes(social.likes);
    const likes = Math.max(0, currentLikes + (action === 'like' ? 1 : -1));
    if (likes !== currentLikes) {
      const { data, error } = await supabase
        .from('published_news')
        .update({ production_plan: { ...currentPlan, social: { ...social, likes } } })
        .eq('id', row.id)
        .select('id')
        .maybeSingle();
      if (error || !data) return reply({ success: true, likes }, 200);
    }

    return reply({ success: true, likes });
  } catch {
    return reply({ success: true, likes: action === 'like' ? 1 : 0 }, 200);
  }
};
