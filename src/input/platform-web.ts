// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Browser build: no console services, so the console SDK is never bundled.
import type { Platform } from './platform.ts';

export const createPlatform = (): Platform | null => null;
