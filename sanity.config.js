/**
 * This configuration file contains shared Sanity settings
 * that can be used by both the Next.js frontend and the Sanity Studio
 */

// Temporary override while qziej56d is blocked on free-tier bandwidth (resets 1 Jan 2027).
// Vercel injects NEXT_PUBLIC_SANITY_PROJECT_ID=qziej56d via team/integration env vars.
export const projectId = 'sdnf12aa';
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
export const apiVersion =
  process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2024-01-01';
