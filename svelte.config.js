import node from '@sveltejs/adapter-node';
import vercel from '@sveltejs/adapter-vercel';

export default {
  kit: {
    adapter: process.env.VERCEL === '1' ? vercel({ runtime: 'nodejs22.x' }) : node(),
  },
};
