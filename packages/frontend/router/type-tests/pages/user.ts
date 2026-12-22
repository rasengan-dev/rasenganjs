import { defineLoader } from 'framework';

export const loader = defineLoader(async ({ params }) => ({
  props: { id: params.id, joined: new Date(), format: () => 'x' },
}));
