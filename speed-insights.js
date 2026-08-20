/**
 * Vercel Speed Insights initialization
 * This script injects the Speed Insights tracking script to monitor web vitals
 */
import { injectSpeedInsights } from '@vercel/speed-insights';

// Initialize Speed Insights
injectSpeedInsights({
  debug: false, // Set to true in development to see debug logs
});
