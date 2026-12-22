import type { Rank } from '@/server/desk';

export function Seal({ rank, large }: { rank: Rank; large?: boolean }) {
  return (
    <span className="seal" data-rank={rank} data-large={large}>
      <span className="sr-only">Rank </span>
      {rank}
    </span>
  );
}
