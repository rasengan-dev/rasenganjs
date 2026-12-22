import { json } from 'rasengan/server';
import type { Context } from 'rasengan/server';
import { postMission, type Rank } from '@/server/desk';

const ranks = ['S', 'A', 'B', 'C', 'D'];

// POST /api/missions
export async function POST(ctx: Context) {
  const body = (await ctx.request.json()) as Record<string, unknown>;
  const title = String(body.title ?? '').trim();
  const rank = String(body.rank ?? '');

  if (!title || !ranks.includes(rank)) {
    return json(
      { error: { message: 'A title and a rank are required', status: 400 } },
      { status: 400 }
    );
  }

  const mission = postMission({
    title: title.slice(0, 80),
    rank: rank as Rank,
    brief: String(body.brief ?? '').slice(0, 400) || 'No brief was given.',
  });
  return json({ id: mission.id }, { status: 201 });
}
