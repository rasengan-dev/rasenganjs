import { json, NotFoundError } from 'rasengan/server';
import type { Context } from 'rasengan/server';
import { acceptMission } from '@/server/desk';

// POST /api/missions/:id/accept
export async function POST(ctx: Context) {
  const mission = acceptMission(ctx.params.id);
  if (!mission) throw new NotFoundError(`Mission ${ctx.params.id} not found`);
  return json({ accepted: mission.accepted });
}
