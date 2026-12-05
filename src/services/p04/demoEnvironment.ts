import { services, mockAdapter } from '@/services';

export const fastTrackDemoEnabled = () => services === mockAdapter && import.meta.env.VITE_DISABLE_DEMO_FAST_TRACK !== 'true';
