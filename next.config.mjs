/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Next 16 will require every `quality` used in the app to be listed here.
    // 82 is what the landing/about pages already pass; 90 is the fields hero,
    // where two large photographs need to stay sharp.
    qualities: [75, 82, 90],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
};

export default nextConfig;
