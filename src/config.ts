// src/config.ts

// During development, it uses localhost. 
// When you deploy, you set the VITE_API_URL on your host (EC2, Vercel, etc.)
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';