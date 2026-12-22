import { useOutletContext } from 'rasengan';

export default function SquadIndex() {
  const { size } = useOutletContext<{ size: number }>();
  return (
    <p className="empty">
      Choose one of the {size} members. The list keeps its data, so its run
      number does not move.
    </p>
  );
}

SquadIndex.metadata = {
  title: 'Squad',
  description: 'A nested layout with a loader of its own.',
};
