import node from '@sveltejs/adapter-node';
import vercel from '@sveltejs/adapter-vercel';

const enVercel = process.env.VERCEL === '1' || process.env.SPIKE_ADAPTER === 'vercel';

export default {
  kit: {
    adapter: enVercel ? vercel({ runtime: 'nodejs22.x' }) : node(),
  },
};
